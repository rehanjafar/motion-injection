import test from 'node:test';
import assert from 'node:assert/strict';
import { Router, measurePath, pointAlong, distanceBetween, ROUTE_SPEED_MPS } from '../backend/routing.mjs';
import { Controller } from '../backend/controller.mjs';
import { defaults } from '../backend/store.mjs';

const close = (a, b, epsilon = 0.001) => assert.ok(Math.abs(a - b) < epsilon, `${a} differs from ${b}`);
const path = measurePath([[0, 0], [0.001, 0], [0.001, 0.001]]);
const plan = { id: 'road', coordinates: path.coordinates, distanceMeters: path.distanceMeters, durationSeconds: path.distanceMeters / ROUTE_SPEED_MPS, waypoints: [{latitude: 0, longitude: 0, label: 'Start'}, {latitude: 0.001, longitude: 0.001, label: 'End'}] };

test('45 mph advances 20.1168 metres each second along segments, including corners', () => {
  close(ROUTE_SPEED_MPS, 20.1168, 1e-12);
  const before = pointAlong(path, ROUTE_SPEED_MPS * 5);
  assert.equal(before.latitude, 0);
  close(distanceBetween([0, 0], [before.longitude, before.latitude]), 100.584);
  const after = pointAlong(path, ROUTE_SPEED_MPS * 6);
  close(after.longitude, 0.001, 1e-9);
  close(path.cumulative[1] + distanceBetween([0.001, 0], [after.longitude, after.latitude]), 120.7008);
  assert.deepEqual(pointAlong(path, 10000), {latitude: 0.001, longitude: 0.001});
});
test('duplicate points, start clamp, and dateline crossing do not create jumps', () => {
  const repeated = measurePath([[0, 0], [0, 0], [0.001, 0]]);
  assert.deepEqual(pointAlong(repeated, -100), {latitude: 0, longitude: 0});
  close(pointAlong(repeated, repeated.distanceMeters / 2).longitude, 0.0005, 1e-9);
  const dateline = measurePath([[179.999, 0], [-179.999, 0]]);
  close(Math.abs(pointAlong(dateline, dateline.distanceMeters / 2).longitude), 180, 1e-9);
  assert.throws(() => measurePath([[0, 0], [0, 0]]), /different/);
  for (const coordinates of [[], [[0, 0], [181, 0]], [[0, 0], [0, NaN]], [[0, 0], ['1', 0]]]) assert.throws(() => measurePath(coordinates));
});
test('OSRM requests ordered driving stops and full geometry only on explicit planning', async () => {
  const calls = [];
  const router = new Router({now: () => 1000, fetcher: async (...args) => { calls.push(args); return new Response(JSON.stringify({code: 'Ok', routes: [{geometry: {type: 'LineString', coordinates: path.coordinates}}]})); }});
  const result = await router.plan(plan.waypoints);
  const url = new URL(calls[0][0]);
  assert.match(url.pathname, /driving\/0,0;0.001,0.001/);
  assert.equal(url.searchParams.get('overview'), 'full');
  assert.equal(url.searchParams.get('geometries'), 'geojson');
  assert.equal(result.distanceMeters, path.distanceMeters);
  close(result.durationSeconds, path.distanceMeters / ROUTE_SPEED_MPS);
  await assert.rejects(router.plan(plan.waypoints), /Wait a second/);
  assert.equal(calls.length, 1);
});
test('no-route, HTTP, malformed response and invalid stops fail without a straight-line fallback', async () => {
  for (const response of [new Response('', {status: 503}), new Response('{'), new Response(JSON.stringify({code: 'NoRoute'})), new Response(JSON.stringify({code: 'Ok', routes: [{geometry: {type: 'LineString', coordinates: [[0, 0], [0, 91]]}}]}))]) {
    await assert.rejects(new Router({fetcher: async () => response}).plan(plan.waypoints));
  }
  const router = new Router({fetcher: () => assert.fail('Invalid stops reached the network')});
  for (const stops of [null, [], [plan.waypoints[0]], Array(13).fill(plan.waypoints[0]), [{latitude: 91, longitude: 0}, plan.waypoints[1]]]) await assert.rejects(router.plan(stops));
});

