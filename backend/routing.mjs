import { randomUUID } from 'node:crypto';
import { place } from './validation.mjs';

export function validateSpeed(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0.5 || value > 100) throw new Error('Choose a speed from 1 to 160 km/h.');
  return value;
}
export const speedToMps = mph => validateSpeed(mph) * 1609.344 / 3600;
export const ROUTE_SPEED_MPS = 45 * 1609.344 / 3600;
const radians = degrees => degrees * Math.PI / 180;
const longitudeDelta = (from, to) => ((to - from + 540) % 360) - 180;

export function distanceBetween(a, b) {
  const dLat = radians(b[1] - a[1]), dLon = radians(longitudeDelta(a[0], b[0]));
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a[1])) * Math.cos(radians(b[1])) * Math.sin(dLon / 2) ** 2;
  return 6371008.8 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}

export function measurePath(coordinates) {
  if (!Array.isArray(coordinates) || coordinates.length < 2 || coordinates.length > 100000) throw new Error('The routing service returned an invalid or excessively long path.');
  const cumulative = [0];
  coordinates.forEach((p, i) => {
    if (!Array.isArray(p) || p.length !== 2) throw new Error('Invalid route coordinates.');
    place({ longitude: p[0], latitude: p[1] });
    if (i) cumulative.push(cumulative[i - 1] + distanceBetween(coordinates[i - 1], p));
  });
  if (cumulative.at(-1) < 1) throw new Error('Choose two different locations at least a metre apart.');
  return { coordinates, cumulative, distanceMeters: cumulative.at(-1) };
}

export function pointAlong(path, distance) {
  const target = Math.min(path.distanceMeters, Math.max(0, distance));
  let lo = 1, hi = path.cumulative.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (path.cumulative[mid] < target) lo = mid + 1; else hi = mid;
  }
  const a = path.coordinates[lo - 1], b = path.coordinates[lo];
  const length = path.cumulative[lo] - path.cumulative[lo - 1];
  const fraction = length ? (target - path.cumulative[lo - 1]) / length : 0;
  // Spherical interpolation stays on the segment, including across the dateline.
  const angle = distanceBetween(a, b) / 6371008.8;
  let latitude, longitude;
  if (angle < 1e-10) [longitude, latitude] = a;
  else {
    const x = Math.sin((1 - fraction) * angle) / Math.sin(angle), y = Math.sin(fraction * angle) / Math.sin(angle);
    const aLat = radians(a[1]), aLon = radians(a[0]), bLat = radians(b[1]), bLon = radians(b[0]);
    const vx = x * Math.cos(aLat) * Math.cos(aLon) + y * Math.cos(bLat) * Math.cos(bLon);
    const vy = x * Math.cos(aLat) * Math.sin(aLon) + y * Math.cos(bLat) * Math.sin(bLon);
    const vz = x * Math.sin(aLat) + y * Math.sin(bLat);
    latitude = Math.atan2(vz, Math.hypot(vx, vy)) * 180 / Math.PI;
    longitude = Math.atan2(vy, vx) * 180 / Math.PI;
  }
  if (target === path.distanceMeters) [longitude, latitude] = path.coordinates.at(-1);
  return { latitude, longitude };
}

export const TRAVEL_MODES = {car: {label:'Car', speedKmh:40}, walking: {label:'Walking', speedKmh:5}, bus: {label:'Bus', speedKmh:30}};
export function routeStop(input) {
  const p=place(input);
  const dwellSeconds=input.dwellSeconds ?? 0, speedKmh=input.speedKmh ?? null;
  if(!Number.isInteger(dwellSeconds)||dwellSeconds<0||dwellSeconds>86400) throw new Error('Stop waits must be whole seconds from 0 to 86400.');
  if(speedKmh!==null && (typeof speedKmh!=='number'||!Number.isFinite(speedKmh)||speedKmh<1||speedKmh>160)) throw new Error('Stop speeds must be from 1 to 160 km/h, or blank to keep the current speed.');
  return {...p,dwellSeconds,speedKmh};
}

