import { coordinates, text } from './validation.mjs';

// Shared by desktop IPC and the browser preview. No phone identity is transmitted.
export class Transit {
  constructor({ fetcher = fetch, now = Date.now } = {}) {
    this.fetcher = fetcher; this.now = now; this.cache = new Map(); this.pending = null; this.lastRequest = -Infinity;
  }
  async nearby(input) {
    const { latitude, longitude } = coordinates(input);
    const key = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
    const cached = this.cache.get(key);
    if (cached && this.now() - cached.at < 300000) return structuredClone(cached.value);
    if (this.pending) throw new Error('Please wait for the current bus-stop search.');
    if (this.now() - this.lastRequest < 5000) throw new Error('Wait five seconds before searching another area.');
    this.lastRequest = this.now();
    this.pending = this.load(latitude, longitude);
    try {
      const value = await this.pending;
      if (this.cache.size >= 20) this.cache.delete(this.cache.keys().next().value);
      this.cache.set(key, { at: this.now(), value });
      return structuredClone(value);
    } finally { this.pending = null; }
  }
  async load(latitude, longitude) {
    const around = `(around:1000,${latitude},${longitude})`;
    const query = `[out:json][timeout:20];(node[highway=bus_stop]${around};nwr[public_transport=platform][bus=yes]${around};);out center tags;`;
    let response;
    try {
      response = await this.fetcher('https://overpass-api.de/api/interpreter', {
        method: 'POST', body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(25000),
        headers: { Accept: 'application/json' },
      });
    } catch { throw new Error('Bus stops could not load. Check your connection and try again.'); }
    if (!response.ok) throw new Error(response.status === 429 ? 'The bus-stop service is busy. Try again shortly.' : `Bus-stop service returned ${response.status}. Try again later.`);
    // Enforce the byte limit while streaming, before constructing the JSON document.
    const reader = response.body.getReader();
    const chunks = []; let length = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > 2000000) { await reader.cancel(); throw new Error('Too many stops returned. Try a quieter area.'); }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    const bytes = new Uint8Array(length); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    let data;
    try { data = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new Error('The bus-stop service returned unreadable data.'); }
    if (!Array.isArray(data.elements) || data.remark) throw new Error('The bus-stop search did not finish. Try again shortly.');
    const seen = new Set(), stops = [];
    for (const item of data.elements) {
      try {
        if (!['node', 'way', 'relation'].includes(item.type) || !Number.isSafeInteger(item.id)) continue;
        const tags = item.tags || {};
        if (tags.highway !== 'bus_stop' && !(tags.public_transport === 'platform' && tags.bus === 'yes')) continue;
        const point = coordinates({ latitude: item.lat ?? item.center?.lat, longitude: item.lon ?? item.center?.lon });
        const id = `${item.type}/${item.id}`;
        if (seen.has(id)) continue;
        seen.add(id);
        stops.push({ id, ...point, label: text(tags.name, 'Unnamed bus stop'), reference: text(tags.ref, '', 60), operator: text(tags.operator || tags.network, '', 120) });
      } catch { /* Ignore malformed individual map features. */ }
    }
    return { stops: stops.slice(0, 500), truncated: stops.length > 500, centre: { latitude, longitude }, radiusMeters: 1000 };
  }
}