async function fixture(t, platform = 'ios', connection = 'usb') {
  const phone = { id: `${platform}:USB123`, serial: 'USB123', platform, name: 'Test phone', connection, state: 'ready' };
  let timestamp = 0, devices = [phone];
  const calls = [], data = defaults(); data.preferences.connection = connection;
  const store = {load: async () => structuredClone(data), save: async value => { calls.push(['persist']); Object.assign(data, structuredClone(value)); }};
  const adapter = {status: async () => ({available: true}), list: async () => devices,
    set: async (device, point) => { calls.push(['set', device.id, {...point}]); return {}; },
    update: async (device, point) => { calls.push(['update', device.id, {...point}]); return {}; },
    clear: async () => calls.push(['clear']), reset: async () => calls.push(['reset']), dispose: async () => {}};
  const c = new Controller({adapters: {[platform]: adapter}, store, router: {plan: async () => structuredClone(plan)}, clock: () => timestamp, now: () => Date.parse('2026-09-13T12:00:00Z') + timestamp});
  await c.init(); await c.planRoute(plan.waypoints);
  t.after(() => c.dispose({restore: false}));
  const start = () => c.startRoute({deviceId: phone.id, routeId: plan.id});
  return {c, phone, adapter, calls, data, start, advance: ms => { timestamp += ms; }, disconnect: () => {devices = [];}, reconnect: () => {devices = [phone];}, replace: () => {devices = [{...phone, id: `${platform}:SECOND`, serial: 'SECOND'}];}};
}

