import { AQUA_LINE, BUS_ROUTES, PLACES, PURPLE_LINE, ROUTE_OPTIONS } from '../../data/puneTransitData.js';
import { fetchPmpmlJson } from '../../utils/pmpmlClient.js';
import { distanceKm } from '../../utils/osmRouting.js';

export const OFFICIAL_TICKETS = 'https://aplipmpml.app/home';
export const METRO_INFO = 'https://www.punemetrorail.org/';
export const RUNTIME_CACHE = 'pacepune-transit-data-v1';
export const STORE_KEY = 'pacepune-rider-v1';

export const DEFAULT_PREFS = {
  language: 'en', largerText: false, contrast: false, reducedMotion: false,
  approaching: true, getOff: true, alerts: true, ticketReminders: false,
  rememberSearches: true, allowLocation: true
};

const blank = {
  profile: null, prefs: DEFAULT_PREFS, places: [], routes: [], recent: [], tickets: [],
  journey: null, history: [], offline: null, paymentMethod: 'UPI'
};

export function readRider() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY)) || {};
    return { ...blank, ...saved, prefs: { ...DEFAULT_PREFS, ...saved.prefs } };
  } catch {
    return blank;
  }
}

export function saveRider(rider) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(rider));
    return true;
  } catch {
    return false;
  }
}

const localMetro = [AQUA_LINE, PURPLE_LINE].flatMap((line) => [false, true].map((reverse) => ({
  key: line.id + (reverse ? '-reverse' : ''),
  number: line.name,
  mode: line.id,
  stops: reverse ? [...line.stations].reverse() : line.stations
})));

const localBus = BUS_ROUTES.flatMap((route) => [false, true].map((reverse) => ({
  key: route.id + (reverse ? '-reverse' : ''),
  number: route.number,
  mode: 'bus',
  stops: reverse ? [...route.stops].reverse() : route.stops
})));

export const localServices = [...localMetro, ...localBus];

export const normalizeSearch = (value) => String(value || '').toLocaleLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim();
export const toClock = (value) => new Intl.DateTimeFormat('en-IN', {
  hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata'
}).format(value);
export const toDate = (value) => new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata'
}).format(value);

function upstreamServices(routes, timings) {
  return Object.entries(routes).flatMap(([code, route]) => (route?.d || []).flatMap((direction, directionIndex) => {
    if (!route.sn || !Array.isArray(direction.s)) return [];
    const stops = direction.s.flatMap(([id, name, lat, lon], index) => (
      typeof name === 'string' && Number.isFinite(lat) && Number.isFinite(lon)
        ? [{ id: 'pmpml-' + id, name, area: 'PMPML bus stop', coords: [lon, lat], sourceId: id, stopIndex: index }]
        : []
    ));
    if (stops.length < 2) return [];
    return [{
      key: code + ':' + directionIndex, code, directionIndex, number: route.sn, mode: 'bus',
      from: direction.o || stops[0].name, to: direction.e || stops.at(-1).name,
      operator: route.ag, timing: timings[code], stops
    }];
  }));
}

export async function loadCatalogue() {
  const stopUrl = '/api/gtfs/pmpml/data/route_stops.json';
  const timeUrl = '/api/gtfs/pmpml/data/timings.json';
  let files;
  let source = 'live';
  try {
    files = await Promise.all([fetchPmpmlJson('data/route_stops.json'), fetchPmpmlJson('data/timings.json')]);
    if (!Object.values(files[0]).some((route) => Array.isArray(route?.d))) throw new Error('Invalid catalogue');
  } catch {
    try {
      const cache = await caches.open(RUNTIME_CACHE);
      const entries = await Promise.all([cache.match(stopUrl), cache.match(timeUrl)]);
      if (!entries.every(Boolean)) throw new Error('No downloaded catalogue');
      files = await Promise.all(entries.map((response) => response.json()));
      source = 'downloaded';
    } catch {
      return { services: localServices, source: 'bundled', files: null };
    }
  }
  const buses = upstreamServices(...files);
  return { services: buses.length ? [...localMetro, ...buses] : localServices, source, files };
}

export async function storeCatalogue(files) {
  if (!files || !('caches' in globalThis)) return false;
  try {
    const cache = await caches.open(RUNTIME_CACHE);
    await Promise.all(['route_stops', 'timings'].map((key, i) => (
      cache.put('/api/gtfs/pmpml/data/' + key + '.json', Response.json(files[i]))
    )));
    return true;
  } catch {
    return false;
  }
}

