import { coordinates, text } from './validation.mjs';

// Shared by desktop IPC and the browser preview. No phone identity is transmitted.
export class Transit {
  constructor({ fetcher = fetch, now = Date.now } = {}) {
    this.fetcher = fetcher; this.now = now; this.cache = new Map(); this.pending = null; this.lastRequest = -Infinity; this.retryAfter = 0; this.providerCooldowns = new Map();
  }
  async nearby(input) {
    const { latitude, longitude } = coordinates(input);
    const key = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
    const cached = this.cache.get(key);
    if (cached && this.now() - cached.at < 300000) return structuredClone(cached.value);
    if (this.now() < this.retryAfter) throw new Error('The bus-stop service is busy. Wait 30 seconds and try again.');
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
    const data = await this.query(query);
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
  async query(query, maxBytes = 2000000) {
    let response;
    const providers = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter'];
    let lastError = 'Bus stops could not load. Check your connection and try again.';
    for (const provider of providers) {
      if (this.now() < (this.providerCooldowns.get(provider) || 0)) continue;
      try {
        const url = new URL(provider);
        url.searchParams.set('data', query);
        const candidate = await this.fetcher(url.href, {
          signal: AbortSignal.timeout(20000),
          headers: { Accept: 'application/json', 'User-Agent': 'GhostTransit/0.3.0 (+https://github.com/rehanjafar/ghost-transit)' },
        });
        if (candidate.ok) { response = candidate; break; }
        await candidate.body?.cancel();
        if (![406, 429, 500, 502, 503, 504].includes(candidate.status)) throw new Error(`Bus-stop service returned ${candidate.status}.`);
        lastError = 'The bus-stop services are busy. Wait 30 seconds and try again.';
      } catch (error) {
        if (error.message?.startsWith('Bus-stop service returned')) throw error;
      }
      // Respect a busy provider instead of retrying it on every pan/search.
      this.providerCooldowns.set(provider, this.now() + 30000);
    }
    if (!response) {
      this.retryAfter = this.now() + 30000;
      throw new Error(lastError);
    }
    // Enforce the byte limit while streaming, before constructing the JSON document.
    const reader = response.body.getReader();
    const chunks = []; let length = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > maxBytes) { await reader.cancel(); throw new Error('Too many stops returned. Try a quieter area.'); }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    const bytes = new Uint8Array(length); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    let data;
    try { data = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new Error('The bus-stop service returned unreadable data.'); }
    if (!Array.isArray(data.elements) || data.remark) throw new Error('The bus-stop search did not finish. Try again shortly.');
    return data;
  }

}
