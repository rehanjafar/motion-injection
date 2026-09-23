import { speedToMps } from './routing.mjs';

export function remainingTime(route, plan) {
  const distances=plan.stopDistances || [0,plan.distanceMeters];
  let total=route.holdSeconds || 0, distance=route.traveledMeters, speed=route.departureSpeedMph ?? route.speedMph;
  for(let i=route.nextStop;i<distances.length;i++) {
    total+=Math.max(0,distances[i]-distance)/speedToMps(speed);
    const stop=plan.waypoints[i];
    if(i<distances.length-1) {total+=stop?.dwellSeconds || 0;if(stop?.speedKmh!=null)speed=stop.speedKmh/1.609344;}
    distance=distances[i];
  }
  return total;
}
// Advance a bounded, acknowledged interval. Waits consume time, not distance;
// stop speed changes affect only the segment departing that stop.
export function advanceJourney(route,plan,seconds) {
  const distances=plan.stopDistances || [0,plan.distanceMeters];
  while(seconds>0 && route.traveledMeters<route.distanceMeters) {
    if(route.holdSeconds>0) {const consumed=Math.min(seconds,route.holdSeconds);route.holdSeconds-=consumed;seconds-=consumed;if(route.holdSeconds>0)break;}
    if(route.departureSpeedMph!=null) {route.speedMph=route.departureSpeedMph;route.departureSpeedMph=null;}
    if(seconds<=0)break;
    const target=distances[route.nextStop] ?? route.distanceMeters;
    const toStop=Math.max(0,target-route.traveledMeters),mps=speedToMps(route.speedMph);
    if(toStop>seconds*mps) {route.traveledMeters+=seconds*mps;break;}
    route.traveledMeters=target;seconds-=toStop/mps;
    const stop=plan.waypoints[route.nextStop];route.nextStop++;
    if(route.traveledMeters>=route.distanceMeters)break;
    route.holdSeconds=stop?.dwellSeconds || 0;
    route.departureSpeedMph=stop?.speedKmh!=null?stop.speedKmh/1.609344:null;
  }
  route.remainingSeconds=remainingTime(route,plan);
}
