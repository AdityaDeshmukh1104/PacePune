import { distanceKm } from '../../utils/osmRouting.js';
import { fetchPmpmlJson } from '../../utils/pmpmlClient.js';
import { normalizeSearch } from './model.js';

const datasets = new Map();
const EMPTY_CONTEXT = { stops: new Map(), termini: [] };

function loadFeatures(path) {
  if (!datasets.has(path)) {
    const request = fetchPmpmlJson(path, { cache: 'default', timeout: 15000 })
      .then((data) => {
        if (!Array.isArray(data?.features)) throw new Error('Invalid route data');
        return data.features;
      })
      .catch(() => {
        datasets.delete(path);
        return [];
      });
    datasets.set(path, request);
  }
  return datasets.get(path);
}

export function servicesForTrackedBus(bus, services) {
  const code = String(bus.workingCode ?? '');
  // The vehicle feed's stop indexes are for the first pattern of its exact working code.
  const matched = code && services.find((service) => service.mode === 'bus' &&
    service.code === code && service.directionIndex === 0);
  if (matched) return { matched, alternatives: [] };

  const number = String(bus.routeNumber ?? '').trim().toUpperCase();
  return {
    matched: null,
    alternatives: number && number !== 'UNKNOWN'
      ? services.filter((service) => service.mode === 'bus' && String(service.number).toUpperCase() === number)
      : []
  };
}

export function trackedArrivals(bus, service, now) {
  const arrivals = new Map();
  if (!service || service.code !== bus.workingCode || service.directionIndex !== 0 ||
      !Number.isFinite(bus.timestamp) || now - bus.timestamp * 1000 > 300_000) return arrivals;

  const indexes = new Set(service.stops.map((stop) => stop.stopIndex));
  for (const [index, seconds] of bus.stopEtas ?? []) {
    const arrival = seconds * 1000;
    if (!indexes.has(index) || !Number.isFinite(arrival) || arrival < now || arrival > now + 3_600_000) continue;
    if (!arrivals.has(index) || arrival < arrivals.get(index)) arrivals.set(index, arrival);
  }
  return arrivals;
}

function isCoordinate(point) {
  return Array.isArray(point) && Number.isFinite(point[0]) && Number.isFinite(point[1]) &&
    Math.abs(point[0]) <= 180 && Math.abs(point[1]) <= 90;
}

function selectShape(features, service) {
  const start = service.stops[0].coords;
  const end = service.stops.at(-1).coords;
  const shape = features.find(({ properties, geometry }) =>
    String(properties?.code) === service.code && geometry?.type === 'LineString' &&
    geometry.coordinates?.length >= 2 && geometry.coordinates.every(isCoordinate));
  if (!shape) return null;

  const coordinates = shape.geometry.coordinates;
  const first = coordinates[0];
  const last = coordinates.at(-1);
  const forward = [distanceKm(first, start), distanceKm(last, end)];
  const reverse = [distanceKm(last, start), distanceKm(first, end)];
  if (Math.max(...forward) <= .75 && forward[0] + forward[1] <= reverse[0] + reverse[1]) return coordinates;
  if (Math.max(...reverse) <= .75) return [...coordinates].reverse();
  return null;
}

export async function publishedTrackingPath(service) {
  if (!service?.code) return null;
  const lite = await loadFeatures('data/routes_lite.geojson');
  const path = selectShape(lite, service);
  if (path) return path;
  return selectShape(await loadFeatures('data/mtc_routes.geojson'), service);
}

function listedRoutes(value) {
  return typeof value === 'string' ? value.split(',').map((name) => name.trim()).filter(Boolean) : [];
}

export async function loadTrackingStopContext() {
  const [stopFeatures, terminalFeatures] = await Promise.all([
    loadFeatures('data/bus_stops.geojson'), loadFeatures('data/bus_termini.geojson')
  ]);
  if (!stopFeatures.length && !terminalFeatures.length) return EMPTY_CONTEXT;

  const stops = new Map(stopFeatures.flatMap(({ properties }) =>
    properties?.stop_id == null ? [] : [[String(properties.stop_id), {
      routes: listedRoutes(properties['route name']),
      count: Number(properties.nroutes) || 0
    }]]));
  const termini = terminalFeatures.flatMap(({ properties, geometry }) => {
    if (geometry?.type !== 'Point' || !isCoordinate(geometry.coordinates)) return [];
    return [{
      coords: geometry.coordinates,
      name: properties?.['Stop Name'] || properties?.['Name of th'] || '',
      routes: listedRoutes(properties?.route_name),
      owner: properties?.Ownership || ''
    }];
  });
  return { stops, termini };
}

export function trackingStopDetails(service, context) {
  if (!service) return [];
  return service.stops.map((stop, index) => {
    const detail = context.stops.get(String(stop.sourceId ?? ''));
    const name = normalizeSearch(stop.name);
    const terminal = context.termini.find((point) => {
      const gap = distanceKm(stop.coords, point.coords);
      return gap <= .12 && (normalizeSearch(point.name) === name ||
        (gap <= .035 && point.routes.includes(String(service.number))));
    });
    return {
      ...stop,
      sequence: index,
      routes: detail?.routes.length ? detail.routes : terminal?.routes ?? [],
      routeCount: detail?.count || terminal?.routes.length || 0,
      terminal
    };
  });
}

export { EMPTY_CONTEXT };
