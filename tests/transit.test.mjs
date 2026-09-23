import test from 'node:test';
import assert from 'node:assert/strict';
import { Transit } from '../backend/transit.mjs';
const point = {latitude: 43.65, longitude: -79.38};
const stop = {type: 'node', id: 1, lat: 43.65, lon: -79.38, tags: {highway: 'bus_stop', name: '<b>Main</b>', ref: '12'}};
test('bus stops request bounded nearby area, parse nodes/platforms and cache results', async () => {
  const calls = [];
  const service = new Transit({ fetcher: async (...args) => {
    calls.push(args);
    return Response.json({elements: [stop, stop, {type: 'way', id: 2, center: {lat: 43.651, lon: -79.38}, tags: {public_transport: 'platform', bus: 'yes'}}, {...stop, id: 3, lat: 100}, {type: 'node', id: 4, lat: 43, lon: -79, tags: {railway: 'station'}}]});
  }});
  const result = await service.nearby(point);
  assert.equal(result.stops.length, 2); assert.equal(result.stops[0].label, '<b>Main</b>');
  assert.equal(result.stops[1].label, 'Unnamed bus stop');
  assert.match(calls[0][1].body.get('data'), /around:1000,43.65,-79.38/);
  result.stops[0].label = 'mutated';
  assert.equal((await service.nearby(point)).stops[0].label, '<b>Main</b>'); assert.equal(calls.length, 1);
});
test('bus-stop errors, input validation and request throttling are explicit', async () => {
  for (const response of [new Response('', {status: 429}), new Response('{'), Response.json({elements: [], remark: 'timeout'}), Response.json({})]) {
    await assert.rejects(new Transit({fetcher: async () => response}).nearby(point));
  }
  let time = 0;
  const service = new Transit({now: () => time, fetcher: async () => Response.json({elements: []})});
  await assert.rejects(service.nearby({latitude: '43', longitude: 0}));
  assert.deepEqual((await service.nearby(point)).stops, []);
  await assert.rejects(service.nearby({...point, latitude: 44}), /five seconds/);
  time = 5000; await service.nearby({...point, latitude: 44});
});
test('oversized transit responses are cancelled before buffering the full body', async () => {
  let cancelled = false;
  const body = new ReadableStream({pull(c) { c.enqueue(new Uint8Array(1000001)); }, cancel() {cancelled = true;}});
  await assert.rejects(new Transit({fetcher: async () => new Response(body)}).nearby(point), /Too many/);
  assert.equal(cancelled, true);
});
test('only one transit search can be in flight', async () => {
  let finish;
  const service = new Transit({fetcher: () => new Promise(resolve => {finish = resolve;})});
  const first = service.nearby(point);
  await assert.rejects(service.nearby({...point, latitude: 44}), /current bus-stop search/);
  finish(Response.json({elements: []})); await first;
});
