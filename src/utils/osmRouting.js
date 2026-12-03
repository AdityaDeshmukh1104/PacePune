import { fetchPmpmlJson } from './pmpmlClient.js';

const routeCache = new Map();

function cacheKey(prefix, coords) {
  return `${prefix}:${coords.map((c) => `${c[0].toFixed(4)},${c[1].toFixed(4)}`).join(';')}`;
}

/**
 * Fetches a real road-following route from OSRM (OpenStreetMap road network).
 * profile: 'driving' (bus/auto) | 'foot' (walk) | 'bike' (cycle)
 */
export async function fetchRoadRoute(waypoints, profile = 'driving') {
  if (!waypoints || waypoints.length < 2) return waypoints || [];

  const key = cacheKey(`osrm_${profile}`, waypoints);
  if (routeCache.has(key)) return routeCache.get(key);

  try {
    const cached = sessionStorage.getItem(key);
    if (cached) {
      const parsed = JSON.parse(cached);
      routeCache.set(key, parsed);
      return parsed;
    }
  } catch {
    // Ignore storage errors
  }

  const coordStr = waypoints.map((c) => `${c[0]},${c[1]}`).join(';');
  const url = `https://router.project-osrm.org/route/v1/${profile}/${coordStr}?overview=full&geometries=geojson`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('OSRM failed');
    const data = await res.json();
    const coords = data?.routes?.[0]?.geometry?.coordinates;
    if (Array.isArray(coords) && coords.length > 2) {
      routeCache.set(key, coords);
      try {
        sessionStorage.setItem(key, JSON.stringify(coords));
      } catch {
        // Ignore quota errors
      }
      return coords;
    }
  } catch {
    // Fall back to waypoints if offline or rate-limited
  }
  return waypoints;
}

/**
 * Fetches real Pune Metro Aqua Line and Purple Line railway track geometry from OpenStreetMap Overpass API.
 */
export async function fetchPuneMetroTracks() {
  const key = 'pune_metro_osm_tracks_v1';
  if (routeCache.has(key)) return routeCache.get(key);

  try {
    const cached = sessionStorage.getItem(key);
    if (cached) {
      const parsed = JSON.parse(cached);
      routeCache.set(key, parsed);
      return parsed;
    }
  } catch {
    // Ignore storage errors
  }

  // Query real Pune Metro subway/light_rail relations & ways in Pune bounding box
  const query = `
    [out:json][timeout:15];
    (
      relation["route"="subway"](18.48,73.78,18.65,73.96);
      relation["route"="light_rail"](18.48,73.78,18.65,73.96);
    );
    out body;
    >;
    out skel qt;
  `;

  try {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      body: `data=${encodeURIComponent(query)}`,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    });
    if (!res.ok) throw new Error('Overpass failed');
    const data = await res.json();

    const nodes = new Map();
    const ways = new Map();
    const relations = [];

    for (const el of data.elements || []) {
      if (el.type === 'node') nodes.set(el.id, [el.lon, el.lat]);
      else if (el.type === 'way') ways.set(el.id, el.nodes || []);
      else if (el.type === 'relation') relations.push(el);
    }

    const aquaLines = [];
    const purpleLines = [];

    for (const rel of relations) {
      const name = `${rel.tags?.name || ''} ${rel.tags?.ref || ''} ${rel.tags?.colour || ''}`.toLowerCase();
      const isAqua = name.includes('aqua') || name.includes('line 2') || name.includes('vanaz') || name.includes('ramwadi');
      const isPurple = name.includes('purple') || name.includes('line 1') || name.includes('pcmc') || name.includes('swargate');
      if (!isAqua && !isPurple) continue;

      for (const member of rel.members || []) {
        if (member.type !== 'way' || member.role === 'platform') continue;
        const nds = ways.get(member.ref);
        if (!nds || nds.length < 2) continue;
        const coords = nds.map((id) => nodes.get(id)).filter(Boolean);
        if (coords.length < 2) continue;
        if (isAqua) aquaLines.push(coords);
        else purpleLines.push(coords);
      }
    }

    if (aquaLines.length > 0 || purpleLines.length > 0) {
      const result = { aqua: aquaLines, purple: purpleLines };
      routeCache.set(key, result);
      try {
        sessionStorage.setItem(key, JSON.stringify(result));
      } catch {
        // Ignore quota errors
      }
      return result;
    }
  } catch {
    // Fallback handled by caller
  }

  return null;
}