for (const connection of ['usb', 'wifi']) for (const platform of ['ios', 'android']) test(`${platform} ${connection} route sends one point per second, preserves session, and holds exact endpoint`, async t => {
  const f = await fixture(t, platform, connection); await f.start();
  const id = f.c.state.session.id; f.calls.length = 0;
  for (let second = 1; second <= 12; second++) { f.advance(1000); await f.c.tickRoute(); }
  assert.equal(f.c.state.route.status, 'completed');
  const updates = f.calls.filter(c => c[0] === 'update');
  assert.equal(updates.length, 12);
  assert.ok(updates.every(c => c[1] === f.phone.id && c[2].sessionId === id));
  close(distanceBetween([0, 0], [updates[0][2].longitude, updates[0][2].latitude]), ROUTE_SPEED_MPS);
  assert.equal(f.c.state.session.latitude, 0.001); assert.equal(f.c.state.session.longitude, 0.001);
  assert.equal(f.c.state.busy, false); assert.equal(f.c.state.session.status, 'active');
  assert.equal(f.calls.filter(c => c[0] === 'persist').length, 1, 'Only arrival journals, not every tick');
  await f.c.tickRoute(); assert.equal(f.calls.filter(c => c[0] === 'update').length, 12);
  await f.c.stopLocation(); assert.equal(f.c.state.route, null); assert.equal(f.c.state.session, null);
});
test('backend timer sends updates independently of renderer events', async t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const f = await fixture(t); await f.start();
  for (let i = 0; i < 6; i++) { f.advance(1000); t.mock.timers.tick(1000); await new Promise(resolve => setImmediate(resolve)); }
  assert.equal(f.calls.filter(c => c[0] === 'update').length, 6);
});
test('pause holds location and resume excludes paused time from speed', async t => {
  const f = await fixture(t); await f.start();
  f.advance(1000); await f.c.tickRoute();
  await f.c.pauseRoute(); const point = {...f.c.state.route.point};
  f.advance(60000); await f.c.tickRoute(); assert.deepEqual(f.c.state.route.point, point);
  await f.c.resumeRoute(); f.advance(1000); await f.c.tickRoute();
  close(f.c.state.route.traveledMeters, ROUTE_SPEED_MPS * 2);
});
test('disconnect and sleep pause progress; reconnect holds the last point until explicit resume', async t => {
  const f = await fixture(t); await f.start(); f.advance(1000); await f.c.tickRoute();
  await f.c.sessionEnded({deviceId: f.phone.id, error: 'Cable removed'});
  f.disconnect(); f.advance(30000); await f.c.scanDevices(); await f.c.tickRoute();
  assert.equal(f.c.state.route.status, 'paused'); close(f.c.state.route.traveledMeters, ROUTE_SPEED_MPS);
  f.reconnect(); await f.c.scanDevices();
  assert.equal(f.c.state.session.status, 'active'); assert.equal(f.c.state.route.status, 'paused');
  await f.c.resumeRoute(); f.advance(1000); await f.c.tickRoute(); close(f.c.state.route.traveledMeters, 2 * ROUTE_SPEED_MPS);
  await f.c.suspend(); f.advance(30000); await f.c.resume();
  assert.equal(f.c.state.route.status, 'paused'); close(f.c.state.route.traveledMeters, 2 * ROUTE_SPEED_MPS);
});
test('failed initial route can resume through manual reconnect, without getting stuck', async t => {
  const f = await fixture(t); const set = f.adapter.set;
  f.adapter.set = async () => {throw new Error('USB lost');};
  await assert.rejects(f.start()); assert.equal(f.c.state.route.status, 'paused');
  f.adapter.set = set; await f.c.resumeRoute(); assert.equal(f.c.state.route.status, 'running');
});
test('slow transport and long scheduling stalls pause instead of queueing or jumping', async t => {
  const f = await fixture(t); await f.start();
  let finish; f.adapter.update = () => new Promise(resolve => {finish = resolve;});
  f.advance(1000); const tick = f.c.tickRoute();
  await f.c.tickRoute(); // No concurrent write.
  f.advance(1500); finish({}); await tick;
  assert.equal(f.c.state.route.status, 'paused'); close(f.c.state.route.traveledMeters, ROUTE_SPEED_MPS);
  await f.c.resumeRoute(); f.advance(60000); await f.c.tickRoute();
  assert.equal(f.c.state.route.status, 'paused'); close(f.c.state.route.traveledMeters, ROUTE_SPEED_MPS);
});
test('Restore waits for an in-flight update, then clears without a late restart', async t => {
  const f = await fixture(t); await f.start(); let finish;
  f.adapter.update = () => new Promise(resolve => {finish = resolve;});
  f.advance(1000); const tick = f.c.tickRoute(); const stop = f.c.stopLocation();
  assert.ok(!f.calls.some(c => c[0] === 'clear')); finish({});
  await Promise.all([tick, stop]);
  assert.equal(f.c.state.session, null); assert.equal(f.c.state.route, null); assert.equal(f.c.routeTimer, null);
});
test('failed update or late acknowledgement cannot hide transport loss, and a new phone never receives the route', async t => {
  const f = await fixture(t); await f.start();
  f.adapter.update = async () => {await f.c.sessionEnded({deviceId: f.phone.id, error: 'Lost USB'}); return {};};
  f.advance(1000); await f.c.tickRoute();
  assert.equal(f.c.state.session.status, 'waiting'); assert.equal(f.c.state.route.status, 'paused');
  f.replace(); await f.c.scanDevices();
  assert.equal(f.c.state.route, null); assert.equal(f.c.state.session, null);
  assert.equal(f.calls.filter(c => c[0] === 'set').length, 1);
});
test('unplanned routes and changed endpoints cannot bypass route planning', async t => {
  const f = await fixture(t);
  await assert.rejects(f.c.startRoute({deviceId: f.phone.id, routeId: 'other'}), /Plan the route/);
  await f.start();
  const current=f.c.state.route, activePath=f.c.routePath;
  await f.c.planRoute(plan.waypoints);
  assert.equal(f.c.state.route,current);assert.equal(f.c.routePath,activePath);
  await f.start();assert.equal(f.c.state.route.status,'running');
});

test('speed changes before and during playback alter distance and ETA without jumping', async t => {
  const f = await fixture(t);
  await f.c.setRouteSpeed(10); await f.start();
  f.advance(1000); await f.c.tickRoute();
  const first = f.c.state.route.traveledMeters;
  close(first, 10 * 1609.344 / 3600);
  f.advance(500); await f.c.setRouteSpeed(20);
  close(f.c.state.route.traveledMeters, first);
  f.advance(1000); await f.c.tickRoute();
  close(f.c.state.route.traveledMeters, first + 20 * 1609.344 / 3600);
  close(f.c.state.route.remainingSeconds, (path.distanceMeters - f.c.state.route.traveledMeters) / (20 * 1609.344 / 3600));
  await f.c.pauseRoute(); const stopped = f.c.state.route.traveledMeters;
  await f.c.setRouteSpeed(5); f.advance(50000); await f.c.tickRoute();
  close(f.c.state.route.traveledMeters, stopped);
  assert.equal(f.data.preferences.speedMph, 5);
  await f.c.resumeRoute(); f.advance(1000); await f.c.tickRoute();
  close(f.c.state.route.traveledMeters, stopped + 5 * 1609.344 / 3600);
});
test('invalid speed and failed storage never change active playback speed', async t => {
  const f = await fixture(t); await f.start();
  for (const speed of [0, -1, 101, NaN, Infinity, '20', null]) await assert.rejects(f.c.setRouteSpeed(speed));
  assert.equal(f.c.state.route.speedMph, 45);
  f.c.store.save = async () => { throw new Error('Disk full'); };
  await assert.rejects(f.c.setRouteSpeed(10), /Disk full/);
  assert.equal(f.c.state.route.speedMph, 45); assert.equal(f.c.state.preferences.speedMph, 45);
});