export function availablePlaces(services) {
  const places = new Map(PLACES.map((place) => [place.id, place]));
  for (const service of services) {
    for (const stop of service.stops) {
      if (!places.has(stop.id)) {
        places.set(stop.id, {
          ...stop,
          area: stop.area || (service.mode === 'bus' ? 'PMPML bus stop' : service.number),
          type: service.mode === 'bus' ? 'Bus stop' : 'Metro station'
        });
      }
    }
  }
  return [...places.values()];
}

function routeDistance(stops) {
  return stops.slice(1).reduce((total, stop, i) => total + distanceKm(stops[i].coords, stop.coords), 0);
}

function walking(from, to, title) {
  const km = distanceKm(from.coords, to.coords);
  return {
    mode: 'walk', title, detail: Math.round(km * 1000) + ' m · walking estimate',
    minutes: Math.max(1, Math.ceil(km * 15)), coords: [from.coords, to.coords]
  };
}

function rideSection(service, a, b) {
  const stops = service.stops.slice(a, b + 1);
  const start = stops[0], end = stops.at(-1);
  return {
    mode: service.mode,
    title: service.mode === 'bus' ? 'PMPML ' + service.number : service.number,
    detail: start.name + ' → ' + end.name + ' · ' + (stops.length - 1) + ' stops',
    minutes: Math.ceil(routeDistance(stops) * (service.mode === 'bus' ? 3.5 : 2.45)) + Math.ceil(stops.length * .33),
    coords: stops.map((stop) => stop.coords),
    routeNumber: service.number,
    boarding: start, alighting: end, stops
  };
}

export function buildPlans(from, to, services) {
  if (!from || !to || from.id === to.id || !from.coords || !to.coords || distanceKm(from.coords, to.coords) < .025) return [];
  const direct = [];
  const departures = [];
  const arrivals = [];
  for (const service of services) {
    const candidates = (place) => service.stops.map((stop, i) => ({ i, km: distanceKm(place.coords, stop.coords) }))
      .filter(({ km }) => km < .85).sort((a, b) => a.km - b.km).slice(0, 3);
    const starts = candidates(from);
    const ends = candidates(to);
    if (starts.length) departures.push({ service, starts });
    if (ends.length) arrivals.push({ service, ends });
    for (const start of starts) {
      for (const end of ends) {
        if (end.i <= start.i) continue;
        const ride = rideSection(service, start.i, end.i);
        direct.push({
          key: service.mode + ':' + service.number,
          rides: [ride], score: ride.minutes + 15 * (start.km + end.km)
        });
      }
    }
  }

  const transfers = [];
  for (const { service: first, starts } of departures.slice(0, 95)) {
    for (const { service: second, ends } of arrivals.slice(0, 95)) {
      if (first.key === second.key || (first.mode === second.mode && first.number === second.number)) continue;
      for (const start of starts.slice(0, 1)) {
        for (const end of ends.slice(0, 1)) {
          let connection;
          for (let i = start.i + 1; i < first.stops.length; i++) {
            const stop = first.stops[i];
            for (let j = 0; j < end.i; j++) {
              const other = second.stops[j];
              if (Math.abs(stop.coords[0] - other.coords[0]) > .003 || Math.abs(stop.coords[1] - other.coords[1]) > .003) continue;
              const km = distanceKm(stop.coords, other.coords);
              if (km > .32) continue;
              const score = i - start.i + end.i - j + km * 18;
              if (!connection || score < connection.score) connection = { i, j, score };
            }
          }
          if (!connection) continue;
          const a = rideSection(first, start.i, connection.i);
          const b = rideSection(second, connection.j, end.i);
          transfers.push({ key: first.number + '/' + second.number, rides: [a, b], score: a.minutes + b.minutes + 8 + 15 * (start.km + end.km) });
        }
      }
    }
  }

  const keys = new Set();
  const transit = [...direct, ...transfers].sort((a, b) => a.score - b.score)
    .filter(({ key }) => {
      if (keys.has(key)) return false;
      keys.add(key);
      return true;
    }).slice(0, 5).map(({ key, rides }) => {
      const first = rides[0], last = rides.at(-1);
      const firstWalk = walking(from, first.boarding, 'Walk to ' + first.boarding.name);
      const lastWalk = walking(last.alighting, to, 'Walk to ' + to.name);
      const legs = [firstWalk, first];
      if (rides.length > 1) legs.push({
        ...walking(first.alighting, last.boarding, 'Transfer at ' + first.alighting.name),
        mode: 'walk', transfer: true
      }, last);
      legs.push(lastWalk, { mode: 'arrive', title: 'Arrive at ' + to.name, detail: 'Destination' });
      const durationMin = legs.reduce((sum, leg) => sum + (leg.minutes || 0), 0) + rides.length * 5;
      const chips = legs.filter(({ mode }) => mode !== 'arrive').map((leg) => ({
        type: leg.mode, label: leg.routeNumber || leg.minutes + 'm'
      }));
      return {
        id: key, durationMin, legs, chips,
        fareMin: null, fareText: 'Check operator fare',
        walkMin: legs.filter(({ mode }) => mode === 'walk').reduce((sum, leg) => sum + leg.minutes, 0),
        modeLabel: rides.map(({ mode, routeNumber }) => mode === 'bus' ? 'Bus ' + routeNumber : routeNumber).join(' + '),
        summary: rides.length > 1 ? '1 transfer · estimated' : 'Direct service · estimated'
      };
    });

  if (from.id === 'shivajinagar' && to.id === 'eon') return [...ROUTE_OPTIONS, ...transit];
  if (distanceKm(from.coords, to.coords) <= 3.5) {
    const leg = walking(from, to, 'Walk to ' + to.name);
    transit.push({
      id: 'walk', durationMin: leg.minutes, walkMin: leg.minutes, legs: [leg, { mode: 'arrive', title: 'Arrive at ' + to.name }],
      chips: [{ type: 'walk', label: leg.minutes + 'm' }], fareText: 'Free', fareMin: 0, modeLabel: 'Walk', summary: 'Walking estimate'
    });
  }
  return transit;
}