export function profileForMode(mode) {
  if (mode === 'walk') return 'foot';
  if (mode === 'cycle') return 'bike';
  return 'driving';
}

export function distanceKm(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[1] - a[1]);
  const dLng = toRad(b[0] - a[0]);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

export function bearingDegrees(from, to) {
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const lat1 = toRad(from[1]);
  const lat2 = toRad(to[1]);
  const dLng = toRad(to[0] - from[0]);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function compassLabel(deg) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(((deg || 0) % 360) / 45) % 8];
}

// Zero-dependency GTFS-Realtime v2.0 Protobuf (.pb) decoder
function readVarint(bytes, state) {
  let result = 0;
  let shift = 0;
  while (state.pos < bytes.length) {
    const b = bytes[state.pos++];
    result += (b & 0x7f) * 2 ** shift;
    if ((b & 0x80) === 0) break;
    shift += 7;
  }
  return result;
}

function skipField(bytes, state, wireType) {
  if (wireType === 0) readVarint(bytes, state);
  else if (wireType === 1) state.pos += 8;
  else if (wireType === 2) {
    const len = readVarint(bytes, state);
    state.pos += len;
  } else if (wireType === 5) state.pos += 4;
}

const utf8 = new TextDecoder();

function decodeTrip(bytes, start, end) {
  const s = { pos: start };
  const out = {};
  while (s.pos < end) {
    const tag = readVarint(bytes, s);
    const field = tag >>> 3;
    const wire = tag & 7;
    if (wire === 2) {
      const len = readVarint(bytes, s);
      const str = utf8.decode(bytes.subarray(s.pos, s.pos + len));
      s.pos += len;
      if (field === 1) out.trip_id = str;
      else if (field === 5) out.route_id = str;
    } else skipField(bytes, s, wire);
  }
  return out;
}

function decodeVehicleDesc(bytes, start, end) {
  const s = { pos: start };
  const out = {};
  while (s.pos < end) {
    const tag = readVarint(bytes, s);
    const field = tag >>> 3;
    const wire = tag & 7;
    if (wire === 2) {
      const len = readVarint(bytes, s);
      const str = utf8.decode(bytes.subarray(s.pos, s.pos + len));
      s.pos += len;
      if (field === 1) out.id = str;
      else if (field === 2) out.label = str;
      else if (field === 3) out.license_plate = str;
    } else skipField(bytes, s, wire);
  }
  return out;
}

function decodePosition(bytes, view, start, end) {
  const s = { pos: start };
  const out = {};
  while (s.pos < end) {
    const tag = readVarint(bytes, s);
    const field = tag >>> 3;
    const wire = tag & 7;
    if (wire === 5) {
      const val = view.getFloat32(s.pos, true);
      s.pos += 4;
      if (field === 1) out.latitude = val;
      else if (field === 2) out.longitude = val;
      else if (field === 3) out.bearing = val;
      else if (field === 5) out.speed = val;
    } else skipField(bytes, s, wire);
  }
  return out;
}

function decodeVehiclePosition(bytes, view, start, end) {
  const s = { pos: start };
  const out = {};
  while (s.pos < end) {
    const tag = readVarint(bytes, s);
    const field = tag >>> 3;
    const wire = tag & 7;
    if (wire === 2) {
      const len = readVarint(bytes, s);
      const subEnd = s.pos + len;
      if (field === 1) out.trip = decodeTrip(bytes, s.pos, subEnd);
      else if (field === 2) out.position = decodePosition(bytes, view, s.pos, subEnd);
      else if (field === 8) out.vehicle = decodeVehicleDesc(bytes, s.pos, subEnd);
      s.pos = subEnd;
    } else if (wire === 0 && field === 5) {
      out.timestamp = readVarint(bytes, s);
    } else skipField(bytes, s, wire);
  }
  return out;
}