test('fixed location parks route and resume restores the held point without Restore', async t=>{
  const f=await fixture(t);await f.start();f.advance(1000);await f.c.tickRoute();
  const held={...f.c.state.route.point},distance=f.c.state.route.traveledMeters;
  await f.c.applyLocation({deviceId:f.phone.id,latitude:1,longitude:1,label:'Fixed'});
  assert.equal(f.c.state.route.status,'parked');assert.equal(f.c.state.session.latitude,1);
  f.advance(60000);await f.c.tickRoute();assert.equal(f.c.state.route.traveledMeters,distance);
  await f.c.resumeRoute();assert.equal(f.c.state.session.latitude,held.latitude);assert.equal(f.c.state.session.longitude,held.longitude);
  f.advance(1000);await f.c.tickRoute();close(f.c.state.route.traveledMeters,distance+ROUTE_SPEED_MPS);
  assert.ok(!f.calls.some(c=>c[0]==='clear'));
});
test('editing and planning a second geometry cannot redirect running route',async t=>{
  const f=await fixture(t);await f.start();
  f.c.router.plan=async()=>({...structuredClone(plan),id:'new',coordinates:[[10,10],[11,10]]});
  await f.c.planRoute(plan.waypoints);f.advance(1000);await f.c.tickRoute();
  assert.ok(f.c.state.session.longitude<1);assert.equal(f.c.activePlan.id,'road');assert.equal(f.c.getRoute().id,'new');
});
test('scheduled departure captures route and speed and runs once at the chosen time',async t=>{
  const f=await fixture(t);await f.c.setRouteSpeed(10);
  await f.c.scheduleRoute({deviceId:f.phone.id,routeId:plan.id,startAt:new Date(f.c.now()+2000).toISOString()});
  assert.equal(f.calls.filter(c=>c[0]==='set').length,0);
  await f.c.setRouteSpeed(30);f.c.plannedRoute=null;
  f.advance(1000);await f.c.checkDeparture();assert.equal(f.c.state.session,null);
  f.advance(1000);await f.c.checkDeparture();assert.equal(f.c.state.route.status,'running');assert.equal(f.c.state.route.speedMph,10);
  await f.c.checkDeparture();assert.equal(f.calls.filter(c=>c[0]==='set').length,1);assert.equal(f.c.state.schedule.status,'started');
  assert.equal(f.c.snapshot().schedule.plan,undefined,'Do not publish geometry on every heartbeat');
});
test('cancel and Restore remove scheduled movement before any phone command',async t=>{
  const f=await fixture(t);
  const arm=()=>f.c.scheduleRoute({deviceId:f.phone.id,routeId:plan.id,startAt:new Date(f.c.now()+2000).toISOString()});
  await arm();await f.c.cancelSchedule();f.advance(3000);await f.c.checkDeparture();assert.equal(f.c.state.session,null);
  await arm();await f.c.stopLocation();f.advance(3000);await f.c.checkDeparture();assert.equal(f.c.state.schedule,null);
  assert.equal(f.calls.filter(c=>c[0]==='set').length,0);
});
for(const cause of ['late','disconnected','sleep','busy']) test(`scheduled departure needs review when ${cause}, never catches up`,async t=>{
  const f=await fixture(t);
  await f.c.scheduleRoute({deviceId:f.phone.id,routeId:plan.id,startAt:new Date(f.c.now()+2000).toISOString()});
  if(cause==='disconnected'){f.disconnect();await f.c.scanDevices();}
  if(cause==='sleep')await f.c.suspend();
  if(cause==='busy')f.c.state.busy=true;
  f.advance(cause==='late'?70000:2000);await f.c.checkDeparture();f.c.state.busy=false;
  assert.equal(f.c.state.schedule.status,'needs-review');assert.equal(f.c.state.session,null);
  f.reconnect();await f.c.resume();await f.c.checkDeparture();assert.equal(f.c.state.session,null);
});
test('reopened schedules never auto-run and failed schedule persistence does not arm',async t=>{
  const f=await fixture(t);
  await f.c.scheduleRoute({deviceId:f.phone.id,routeId:plan.id,startAt:new Date(f.c.now()+2000).toISOString()});
  const restarted=new Controller({adapters:{ios:f.adapter},store:f.c.store,now:f.c.now});t.after(()=>restarted.dispose({restore:false}));
  await restarted.init();assert.equal(restarted.state.schedule.status,'needs-review');assert.equal(restarted.departureTimer,null);
  await f.c.cancelSchedule();f.c.store.save=async()=>{throw new Error('Disk full');};
  await assert.rejects(f.c.scheduleRoute({deviceId:f.phone.id,routeId:plan.id,startAt:new Date(f.c.now()+2000).toISOString()}),/Disk full/);
  assert.equal(f.c.state.schedule,null);assert.equal(f.c.departureTimer,null);
});
test('schedule validates dates, route, phone and is cancelled by manual fixed location',async t=>{
  const f=await fixture(t);
  for(const startAt of ['bad',new Date(f.c.now()-1).toISOString(),new Date(f.c.now()+31*86400000).toISOString()])await assert.rejects(f.c.scheduleRoute({deviceId:f.phone.id,routeId:plan.id,startAt}));
  await f.c.scheduleRoute({deviceId:f.phone.id,routeId:plan.id,startAt:new Date(f.c.now()+2000).toISOString()});
  await f.c.applyLocation({deviceId:f.phone.id,latitude:1,longitude:1});assert.equal(f.c.state.schedule,null);
  f.advance(2000);await f.c.checkDeparture();assert.equal(f.c.state.session.latitude,1);
});
test('configured stop waits and speeds are frozen for active route',async t=>{
  const f=await fixture(t);f.c.configureRoute({routeId:plan.id,stops:plan.waypoints.map((p,i)=>({...p,dwellSeconds:i===0?2:0,speedKmh:i===0?36:null}))});
  await f.start();f.advance(1000);await f.c.tickRoute();close(f.c.state.route.traveledMeters,0);
  f.advance(1000);await f.c.tickRoute();close(f.c.state.route.traveledMeters,0);
  f.advance(1000);await f.c.tickRoute();close(f.c.state.route.traveledMeters,10);
  f.c.configureRoute({routeId:plan.id,stops:plan.waypoints});f.advance(1000);await f.c.tickRoute();close(f.c.state.route.traveledMeters,20);
  assert.throws(()=>f.c.configureRoute({routeId:plan.id,stops:[{...plan.waypoints[0],longitude:10},plan.waypoints[1]]}),/moving a stop/);
});

