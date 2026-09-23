// Test data only. This preload has no device, network, or IPC command handlers.
const { contextBridge } = require('electron');
const listeners = new Set();
const calls = [];
let plannedRoute, activePlan;
let state = {
  devices: [{
    id: 'ios:renderer-fixture',
    serial: 'renderer-fixture',
    platform: 'ios',
    name: 'Renderer fixture (no phone)',
    osVersion: '18.0',
    connection: 'usb',
    state: 'ready',
  }],
  runtime: { ios: { available: true }, android: { available: true } },
  savedPlaces: [],
  recentPlaces: [],
  preferences: { restoreOnQuit: true, onboardingComplete: true, hostPlatform: 'mac', phonePlatform: 'ios' },
  busy: false,
  session: {
    id: 'renderer-session',
    deviceId: 'ios:renderer-fixture',
    platform: 'ios',
    latitude: 41.8827,
    longitude: -87.6233,
    label: 'Initial fixture target',
    status: 'active',
    message: 'Fixture command acknowledged; no phone is connected.',
    autoReconnect: true,
    lastRefreshAt: new Date().toISOString(),
    refreshCount: 1,
    refreshSource: 'command-ack',
  },
};

const snapshot = () => JSON.parse(JSON.stringify(state));
function publish() {
  for (const listener of listeners) listener(snapshot());
  return snapshot();
}
const unexpected = method => async () => {
  calls.push({ method });
  throw new Error(`Unexpected fixture call: ${method}`);
};

contextBridge.exposeInMainWorld('ghost', {
  getState: async () => snapshot(),
  setConnection: async connection => { calls.push({method: 'setConnection', connection}); state.preferences.connection = connection; return publish(); },
  switchToWifi: async deviceId => { calls.push({method: 'switchToWifi', deviceId}); state.preferences.connection = 'wifi'; state.devices = state.devices.map(d => ({...d, connection: 'wifi'})); if (state.session) state.session.connection = 'wifi'; return publish(); },
  connectWifi: async value => { calls.push({method: 'connectWifi', ...value}); return publish(); },
  nearbyStops: async point => { calls.push({method: 'nearbyStops', ...point}); return {stops: [{id: 'node/1', latitude: 41.889, longitude: -87.6233, label: 'Michigan & Randolph', reference: '142', operator: 'CTA'}, {id: 'node/2', latitude: 41.8893, longitude: -87.624, label: '<img src=x onerror=alert(1)>', reference: '', operator: ''}], truncated: false}; },
  setRouteSpeed: async speedMph => { calls.push({method: 'setRouteSpeed', speedMph}); state.preferences.speedMph = speedMph; if (state.route) state.route.speedMph = speedMph; return publish(); },
  getRoute: async () => plannedRoute || null,
  getActiveRoute: async () => activePlan || null,
  getScheduledRoute: async () => plannedRoute || null,
  configureRoute: async value => {calls.push({method:'configureRoute',...value});plannedRoute.waypoints=value.stops;return plannedRoute;},
  scheduleRoute: async value => {calls.push({method:'scheduleRoute',...value});state.schedule={...value,status:'armed',routeLabel:'Fixture route',message:'Keep the app open.'};return publish();},
  cancelSchedule: async () => {calls.push({method:'cancelSchedule'});state.schedule=null;return publish();},
  findBusRoutes: async () => [{id:19,label:'19 Bay',to:'Dupont'}],
  planRoute: async input => {
    const stops=Array.isArray(input)?input:input.waypoints;
    calls.push({method: 'planRoute', stops, mode:input.mode});
    plannedRoute = {id: 'test-route', mode:input.mode || 'car',busSource:input.busSource,waypoints: input.busSource==='service'?[{latitude:41.8827,longitude:-87.6233,label:'Bus start'},{latitude:41.89,longitude:-87.63,label:'Bus end'}]:stops, coordinates: [[-87.6233, 41.8827], [-87.6233, 41.89], [-87.63, 41.89]], distanceMeters: 1400, durationSeconds: 69.59, speedMph: 45};
    return plannedRoute;
  },
  startRoute: async value => {
    calls.push({method: 'startRoute', ...value});
    activePlan=JSON.parse(JSON.stringify(plannedRoute));
    state.route = {id: plannedRoute.id, mode:plannedRoute.mode, status: 'running', distanceMeters: 1400, traveledMeters: 0, remainingSeconds: 69.59, point: {latitude: 41.8827, longitude: -87.6233}, message: 'Following the road at 45 mph.'};
    state.session = {...state.session, deviceId:value.deviceId,status: 'active'};
    return publish();
  },
  pauseRoute: async () => { calls.push({method: 'pauseRoute'}); state.route.status = 'paused'; return publish(); },
  resumeRoute: async () => { calls.push({method: 'resumeRoute'}); state.route.status = 'running'; return publish(); },
  onState: listener => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  applyLocation: async point => {
    calls.push({ method: 'applyLocation', ...point });
    if(state.route)state.route.status='parked';
    state.session = {
      ...state.session,
      ...point,
      status: 'active',
      autoReconnect: true,
      lastRefreshAt: new Date().toISOString(),
      refreshCount: 1,
    };
    return publish();
  },
  scanDevices: unexpected('scanDevices'),
  prepareDevice: unexpected('prepareDevice'),
  stopLocation: unexpected('stopLocation'),
  searchPlaces: unexpected('searchPlaces'),
  savePlace: unexpected('savePlace'),
  deletePlace: unexpected('deletePlace'),
  updatePreferences: unexpected('updatePreferences'),
  installRuntime: unexpected('installRuntime'),
});

contextBridge.exposeInMainWorld('ghostFixture', {
  setState: async patch => {
    state = { ...state, ...patch };
    return publish();
  },
  getCalls: async () => JSON.parse(JSON.stringify(calls)),
});
