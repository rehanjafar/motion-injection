import { Transit } from './transit.mjs';
import { coordinates, text } from './validation.mjs';
import { distanceBetween, measurePath } from './routing.mjs';

const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];
// PTv2 members are ordered in travel direction. Never bridge missing roads with
// invented straight lines, or reverse a service to manufacture the other direction.
export function servicePath(relation) {
  if (relation?.tags?.route !== 'bus' || relation.tags['public_transport:version'] !== '2') throw new Error('This service has no supported ordered bus path. Choose another direction or use selected stops.');
  const ways = relation.members?.filter(m => m.type === 'way' && ['', 'forward', 'backward'].includes(m.role || '')) || [];
  if (!ways.length) throw new Error('This bus service has no mapped road geometry.');
  const segments = ways.map(w => {
    if (!Array.isArray(w.geometry) || w.geometry.length < 2) throw new Error('This bus service has incomplete geometry.');
    return w.geometry.map(p => { const c = coordinates({latitude:p?.lat, longitude:p?.lon}); return [c.longitude,c.latitude]; });
  });
  function join(reverseFirst) {
    let path = reverseFirst ? [...segments[0]].reverse() : [...segments[0]];
    if ((ways[0].role === 'forward' && reverseFirst) || (ways[0].role === 'backward' && !reverseFirst)) return null;
    for (let i=1;i<segments.length;i++) {
      let part = segments[i], tail = path.at(-1);
      if (same(part[0],part.at(-1))) {
        const entry = part.findIndex(p => same(p,tail));
        const next = segments[i+1];
        if (entry < 0 || !next) return null;
        const ring = part.slice(0,-1), rotated = [...ring.slice(entry),...ring.slice(0,entry),ring[entry]];
        const exit = rotated.findIndex((p,j) => j>0 && (same(p,next[0]) || same(p,next.at(-1))));
        if (exit < 0) return null;
        part = rotated.slice(0,exit+1);
      } else if (same(tail,part[0]) && ways[i].role !== 'backward') {
        // Already in service order.
      } else if (same(tail,part.at(-1)) && ways[i].role !== 'forward') part = [...part].reverse();
      else return null;
      path.push(...part.slice(1));
      if (path.length>100000) throw new Error('Bus service is too long.');
    }
    return path;
  }
  const joined = join(false) || join(true);
  if (!joined) throw new Error('This mapped service has gaps or unordered roads. Choose another service or selected stops; no straight-line shortcut was created.');
  const path = measurePath(joined);
  const stopMembers = relation.members.filter(m => m.type === 'node' && /^stop($|_)/.test(m.role));
  const platforms = relation.members.filter(m => m.type === 'node' && /^platform($|_)/.test(m.role));
  const stops = stopMembers.length >= 2 ? stopMembers : platforms;
  const waypoints = [{latitude:joined[0][1],longitude:joined[0][0],label:text(relation.tags.from,'Service start')}];
  const stopDistances = [0];
  let minimum = 0;
  for (const stop of stops.slice(0,198)) {
    if (!Number.isFinite(stop.lat) || !Number.isFinite(stop.lon)) continue;
    let best = null;
    for (let i=minimum;i<joined.length;i++) {
      const d = distanceBetween(joined[i],[stop.lon,stop.lat]);
      if (d<=100 && (!best || d<best.offset)) best = {index:i,offset:d};
    }
    if (!best || path.cumulative[best.index] <= stopDistances.at(-1)+1 || best.index===joined.length-1) continue;
    minimum=best.index;
    const p=joined[minimum];
    waypoints.push({latitude:p[1],longitude:p[0],label:text(stop.tags?.name,`Bus stop ${waypoints.length}`)});
    stopDistances.push(path.cumulative[minimum]);
  }
  waypoints.push({latitude:joined.at(-1)[1],longitude:joined.at(-1)[0],label:text(relation.tags.to,'Service destination')});
  stopDistances.push(path.distanceMeters);
  return {...path, waypoints, stopDistances, service:{id:relation.id,reference:text(relation.tags.ref),label:text(relation.tags.name,relation.tags.ref || 'Bus service'),operator:text(relation.tags.operator || relation.tags.network)}};
}

export class BusRoutes {
  constructor({fetcher=fetch,now=Date.now}={}) { this.transit=new Transit({fetcher,now}); this.now=now; this.lastRequest=-Infinity; this.pending=false; this.cache=new Map(); }
  async request(key,query) {
    const hit=this.cache.get(key);
    if(hit && this.now()-hit.at<300000) return structuredClone(hit.data);
    if(this.pending) throw new Error('Wait for the current bus service request.');
    if(this.now()-this.lastRequest<1000) throw new Error('Wait a second before requesting another bus service.');
    this.lastRequest=this.now();this.pending=true;
    try {const data=await this.transit.query(query,8000000);if(this.cache.size>=12)this.cache.delete(this.cache.keys().next().value);this.cache.set(key,{at:this.now(),data});return structuredClone(data);}
    finally {this.pending=false;}
  }
  async nearby(input) {
    const {latitude,longitude}=coordinates(input);
    const data=await this.request(`near:${latitude.toFixed(4)},${longitude.toFixed(4)}`,`[out:json][timeout:20];rel[route=bus]["public_transport:version"="2"](around:1000,${latitude},${longitude});out tags;`);
    return data.elements.filter(r=>r.type==='relation' && Number.isSafeInteger(r.id) && r.tags?.route==='bus').slice(0,100).map(r=>({id:r.id,label:text(r.tags.name,r.tags.ref || 'Bus service'),reference:text(r.tags.ref),from:text(r.tags.from),to:text(r.tags.to),operator:text(r.tags.operator || r.tags.network)}));
  }
  async plan(id) {
    if(!Number.isSafeInteger(id)||id<=0) throw new Error('Select a mapped bus service first.');
    const data=await this.request(`service:${id}`,`[out:json][timeout:20];rel(${id});out geom;`);
    return servicePath(data.elements.find(r=>r.type==='relation' && r.id===id));
  }
}