test('scheduled departure timer runs without renderer events and snapshot can be reviewed after restart',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const f=await fixture(t);
  await f.c.scheduleRoute({deviceId:f.phone.id,routeId:plan.id,startAt:new Date(f.c.now()+2000).toISOString()});
  const reviewed=f.c.getScheduledRoute();reviewed.waypoints[0].dwellSeconds=99;
  assert.notEqual(f.c.getScheduledRoute().waypoints[0].dwellSeconds,99);
  f.advance(1000);t.mock.timers.tick(1000);await new Promise(resolve=>setImmediate(resolve));assert.equal(f.c.state.session,null);
  f.advance(1000);t.mock.timers.tick(1000);await new Promise(resolve=>setImmediate(resolve));assert.equal(f.c.state.route.status,'running');
});
test('switching to fixed waits for in-flight route update and cannot be overwritten by it',async t=>{
  const f=await fixture(t);await f.start();let finish;
  f.adapter.update=()=>new Promise(resolve=>{finish=resolve;});f.advance(1000);
  const tick=f.c.tickRoute();const fixed=f.c.applyLocation({deviceId:f.phone.id,latitude:2,longitude:2});
  finish({});await Promise.all([tick,fixed]);assert.equal(f.c.state.session.latitude,2);assert.equal(f.c.state.route.status,'parked');
  assert.equal(f.c.routeTimer,null);
});