export function journeySteps(route, destination) {
  const steps = [];
  for (const leg of route.legs) {
    const segment = leg.coords?.length >= 2 ? [leg] : [];
    if (leg.mode === 'arrive') continue;
    if (leg.mode === 'walk') {
      steps.push({ kind: leg.transfer ? 'transfer' : steps.length ? 'last' : 'walk', title: leg.title, detail: leg.detail, segment });
      continue;
    }
    const routeNumber = leg.routeNumber || (leg.mode === 'bus' ? leg.title.match(/\b\d+[A-Z]?\b/i)?.[0] : null);
    const extra = { segment, routeNumber, bus: leg.mode === 'bus', boarding: leg.boarding, alighting: leg.alighting, stops: leg.stops };
    if (steps.length && steps.at(-1)?.kind === 'exit') {
      steps.push({ ...extra, kind: 'transfer', title: 'Change services', detail: leg.title });
    }
    steps.push({ ...extra, kind: 'board', title: 'Board your service', detail: leg.title },
      { ...extra, kind: 'ride', title: leg.title, detail: leg.detail },
      { ...extra, kind: 'exit', title: 'Get ready to exit', detail: leg.alighting?.name || leg.detail });
  }
  if (steps.at(-1)?.kind !== 'last') {
    const end = route.legs.flatMap((leg) => leg.coords || []).at(-1);
    if (end && distanceKm(end, destination.coords) > .06) {
      const walk = walking({ coords: end }, destination, 'Walk to ' + destination.name);
      steps.push({ kind: 'last', title: walk.title, detail: walk.detail, segment: [walk] });
    }
  }
  return steps;
}

export function makeTrip(route, from, to) {
  return { route, from, to };
}

export function tripKey({ route, from, to }) {
  return from.id + '|' + to.id + '|' + route.id;
}

export function stopDepartures(stop, vehicles, services, now = Date.now()) {
  if (!stop.coords) return [];
  const workings = new Map(services.filter((s) => s.directionIndex === 0).map((s) => [s.code, s]));
  const matchName = normalizeSearch(stop.name);
  return vehicles.flatMap((bus) => {
    const service = workings.get(bus.workingCode);
    if (!service || !bus.stopEtas?.length) return [];
    let arrival;
    for (const [stopIndex, epoch] of bus.stopEtas) {
      if (epoch * 1000 < now - 30_000 || epoch * 1000 > now + 2_700_000) continue;
      const slot = service.stops.find((item) => item.stopIndex === stopIndex);
      if (slot && (slot.id === stop.id || (distanceKm(slot.coords, stop.coords) < .13 &&
        (normalizeSearch(slot.name) === matchName || distanceKm(slot.coords, stop.coords) < .035)))) {
        arrival = epoch * 1000;
        break;
      }
    }
    return arrival ? [{ ...bus, arrival, destination: service.to }] : [];
  }).sort((a, b) => a.arrival - b.arrival);
}

export const FARES = { single: { name: 'Single ride', amount: 20 }, day: { name: 'Day pass', amount: 70 } };
export const MAX_PASSENGERS = 6;

export function makeId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (value) => value.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function demoTicket(draft, trip, method, now = Date.now()) {
  const id = 'PP-DEMO-' + makeId().slice(0, 12);
  return {
    id, trip, method, createdAt: now, expiresAt: now + (draft.fare === 'day' ? 24 : 1.5) * 3_600_000,
    riderCount: draft.quantity, product: FARES[draft.fare].name,
    amount: FARES[draft.fare].amount * draft.quantity
  };
}