export function decodeGtfsRtProtobuf(buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const s = { pos: 0 };
  const entity = [];
  let headerTimestamp = Math.floor(Date.now() / 1000);

  while (s.pos < bytes.length) {
    const tag = readVarint(bytes, s);
    const field = tag >>> 3;
    const wire = tag & 7;
    if (wire === 2) {
      const len = readVarint(bytes, s);
      const end = s.pos + len;
      if (field === 1) {
        const hs = { pos: s.pos };
        while (hs.pos < end) {
          const htag = readVarint(bytes, hs);
          if ((htag >>> 3) === 3 && (htag & 7) === 0) headerTimestamp = readVarint(bytes, hs);
          else skipField(bytes, hs, htag & 7);
        }
      } else if (field === 2) {
        const es = { pos: s.pos };
        const ent = {};
        while (es.pos < end) {
          const etag = readVarint(bytes, es);
          const ef = etag >>> 3;
          const ew = etag & 7;
          if (ew === 2) {
            const elen = readVarint(bytes, es);
            const eEnd = es.pos + elen;
            if (ef === 1) ent.id = utf8.decode(bytes.subarray(es.pos, eEnd));
            else if (ef === 4) ent.vehicle = decodeVehiclePosition(bytes, view, es.pos, eEnd);
            es.pos = eEnd;
          } else skipField(bytes, es, ew);
        }
        if (ent.vehicle) entity.push(ent);
      }
      s.pos = end;
    } else skipField(bytes, s, wire);
  }
  return { header: { timestamp: headerTimestamp }, entity };
}

export function parseGtfsRtVehicles(json) {
  const entities = json?.entity || json?.entities || [];
  const vehicles = [];

  for (const item of entities) {
    const v = item?.vehicle;
    const pos = v?.position;
    if (!pos || typeof pos.latitude !== 'number' || typeof pos.longitude !== 'number') continue;
    if (pos.latitude < 18.35 || pos.latitude > 18.75 || pos.longitude < 73.65 || pos.longitude > 74.1) continue;

    const rawRoute = v?.trip?.route_id || v?.trip?.routeId || v?.vehicle?.label || '';
    const routeMatch = String(rawRoute).match(/^([A-Za-z0-9-]+)/);
    const routeNumber = routeMatch ? routeMatch[1] : 'PMPML';
    const speedMs = typeof pos.speed === 'number' ? pos.speed : 0;

    vehicles.push({
      id: item.id || v?.vehicle?.id || `${routeNumber}-${vehicles.length}`,
      vehicleLabel: v?.vehicle?.label || v?.vehicle?.license_plate || v?.vehicle?.id || 'PMPML Bus',
      routeNumber,
      tripId: v?.trip?.trip_id || v?.trip?.tripId || '',
      coords: [pos.longitude, pos.latitude],
      bearing: typeof pos.bearing === 'number' ? Math.round(pos.bearing) : 0,
      speedKmh: Math.round(speedMs * 3.6),
      nextStop: 'Live GPS feed',
      etaMin: null,
      timestamp: Number(v?.timestamp || json?.header?.timestamp || Math.floor(Date.now() / 1000)),
      source: 'gtfs-rt',
      delayMin: 0
    });
  }
  return vehicles;
}

const PMPML_SOURCE = 'reclaim-city';
const MAX_FEED_AGE_SECONDS = 180;
const RECENT_FIX_SECONDS = 300;

let routeNumbersRequest;

export function classifyPmpmlBusType(registration = '', routeNumber = '', routeMeta = null, row = []) {
  const reg = String(registration).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const rt = String(routeNumber).toUpperCase();
  const metaStr = routeMeta ? JSON.stringify(routeMeta).toLowerCase() : '';
  const extraStr = row.slice(6).map((x) => String(x ?? '')).join(' ').toLowerCase();
  const hay = `${metaStr} ${extraStr} ${rt.toLowerCase()}`;

  // 1. Electric E-Buses (Olectra / JBM / PMI Pune PMPML electric series & explicit tags)
  if (
    hay.includes('elec') ||
    hay.includes('ebus') ||
    hay.includes('e-bus') ||
    hay.includes('olectra') ||
    hay.includes('jbm') ||
    /\bev\b/.test(hay) ||
    /^MH12(PQ|TV|UM|VT|WF|NX|XM)/.test(reg) ||
    /^MH14(HU|LX|KQ)/.test(reg)
  ) {
    return 'electric';
  }

  // 2. AC Buses (Airport Express / Vayu / Metro Feeder / AC BRTS)
  if (
    routeMeta?.ac === true ||
    /\bac\b/.test(hay) ||
    hay.includes('a/c') ||
    hay.includes('vayu') ||
    hay.includes('airport') ||
    hay.includes('metro') ||
    /^M\d|^V\d|^AC/.test(rt)
  ) {
    return 'ac';
  }

  // 3. Standard PMPML CNG / Normal City Bus
  return 'normal';
}