export class Router {
  constructor({ fetcher = fetch, now = Date.now } = {}) { this.fetcher = fetcher; this.now = now; this.lastRequest = -Infinity; this.pending=false; }
  async busRoutes() { if(!this.bus) {const {BusRoutes}=await import('./bus-routes.mjs');this.bus=new BusRoutes({fetcher:this.fetcher,now:this.now});}return this.bus; }
  async findBusRoutes(point) {return (await this.busRoutes()).nearby(point);}
  async plan(input) {
    const options=Array.isArray(input)?{waypoints:input,mode:'car'}:input;
    const mode=options?.mode ?? 'car';
    if(!Object.hasOwn(TRAVEL_MODES,mode)) throw new Error('Choose car, walking or bus.');
    if(mode==='bus' && options.busSource==='service') {
      const result=await (await this.busRoutes()).plan(options.serviceId);
      const waypoints=result.waypoints.map((p,i)=>routeStop({...p,dwellSeconds:i>0 && i<result.waypoints.length-1?20:0,speedKmh:i===0?30:null}));
      return {...result,id:randomUUID(),mode,busSource:'service',waypoints,durationSeconds:result.distanceMeters/speedToMps(30/1.609344),speedMph:30/1.609344};
    }
    if(mode==='bus' && options.busSource && options.busSource!=='custom') throw new Error('Choose mapped service or selected stops.');
    if (!Array.isArray(options?.waypoints) || options.waypoints.length < 2 || options.waypoints.length > 12) throw new Error('Add between 2 and 12 route stops.');
    const waypoints = options.waypoints.map(routeStop);
    if(this.pending) throw new Error('Wait for the current route request.');
    if (this.now() - this.lastRequest < 1000) throw new Error('Wait a second before planning another route.');
    this.lastRequest = this.now();this.pending=true;
    const coordinates = waypoints.map(p => `${p.longitude},${p.latitude}`).join(';');
    const base=mode==='walking'?'https://routing.openstreetmap.de/routed-foot':'https://router.project-osrm.org';
    const url = `${base}/route/v1/driving/${coordinates}?overview=full&geometries=geojson&steps=true&alternatives=false&radiuses=${waypoints.map(() => mode==='walking'?100:1000).join(';')}`;
    let data;
    try {
      const response = await this.fetcher(url, { signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'GhostTransit/0.3.0 (+https://github.com/rehanjafar/ghost-transit)', Accept: 'application/json' } });
      if (!response.ok) throw new Error(`Routing service returned HTTP ${response.status}.`);
      const reader=response.body.getReader(),chunks=[];let length=0;
      try {while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>8000000){await reader.cancel();throw new Error('Route is too large. Choose a shorter path.');}chunks.push(value);}}finally{reader.releaseLock();}
      const bytes=new Uint8Array(length);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
      data = JSON.parse(new TextDecoder().decode(bytes));
    } catch (error) { throw new Error(`Could not plan the ${mode==='walking'?'walking':'road'} route. Check your internet connection and try again. ${error.message}`); }
    finally {this.pending=false;}
    if (data.code !== 'Ok' || data.routes?.[0]?.geometry?.type !== 'LineString') throw new Error(`No ${mode==='walking'?'walkable':'drivable'} route found. Move the pins closer to connected paths and try again.`);
    const result=data.routes[0];let path,stopDistances=[0];
    if(result.legs?.length===waypoints.length-1 && result.legs.every(l=>l.steps?.length)) {
      const joined=[];const ends=[];
      for(const leg of result.legs) {
        for(const step of leg.steps) {
          if(step.geometry?.type!=='LineString'||!Array.isArray(step.geometry.coordinates))throw new Error('Incomplete route steps.');
          const coords=step.geometry.coordinates;
          if(joined.length && coords.length && distanceBetween(joined.at(-1),coords[0])>0.5)throw new Error('The routing service returned a gap in the path.');
          joined.push(...(joined.length?coords.slice(1):coords));
        }
        ends.push(joined.length-1);
      }
      path=measurePath(joined);stopDistances.push(...ends.map(i=>path.cumulative[i]));
    } else {
      if(waypoints.length>2)throw new Error('The routing service omitted stop positions. Try planning again.');
      path=measurePath(result.geometry.coordinates);stopDistances.push(path.distanceMeters);
    }
    return { id: randomUUID(), mode, busSource:mode==='bus'?'custom':null, waypoints, stopDistances, coordinates: path.coordinates, distanceMeters: path.distanceMeters, durationSeconds: path.distanceMeters / ROUTE_SPEED_MPS, speedMph: 45 };
  }
}
