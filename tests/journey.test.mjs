import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceJourney,remainingTime} from '../backend/journey.mjs';
import {Router,routeStop} from '../backend/routing.mjs';
import {servicePath} from '../backend/bus-routes.mjs';

test('intermediate wait, departure speed and ETA account for fractional time',()=>{
 const plan={distanceMeters:100,stopDistances:[0,10,100],waypoints:[{}, {dwellSeconds:2,speedKmh:72},{}]};
 const r={traveledMeters:0,distanceMeters:100,nextStop:1,holdSeconds:0,speedMph:36/1.609344};
 assert.equal(remainingTime(r,plan),7.5);
 advanceJourney(r,plan,1.5);assert.equal(r.traveledMeters,10);assert.equal(r.holdSeconds,1.5);
 advanceJourney(r,plan,1);assert.equal(r.traveledMeters,10);
 advanceJourney(r,plan,1);assert.equal(r.traveledMeters,20);assert.equal(r.remainingSeconds,4);
 advanceJourney(r,plan,20);assert.equal(r.traveledMeters,100);assert.equal(r.remainingSeconds,0);
});
test('stop timing validation rejects invalid waits and speeds',()=>{
 for(const field of [{dwellSeconds:-1},{dwellSeconds:0.5},{dwellSeconds:86401},{speedKmh:0},{speedKmh:161},{speedKmh:'5'}])assert.throws(()=>routeStop({latitude:0,longitude:0,...field}));
});
test('walking selects pedestrian server; car and custom bus use road engine',async()=>{
 for(const mode of ['walking','car','bus']) {
  let url;
  const router=new Router({fetcher:async u=>{url=u;return new Response(JSON.stringify({code:'Ok',routes:[{geometry:{type:'LineString',coordinates:[[0,0],[0.001,0]]}}]}));}});
  const route=await router.plan({mode,busSource:'custom',waypoints:[{latitude:0,longitude:0},{latitude:0,longitude:0.001}]});
  assert.equal(new URL(url).host,mode==='walking'?'routing.openstreetmap.de':'router.project-osrm.org');assert.equal(route.mode,mode);
 }
 await assert.rejects(new Router().plan({mode:'plane'}),/Choose/);
});
test('OSRM step boundaries identify each stop on route geometry',async()=>{
 const coords=[[0,0],[0.001,0],[0.001,0.001]];
 const router=new Router({fetcher:async()=>new Response(JSON.stringify({code:'Ok',routes:[{geometry:{type:'LineString',coordinates:coords},legs:[{steps:[{geometry:{type:'LineString',coordinates:coords.slice(0,2)}}]},{steps:[{geometry:{type:'LineString',coordinates:coords.slice(1)}}]}]}]}))});
 const route=await router.plan({mode:'car',waypoints:coords.map(([longitude,latitude])=>({latitude,longitude}))});
 assert.equal(route.stopDistances.length,3);assert.ok(route.stopDistances[1]>110 && route.stopDistances[1]<112);assert.equal(route.stopDistances[2],route.distanceMeters);
});
const relation={id:1,tags:{route:'bus','public_transport:version':'2',ref:'19',from:'A',to:'B'},members:[
 {type:'node',role:'stop',lat:0,lon:0.001},
 {type:'way',role:'',geometry:[{lat:0,lon:0},{lat:0,lon:0.001}]},
 {type:'way',role:'',geometry:[{lat:0.001,lon:0.001},{lat:0,lon:0.001}]},
]};
test('mapped bus geometry joins ordered roads, preserving service direction and rejecting gaps',()=>{
 const p=servicePath(relation);assert.deepEqual(p.coordinates,[[0,0],[0.001,0],[0.001,0.001]]);assert.equal(p.service.reference,'19');
 const broken=structuredClone(relation);broken.members[2].geometry=[{lat:10,lon:10},{lat:11,lon:11}];assert.throws(()=>servicePath(broken),/gaps/);
 const invalid=structuredClone(relation);delete invalid.tags['public_transport:version'];assert.throws(()=>servicePath(invalid),/ordered/);
});
