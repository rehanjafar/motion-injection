// Explicit integration check against public example coordinates; never loads phone adapters.
import assert from 'node:assert/strict';
import { Transit } from '../backend/transit.mjs';
import { Geocoder } from '../backend/geocoder.mjs';
import { Router } from '../backend/routing.mjs';
const results = await Promise.allSettled([
  new Transit().nearby({latitude:43.6532, longitude:-79.3832}),
  new Geocoder().search('Toronto Union Station'),
  new Router().plan([{latitude:43.6453,longitude:-79.3806},{latitude:43.6532,longitude:-79.3832}]),
  fetch('https://tile.openstreetmap.org/14/4579/5973.png', {headers: {'User-Agent':'GhostTransit/0.2.1 (+https://github.com/rehanjafar/ghost-transit)'}, signal:AbortSignal.timeout(20000)}).then(async r => {assert.ok(r.ok, `Map tile HTTP ${r.status}`); assert.match(r.headers.get('content-type'), /image\/png/); return (await r.arrayBuffer()).byteLength;}),
]);
for (let index=0; index<results.length; index++) {
  const r=results[index]; assert.equal(r.status, 'fulfilled', String(r.reason));
}
assert.ok(results[0].value.stops.length > 0, 'No Toronto bus stops found');
assert.ok(results[1].value.length > 0, 'Place search found no results');
assert.ok(results[2].value.coordinates.length > 2, 'Road route missing geometry');
assert.ok(results[3].value > 100, 'Map tile empty');
console.log(JSON.stringify({passed:true, busStops:results[0].value.stops.length, searchResults:results[1].value.length, roadPoints:results[2].value.coordinates.length, routeMeters:Math.round(results[2].value.distanceMeters), tileBytes:results[3].value, checkedAt:new Date().toISOString()},null,2));