function fetchPmpmlRouteNumbers() {
  routeNumbersRequest ??= fetchPmpmlJson('data/timings.json')
    .then((timings) => {
      const routeInfo = new Map();
      for (const [code, route] of Object.entries(timings)) {
        if (typeof route?.sn === 'string' && route.sn) {
          routeInfo.set(code, { sn: route.sn, meta: route });
        }
      }
      if (!routeInfo.size) throw new Error('Route numbers are unavailable');
      return routeInfo;
    })
    .catch(() => {
      routeNumbersRequest = undefined;
      return new Map();
    });
  return routeNumbersRequest;
}

function parsePmpmlVehicles(rows, routeInfo, format) {
  const vehicles = [];
  for (const row of rows) {
    if (!Array.isArray(row)) continue;
    const [registration, routeCode, lat, lon, bearing, timestamp] = row;
    if (typeof registration !== 'string' || !registration ||
        !Number.isFinite(lat) || Math.abs(lat) > 90 ||
        !Number.isFinite(lon) || Math.abs(lon) > 180 ||
        !Number.isFinite(timestamp) || timestamp <= 0) continue;

    const code = String(routeCode ?? '');
    const info = routeInfo.get(code);
    const routeNumber = info?.sn || code.replace(/^c:/, '') || 'Unknown';
    const flags = typeof row[6] === 'string' && /^[ael]*$/.test(row[6]) ? row[6] : '';
    const busType = flags.includes('e') ? 'electric' : flags.includes('a') ? 'ac'
      : classifyPmpmlBusType(registration, routeNumber, info?.meta, row);
    const arrivals = Array.isArray(row[7]) ? row[7] : [];
    const stopEtas = [];
    if (format === 2) {
      for (let i = 0; i + 1 < arrivals.length; i += 2) {
        if (Number.isInteger(arrivals[i]) && Number.isFinite(arrivals[i + 1])) {
          stopEtas.push([arrivals[i], timestamp + arrivals[i + 1]]);
        }
      }
    } else {
      for (const arrival of arrivals) {
        if (Array.isArray(arrival) && Number.isInteger(arrival[0]) && Number.isFinite(arrival[1])) stopEtas.push(arrival);
      }
    }

    vehicles.push({
      id: registration,
      vehicleLabel: registration,
      routeNumber,
      workingCode: code,
      flags,
      stopEtas,
      busType,
      coords: [lon, lat],
      bearingKnown: Number.isFinite(bearing),
      bearing: Number.isFinite(bearing) ? ((bearing % 360) + 360) % 360 : 0,
      speedKmh: null,
      timestamp,
      source: PMPML_SOURCE
    });
  }
  return vehicles;
}

export async function fetchLivePmpmlBuses() {
  try {
    const [snapshot, routeNumbers] = await Promise.all([
      fetchPmpmlJson('live/vehicles.json', { cache: 'default' }),
      fetchPmpmlRouteNumbers()
    ]);
    if (!Array.isArray(snapshot?.v) || !Number.isFinite(snapshot.t)) {
      throw new Error('Unexpected vehicle snapshot');
    }

    const feedTime = snapshot.t;
    const vehicles = parsePmpmlVehicles(snapshot.v, routeNumbers, snapshot.fmt);
    if (snapshot.v.length && !vehicles.length) throw new Error('No valid GPS records in the snapshot');
    if (Date.now() / 1000 - feedTime > MAX_FEED_AGE_SECONDS ||
        (vehicles.length && !vehicles.some(({ timestamp }) =>
          timestamp > feedTime - RECENT_FIX_SECONDS && timestamp < feedTime + 600
        ))) {
      throw new Error('Reclaim City has stopped reporting recent GPS fixes');
    }

    return {
      ok: true,
      source: PMPML_SOURCE,
      vehicles,
      feedTime,
      totalCount: vehicles.length,
      error: vehicles.length ? '' : 'No PMPML buses are currently reporting GPS.'
    };
  } catch (error) {
    const reason = error.name === 'TimeoutError' ? 'request timed out' : error.message;
    return {
      ok: false,
      source: 'offline',
      vehicles: [],
      feedTime: 0,
      totalCount: 0,
      error: `Live PMPML tracking unavailable (${reason}).`
    };
  }
}
