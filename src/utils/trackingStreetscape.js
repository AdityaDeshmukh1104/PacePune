import { TRACKING_DETAIL_SOURCE, TRACKING_DETAIL_ZOOM, TRACKING_BRIDGE_ZOOM } from '../data/trackingMapStyle.js';
import { SHANIWAR_WADA_PERIMETER } from '../data/puneHeritage.js';
import { buildingPalette } from '../data/trackingCityMaterials.js';
import { createRampMeshBuilder, createTrackingRampLayer } from './trackingRampLayer.js';
import { addBridgeRoute, addRampMesh, addTrackingBridge, collectTrackingBridges, trackingDeckHeight } from './trackingBridges.js';

const RADIUS = 315;
const MAX_BUILDINGS = 380;
const MAX_FACADES = 44;
const MAX_LAMPS = 32;
const MAX_SHELTERS = 6;
const MAX_ROUTE_STANDS = 14;
const MAX_CANOPIES = 190;
const METERS_PER_LAT = 110680;
const METERS_PER_LNG = 111320 * Math.cos(18.53 * Math.PI / 180);
const EMPTY = { type: 'FeatureCollection', features: [] };

// Wall, roof, trim, and glazing are design materials. Footprints and building elevations come from the tiles.
const STYLES = {
  bungalow:   { wall: '#f9e4cf', roof: '#b97056', trim: '#fff1d9', glass: '#678c9e', floors: 2, panes: 2, lights: .48 },
  rowhouse:   { wall: '#f3e2d2', roof: '#bc8271', trim: '#ffecdb', glass: '#7394a3', floors: 3, panes: 2, lights: .44 },
  apartment:  { wall: '#f0e6dc', roof: '#dad8d2', trim: '#faf5ec', accent: '#be9477', glass: '#6c96a5', floors: 9, panes: 4, lights: .44 },
  tower:      { wall: '#dbe8ee', roof: '#b9cbd7', trim: '#f3f8fa', accent: '#8ea8b5', glass: '#668da6', floors: 12, panes: 5, lights: .36 },
  shophouse:  { wall: '#fff1dc', roof: '#e5d7c7', trim: '#fff4df', accent: '#de894a', glass: '#6f97ab', floors: 4, panes: 3, entrance: true, lights: .35 },
  mall:       { wall: '#ddd8df', roof: '#cbc9d6', trim: '#f6eff6', accent: '#c17c9d', glass: '#64859d', floors: 5, panes: 5, entrance: true, lights: .46 },
  office:     { wall: '#a5bfd1', roof: '#b4c7d7', trim: '#e6eff5', accent: '#b58e7a', glass: '#608da9', floors: 12, panes: 6, lights: .22 },
  hospitality:{ wall: '#f6dfc4', roof: '#d3ac90', trim: '#fbefe0', accent: '#bf765f', glass: '#7394ad', floors: 6, panes: 3, entrance: true, lights: .48 },
  civic:      { wall: '#d6e3db', roof: '#c2d3c8', trim: '#f0f4ec', accent: '#83a59b', glass: '#7292a4', floors: 5, panes: 4, entrance: true, lights: .22 },
  hospital:   { wall: '#edf3ef', roof: '#b9d4d2', trim: '#fcfaf1', accent: '#cc6b73', glass: '#78a9b1', floors: 9, panes: 5, entrance: true, lights: .66 },
  industrial: { wall: '#c4d2d2', roof: '#8cabb4', trim: '#dce6e2', accent: '#c89465', glass: '#5f8798', floors: 2, panes: 4, lights: .16 },
  heritage:   { wall: '#ab8671', roof: '#a85944', trim: '#e0b894', accent: '#754939', glass: '#5d4845', floors: 3, panes: 3, entrance: true, lights: .24 }
};

const VENUES = {
  heritage: ['castle', 'fort', 'monument', 'historic', 'heritage', 'palace'],
  hospital: ['hospital', 'clinic', 'healthcare'],
  mall: ['mall', 'department_store', 'supermarket'],
  shophouse: ['shop', 'retail', 'grocery', 'clothing_store', 'convenience', 'chemist', 'pharmacy', 'bakery', 'bank'],
  hospitality: ['restaurant', 'hotel', 'lodging', 'cafe', 'fast_food', 'guest_house'],
  civic: ['school', 'college', 'university', 'library', 'town_hall', 'government', 'public'],
  office: ['office', 'coworking', 'commercial', 'business_park'],
  industrial: ['factory', 'industrial', 'manufacturing', 'warehouse', 'works'],
  apartment: ['apartments', 'residential', 'dormitory'],
  bungalow: ['detached', 'house', 'bungalow']
};

const VENUE_PRIORITY = ['heritage', 'hospital', 'mall', 'industrial', 'civic', 'office', 'hospitality', 'shophouse'];

function useType(tags) {
  return Object.keys(VENUES).find((kind) => VENUES[kind].some((tag) => tags.includes(tag)));
}

const LAMP_ROADS = {
  primary: { edge: 8.5, spacing: 35, height: 8.4, reach: 1.55 },
  secondary: { edge: 7, spacing: 33, height: 7.7, reach: 1.35 },
  tertiary: { edge: 6.1, spacing: 32, height: 6.6, reach: .95 },
  minor: { edge: 4.4, spacing: 38, height: 5.4, reach: .5 },
  service: { edge: 3.2, spacing: 48, height: 4.4, reach: .24 }
};

const distance = ([ax, ay], [bx, by]) => Math.hypot(ax - bx, ay - by);
const nearby = ([x, y], radius = RADIUS) => x * x + y * y <= radius * radius;

function boundsOf(ring) {
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
  for (const [x, y] of ring) {
    west = Math.min(x, west); south = Math.min(y, south);
    east = Math.max(x, east); north = Math.max(y, north);
  }
  return { west, south, east, north };
}

function areaOf(ring) {
  let area = 0;
  for (let i = 1; i < ring.length; i++) {
    area += ring[i - 1][0] * ring[i][1] - ring[i][0] * ring[i - 1][1];
  }
  return area / 2;
}

function centerOf(ring, area) {
  let x = 0, y = 0;
  for (let i = 1; i < ring.length; i++) {
    const [ax, ay] = ring[i - 1], [bx, by] = ring[i];
    const cross = ax * by - bx * ay;
    x += (ax + bx) * cross;
    y += (ay + by) * cross;
  }
  return [x / (6 * area), y / (6 * area)];
}

function pointInRing([x, y], ring) {
  let inside = false;
  for (let i = 1; i < ring.length; i++) {
    const [ax, ay] = ring[i - 1], [bx, by] = ring[i];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

function contains({ bounds, rings }, point) {
  const [x, y] = point;
  return x >= bounds.west && x <= bounds.east && y >= bounds.south && y <= bounds.north &&
    pointInRing(point, rings[0]) && !rings.slice(1).some((hole) => pointInRing(point, hole));
}

function getBuildings(features, project, radius) {
  const buildings = new Map();
  for (const { id, geometry, properties = {} } of features) {
    if ([true, 1, 'true'].includes(properties.hide_3d) || !geometry) continue;
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
    const base = Math.max(0, Number(properties.render_min_height) || 0);
    const hasHeight = Number.isFinite(properties.render_height) && properties.render_height > base + 1;
    const height = hasHeight ? properties.render_height : Math.max(base + 2, 6.5);
    if (height < base + 2) continue;
    for (const polygon of polygons) {
      const rings = polygon.map((ring) => ring.map(project));
      if (!rings[0] || rings[0].length < 4) continue;
      const bounds = boundsOf(rings[0]);
      if (bounds.west > radius || bounds.east < -radius || bounds.south > radius || bounds.north < -radius) continue;
      const signedArea = areaOf(rings[0]);
      const area = Math.abs(signedArea);
      if (area < 20) continue;
      const center = centerOf(rings[0], signedArea);
      if (!nearby(center, radius + Math.min(Math.sqrt(area) / 2, 45))) continue;
      const key = [Math.round(center[0]), Math.round(center[1]), Math.round(area / 8), base, height].join('/');
      const type = useType([properties.building, properties.amenity, properties.office ? 'office' : null,
        properties.historic, properties.class, properties.subclass]);
      buildings.set(key, { id, rings, bounds, center, signedArea, area, base, height, type, distance: Math.hypot(...center) });
    }
  }
  return [...buildings.values()].sort((a, b) => a.distance - b.distance);
}

function getStreetPoints(features, project, radius) {
  const venues = [];
  const lamps = [];
  const stops = [];
  const trees = [];
  for (const { geometry, properties = {} } of features) {
    if (geometry?.type !== 'Point' || properties.indoor === 1 || properties.indoor === true) continue;
    const coords = project(geometry.coordinates);
    if (!nearby(coords, radius)) continue;
    const tags = [properties.subclass, properties.class];
    if (tags.includes('tree')) {
      trees.push(coords);
      continue;
    }
    if (tags.includes('street_lamp')) {
      if (nearby(coords)) lamps.push(coords);
      continue;
    }
    if (tags.includes('bus_stop')) {
      if (nearby(coords)) stops.push(coords);
      continue;
    }
    const style = useType(tags);
    if (style) venues.push({ coords, style });
  }
  venues.sort((a, b) => VENUE_PRIORITY.indexOf(a.style) - VENUE_PRIORITY.indexOf(b.style));
  return { venues, lamps, stops, trees };
}

function buildingStyle(building, venues, districts) {
  const { area, base, height, bounds, center } = building;
  if (building.type) return building.type;
  const seen = venues.find(({ coords }) => contains(building, coords));
  if (seen) return seen.style === 'mall' && area < 380 ? 'shophouse' : seen.style;
  const shorterSide = Math.min(bounds.east - bounds.west, bounds.north - bounds.south);
  const rise = height - base;
  const district = districts.find((entry) => contains(entry, center))?.type;
  if (district === 'hospital' && area > 260) return 'hospital';
  if (district === 'industrial' && area > 270 && rise < 23) return 'industrial';
  if (district === 'office' && area > 330 && rise >= 10) return 'office';
  if (district === 'shophouse' && rise < 14) return area >= 450 ? 'mall' : 'shophouse';
  if (rise >= 30) return area >= 600 ? 'office' : 'tower';
  if (rise >= 9) return 'apartment';
  if (area >= 850) return 'industrial';
  if (area <= 105 && shorterSide > 6) return 'bungalow';
  return 'rowhouse';
}

function facadeEdges({ rings, signedArea }, minimum = 5) {
  return rings[0].slice(0, -1).flatMap((start, index) => {
    const end = rings[0][index + 1];
    const length = distance(start, end);
    if (length < minimum) return [];
    const axis = [(end[0] - start[0]) / length, (end[1] - start[1]) / length];
    const side = signedArea > 0 ? 1 : -1;
    return [{ start, axis, normal: [side * axis[1], -side * axis[0]], length }];
  }).sort((a, b) => b.length - a.length);
}

function closedRing(points) {
  return [...points, points[0]];
}

function strip(edge, start, end, near, far) {
  const point = (along, offset) => [
    edge.start[0] + along * edge.axis[0] + offset * edge.normal[0],
    edge.start[1] + along * edge.axis[1] + offset * edge.normal[1]
  ];
  return closedRing([point(start, near), point(end, near), point(end, far), point(start, far)]);
}

function localNoise(x, y) {
  const value = Math.sin(x * 189.71 + y * 37.93) * 43758.5453;
  return value - Math.floor(value);
}

function addBuilding(building, type, withFacade, origin, extrusion) {
  const { rings, center, area, base, height } = building;
  const width = Math.max(building.bounds.east - building.bounds.west, building.bounds.north - building.bounds.south, 1);
  const shell = rings.map((ring, index) => index ? ring : ring.map(([x, y]) => [
    x + (x - center[0]) * .12 / width, y + (y - center[1]) * .12 / width
  ]));
  const officeGlass = type === 'office' || type === 'tower';
  const residential = ['apartment', 'rowhouse', 'bungalow'].includes(type);
  const identity = Math.round(origin[0] * METERS_PER_LNG + center[0]) +
    Math.round(origin[1] * METERS_PER_LAT + center[1]) * .03;
  const family = residential && type !== 'apartment' ? 'home' : officeGlass ? 'office' :
    ['shophouse', 'mall', 'hospital', 'hospitality'].includes(type) ? 'civic' : type;
  const hasId = typeof building.id === 'number';
  const palette = buildingPalette(family, hasId ? building.id / 2 : localNoise(identity, 71) * 997);
  const style = { ...STYLES[type], ...palette };
  const rise = height - base;
  const variation = localNoise(identity, width);
  if ((withFacade || building.type) && !officeGlass) extrusion(shell, base, height + .08, style.wall, 'typed-building');
  extrusion(shell, height + .08, height + .31, style.roof, 'roof');
  if (officeGlass && rise >= 26) addTowerTop(building, style, variation, extrusion);
  if (!withFacade) return;
  const edges = facadeEdges(building).slice(0, residential || officeGlass || type === 'hospital' ? 4 : 3);
  const floorCount = Math.min(style.floors, Math.max(1, Math.round(rise / 3.35)));
  const floorSpacing = Math.max(2.4, (rise - 1) / floorCount);

  for (const [index, edge] of edges.entries()) {
    const { length } = edge;
    const margin = Math.min(1.2, length * .1);
    extrusion([strip(edge, margin, length - margin, .02, .34)],
      height - .55, height + .34, style.trim, 'roof-trim');
    for (let floor = 0; floor < floorCount; floor++) {
      const groundFloor = base < 1 && floor === 0 && style.entrance;
      const windowBase = base + floor * floorSpacing + (groundFloor ? .25 : officeGlass ? .47 : .8);
      const windowTop = Math.min(windowBase + (groundFloor ? 2.3 : officeGlass ? Math.min(2.5, floorSpacing * .78) : 1.42), height - .65);
      if (windowTop <= windowBase + .2) continue;
      const paneCount = Math.max(1, Math.min(style.panes, Math.floor(length / 2)));
      const paneWidth = (length - 2 * margin) / paneCount;
      for (let bay = 0; bay < paneCount; bay++) {
        const from = margin + bay * paneWidth + paneWidth * (officeGlass ? .04 : .17);
        const to = from + paneWidth * (officeGlass ? .88 : groundFloor ? .75 : .60);
        const window = strip(edge, from, to, .06, .42);
        const lit = localNoise(identity + index * 19.3, floor * 5.1 + bay) < style.lights;
        const lamp = lit ? (residential ? '#ffdda0' : '#ffefc6') : '#52718a';
        extrusion([window], windowBase, windowTop, style.glass, 'glazing', lamp);
        if (residential && type === 'apartment' && bay % 2 === 0 && floor > 0) {
          extrusion([strip(edge, from - .22, to + .22, .07, 1.10)],
            windowBase - .32, windowBase - .10, style.trim, 'balcony');
          extrusion([strip(edge, from - .22, to + .22, .96, 1.10)],
            windowBase - .1, windowBase + .52, style.accent, 'balcony-rail');
        }
      }
      if (officeGlass || type === 'hospital') {
        extrusion([strip(edge, margin, length - margin, .04, .46)],
          windowTop, Math.min(height, windowTop + .24), style.trim, 'floor-band');
      }
      if (groundFloor && index < 2) {
        const bottom = Math.min(windowTop + .1, height - .52);
        extrusion([strip(edge, margin, length - margin, .04, 1.22)],
          bottom, bottom + .23, style.trim, 'canopy');
        extrusion([strip(edge, margin, length - margin, 1.16, 1.25)],
          bottom + .02, bottom + .32, style.accent, 'shop-fascia');
      }
    }
    if (officeGlass || type === 'heritage') {
      for (let offset = margin; offset < length - margin; offset += Math.max(2.3, length / 6)) {
        extrusion([strip(edge, offset, offset + .24, .04, .65)], base + .45, height + .28, style.accent, 'facade-fin');
      }
    }
    if (type === 'industrial' && index === 0 && length > 7) {
      const dock = strip(edge, length * .13, length * .72, .04, .46);
      extrusion([dock], base + .05, Math.min(height - .6, base + 3.25), '#718891', 'loading-bay', '#8897a1');
    }
    if (type === 'hospital' && index === 0 && length > 8 && rise > 5) {
      const mid = length / 2;
      const sign = [strip(edge, mid - .95, mid + .95, .43, .58)];
      const z = Math.min(base + 4.3, height - 1.15);
      extrusion(sign, z - .7, z + .7, '#f9fbf8', 'hospital-sign', '#ffeed9');
      extrusion([strip(edge, mid - .5, mid + .5, .55, .66)], z - .13, z + .13, '#ce646d', 'hospital-mark');
      extrusion([strip(edge, mid - .14, mid + .14, .61, .68)], z - .47, z + .47, '#ce646d', 'hospital-mark');
    }
  }

  if ((residential && rise < 10 && variation > .24) || type === 'heritage' || type === 'industrial') {
    addRoofProfile(building, type, style, extrusion);
  }

  if (area > 130 && contains(building, center)) {
    const [x, y] = center;
    const size = Math.min(Math.sqrt(area) * .095, 2.4);
    const serviceBox = closedRing([[x - size, y - size], [x + size, y - size], [x + size, y + size], [x - size, y + size]]);
    if (serviceBox.every((point) => contains(building, point))) {
      extrusion([serviceBox], height + .29, height + (type === 'mall' ? 1.8 : 1.25), style.trim, 'roof-plant');
      const vent = serviceBox.map(([vx, vy]) => [x + (vx - x) * .59, y + (vy - y) * .59]);
      extrusion([vent], height + (type === 'mall' ? 1.8 : 1.25),
        height + (type === 'mall' ? 2.05 : 1.5), style.accent ?? '#cbd8e6', 'roof-vent');
    }
  }
}

function addTowerTop(building, style, variation, extrusion) {
  const { bounds, center: [x, y], height } = building;
  const dx = Math.min((bounds.east - bounds.west) * .26, 10);
  const dy = Math.min((bounds.north - bounds.south) * .27, 10);
  if (dx < 2 || dy < 2) return;
  const rounded = variation < .32;
  const deck = (size) => rounded ? closedRing(Array.from({ length: 10 }, (_, i) => [
    x + dx * size * Math.cos(i * Math.PI / 5), y + dy * size * Math.sin(i * Math.PI / 5)
  ])) : closedRing([
    [x - dx * size, y - dy * size], [x + dx * size, y - dy * size],
    [x + dx * size, y + dy * size], [x - dx * size, y + dy * size]
  ]);
  const profile = deck(1);
  if (!profile.every((point) => contains(building, point))) return;
  const top = height + Math.min(4.3, height * .075);
  extrusion([profile], height + .27, top, style.glass, 'tower-penthouse');
  extrusion([deck(1.05)], top -.17, top + .18, style.trim, 'tower-cornice');
  if (variation > .64) {
    extrusion([deck(.46)], top + .12, top + 1.28, style.roof, 'tower-mechanical');
  }
}

function addRoofProfile(building, type, style, extrusion) {
  const { bounds, center, height } = building;
  if (!contains(building, center)) return;
  const halfX = Math.min((bounds.east - bounds.west) * .31, 18);
  const halfY = Math.min((bounds.north - bounds.south) * .31, 18);
  const longX = halfX >= halfY;
  const profiles = type === 'industrial' ? [-.62, 0, .62] : [0];
  for (const offset of profiles) {
    for (let tier = 0; tier < 3; tier++) {
      const width = 1 - tier * .24;
      const dx = halfX * (longX ? .92 : width / profiles.length);
      const dy = halfY * (!longX ? .92 : width / profiles.length);
      const x = center[0] + (!longX ? offset * halfX : 0);
      const y = center[1] + (longX ? offset * halfY : 0);
      const cover = closedRing([[x - dx, y - dy], [x + dx, y - dy], [x + dx, y + dy], [x - dx, y + dy]]);
      if (!cover.every((point) => contains(building, point))) continue;
      extrusion([cover], height + .3 + tier * .56, height + .86 + tier * .56, style.roof,
        type === 'industrial' ? 'factory-roof' : 'tiled-roof');
    }
  }
}

function addFortWalls(project, extrusion) {
  const outline = SHANIWAR_WADA_PERIMETER.map(project);
  if (!outline.some((point) => nearby(point, 700))) return;
  const fort = { rings: [outline], signedArea: areaOf(outline) };
  const edges = facadeEdges(fort, 1);
  for (const edge of edges) {
    const { length } = edge;
    extrusion([strip(edge, -.45, length + .45, -2.1, .12)], 0, 6.4, '#968477', 'fort-rampart');
    extrusion([strip(edge, -.25, length + .25, -1.35, .13)], 6.25, 7.05, '#b69d86', 'fort-parapet');
    for (let offset = 1; offset < length - 1; offset += 3.1) {
      extrusion([strip(edge, offset - .63, offset + .63, -.84, .18)], 7, 7.85, '#bda58d', 'fort-merlon');
    }
  }
}

function landUseModels(areas, project) {
  return areas.flatMap(({ geometry, properties }) => {
    const type = useType([properties?.class, properties?.subclass]);
    if (!type) return [];
    const polygons = geometry?.type === 'Polygon' ? [geometry.coordinates] :
      geometry?.type === 'MultiPolygon' ? geometry.coordinates : [];
    return polygons.map((polygon) => {
      const rings = polygon.map((ring) => ring.map(project));
      return { rings, bounds: boundsOf(rings[0]), type };
    });
  });
}

function nearestCurb(stop, roads) {
  let best;
  for (const { start, length, axis, edge } of roads) {
    const [vx, vy] = [stop[0] - start[0], stop[1] - start[1]];
    const measure = Math.max(0, Math.min(length, vx * axis[0] + vy * axis[1]));
    const foot = [start[0] + axis[0] * measure, start[1] + axis[1] * measure];
    const gap = distance(stop, foot);
    if (gap > 21 || gap >= (best?.gap ?? Infinity)) continue;
    const sign = (stop[0] - foot[0]) * axis[1] - (stop[1] - foot[1]) * axis[0] < 0 ? -1 : 1;
    const normal = [sign * axis[1], -sign * axis[0]];
    const curb = Math.max(edge + 1.35, gap);
    const center = [foot[0] + curb * normal[0], foot[1] + curb * normal[1]];
    best = { start: center, axis, normal, gap, edge };
  }
  return best;
}

function roadsideDetails(features, project, buildings, mapped, stops, landscapeRadius) {
  const lamps = mapped.map((point) => ({ point, height: 6.4, reach: .85, direction: [1, 0] }));
  const candidates = [];
  const roads = [];
  for (const { geometry, properties = {} } of features) {
    const model = LAMP_ROADS[properties.class];
    if (!model || !geometry || properties.brunnel || Number(properties.layer) || properties.ramp === 1 || properties.access === false) continue;
    const lines = geometry.type === 'LineString' ? [geometry.coordinates] : geometry.type === 'MultiLineString' ? geometry.coordinates : [];
    for (const line of lines) {
      const points = line.map(project);
      let carry = model.spacing * .54;
      let side = 1;
      for (let index = 1; index < points.length; index++) {
        const start = points[index - 1];
        const end = points[index];
        const length = distance(start, end);
        if (length <= 0) continue;
        const axis = [(end[0] - start[0]) / length, (end[1] - start[1]) / length];
        if (Math.min(start[0], end[0]) < landscapeRadius && Math.max(start[0], end[0]) > -landscapeRadius &&
            Math.min(start[1], end[1]) < landscapeRadius && Math.max(start[1], end[1]) > -landscapeRadius) {
          roads.push({ start, length, axis, edge: model.edge, streetClass: properties.class });
        }
        while (carry < length) {
          const outward = [axis[1] * side, -axis[0] * side];
          const point = [
            start[0] + axis[0] * carry + outward[0] * model.edge,
            start[1] + axis[1] * carry + outward[1] * model.edge
          ];
          if (nearby(point, RADIUS - 38)) {
            candidates.push({ point, height: model.height, reach: model.reach, direction: [-outward[0], -outward[1]] });
          }
          carry += model.spacing;
          side *= -1;
        }
        carry -= length;
      }
    }
  }
  candidates.sort((a, b) => Math.hypot(...a.point) - Math.hypot(...b.point));
  for (const candidate of candidates) {
    if (lamps.length >= MAX_LAMPS) break;
    if (!lamps.some(({ point }) => distance(point, candidate.point) < 15) &&
        !buildings.some((building) => contains(building, candidate.point))) lamps.push(candidate);
  }
  const shelters = [];
  for (const stop of stops.sort((a, b) => Math.hypot(...a) - Math.hypot(...b))) {
    if (shelters.length >= MAX_SHELTERS) break;
    const best = nearestCurb(stop, roads);
    if (best && !shelters.some(({ start }) => distance(start, best.start) < 12) &&
        !buildings.some((building) => contains(building, best.start))) shelters.push(best);
  }

  return { lamps: lamps.slice(0, MAX_LAMPS), shelters, roads };
}

function addLamp({ point, direction, height, reach }, extrusion) {
  const arm = { start: point, axis: direction, normal: [-direction[1], direction[0]] };
  extrusion([strip(arm, -.29, .29, -.29, .29)], 0, .28, '#aaa295', 'lamp-foot');
  extrusion([strip(arm, -.11, .11, -.11, .11)], .24, height, '#4b554f', 'lamp-pole');
  extrusion([strip(arm, 0, reach, -.085, .085)], height - .18, height, '#4b554f', 'lamp-arm');
  extrusion([strip(arm, reach - .15, reach + .25, -.18, .18)], height - .25, height + .015, '#e8dcbf', 'lamp-head', '#ffe88e');
}

function addShelter(shelter, extrusion) {
  extrusion([strip(shelter, -2.8, 2.8, -.86, .86)], 0, .16, '#beb5a3', 'shelter-base');
  extrusion([strip(shelter, -2.62, 2.62, -.8, .82)], 2.43, 2.7, '#386458', 'shelter-roof');
  extrusion([strip(shelter, -2.41, 2.41, .52, .67)], .43, 2.43, '#828f86', 'shelter-back');
  extrusion([strip(shelter, -2.3, 2.3, .06, .49)], .39, .52, '#6a6154', 'shelter-seat');
  for (const x of [-2.42, 2.42]) {
    extrusion([strip(shelter, x - .075, x + .075, -.62, -.46)], .16, 2.45, '#4d5d55', 'shelter-post');
  }
}

function addRouteStand(stand, isTerminal, extrusion) {
  if (isTerminal) {
    addShelter(stand, extrusion);
    extrusion([strip(stand, -2.62, 2.62, -.86, -.69)], 2.36, 2.59, '#9ae6c4', 'route-stand-fascia');
    return;
  }
  extrusion([strip(stand, -.55, .55, -.42, .42)], 0, .14, '#bdbbb1', 'route-stop-base');
  extrusion([strip(stand, -.075, .075, -.075, .075)], .14, 2.43, '#244d43', 'route-stop-post');
  extrusion([strip(stand, -.37, .37, -.09, .09)], 1.91, 2.44, '#76d5b3', 'route-stop-sign');
}

function localIndex(items, boundsFor, radius) {
  const cells = new Map();
  const size = 65;
  for (const item of items) {
    const { west, east, south, north } = boundsFor(item);
    for (let x = Math.floor(Math.max(-radius, west) / size); x <= Math.floor(Math.min(radius, east) / size); x++) {
      for (let y = Math.floor(Math.max(-radius, south) / size); y <= Math.floor(Math.min(radius, north) / size); y++) {
        const key = x + '/' + y;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(item);
      }
    }
  }
  return (point) => cells.get(Math.floor(point[0] / size) + '/' + Math.floor(point[1] / size)) ?? [];
}

function polygonAreas(features, project) {
  return features.flatMap(({ geometry }) => {
    const polygons = geometry?.type === 'Polygon' ? [geometry.coordinates] :
      geometry?.type === 'MultiPolygon' ? geometry.coordinates : [];
    return polygons.flatMap((polygon) => {
      const rings = polygon.map((ring) => ring.map(project));
      return rings[0]?.length ? [{ rings, bounds: boundsOf(rings[0]) }] : [];
    });
  });
}

function screenCoverage(items, view, limit, getPoint, margin = 0) {
  if (!view) return items.slice(0, limit);
  const bins = new Map();
  for (const item of items) {
    const { x, y } = view.screen(getPoint(item));
    if (x < -60 || x > view.width + 60 || y < -55 || y > view.height + margin) continue;
    const key = Math.floor(x / 110) + '/' + Math.floor(y / 88);
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key).push(item);
  }
  const output = [];
  const groups = [...bins.values()];
  for (let i = 0; output.length < limit; i++) {
    let seen = false;
    for (const group of groups) {
      if (i >= group.length) continue;
      seen = true;
      output.push(group[i]);
      if (output.length === limit) return output;
    }
    if (!seen) break;
  }
  return output;
}

function addCityTrees({ areas, waterAreas, origin, project, footprints, roads, mapped, view, radius }, extrusion) {
  const spacing = 23;
  const phaseX = -(origin[0] * METERS_PER_LNG % spacing);
  const phaseY = -(origin[1] * METERS_PER_LAT % spacing);
  const occupancy = localIndex([...footprints, ...polygonAreas(waterAreas, project)], (area) => area.bounds, radius);
  const roadsNear = localIndex(roads, ({ start, axis, length }) => {
    const x = start[0] + axis[0] * length;
    const y = start[1] + axis[1] * length;
    return {
      west: Math.min(start[0], x) - 22, east: Math.max(start[0], x) + 22,
      south: Math.min(start[1], y) - 22, north: Math.max(start[1], y) + 22
    };
  }, radius);
  const candidates = new Map();
  const insert = (point, park) => {
    if (!nearby(point, radius) || occupancy(point).some((area) => contains(area, point))) return;
    candidates.set(point.map((v) => Math.round(v / 8)).join('/'), { point, park });
  };
  for (const { bounds, rings } of polygonAreas(areas, project)) {
    const startX = phaseX + Math.ceil((Math.max(-radius, bounds.west) - phaseX) / spacing) * spacing;
    const startY = phaseY + Math.ceil((Math.max(-radius, bounds.south) - phaseY) / spacing) * spacing;
    for (let x = startX; x <= Math.min(radius, bounds.east); x += spacing) {
      for (let y = startY; y <= Math.min(radius, bounds.north); y += spacing) {
        const point = [x, y];
        if (!nearby(point, radius) || !contains({ bounds, rings }, point)) continue;
        const street = nearestCurb(point, roadsNear(point));
        if (!street || street.gap > street.edge + 2) insert(point, true);
      }
    }
  }
  // Street planting fills the streetscape between mapped green spaces.
  for (const { start, length, axis, edge, streetClass } of roads) {
    if (streetClass === 'service' || length < 17) continue;
    const fixed = Math.round(origin[0] * METERS_PER_LNG + start[0]);
    const offset = localNoise(fixed, Math.round(origin[1] * METERS_PER_LAT + start[1]));
    for (let along = 9 + offset * 10; along < length - 8; along += 26) {
      const side = offset > .5 ? 1 : -1;
      const curb = edge + 2.35;
      const point = [start[0] + axis[0] * along + axis[1] * side * curb,
        start[1] + axis[1] * along - axis[0] * side * curb];
      if (!nearby(point, radius)) continue;
      const street = nearestCurb(point, roadsNear(point));
      if (street && street.gap < street.edge + 1.1) continue;
      insert(point, false);
    }
  }
  for (const point of mapped) insert(point, true);
  const prioritized = [...candidates.values()].sort((a, b) => Math.hypot(...a.point) - Math.hypot(...b.point));
  const trees = screenCoverage(prioritized, view, MAX_CANOPIES, ({ point }) => point, 25);
  for (const { point: [x, y], park } of trees) {
    const seed = localNoise(Math.round(origin[0] * METERS_PER_LNG + x), Math.round(origin[1] * METERS_PER_LAT + y));
    const size = (park ? 2.1 : 1.7) + seed * 1.65;
    const height = size * 2.65;
    const ring = (radius) => [closedRing(Array.from({ length: 10 }, (_, i) => {
      const angle = i * Math.PI / 5;
      return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
    }))];
    extrusion(ring(.19), 0, height * .53, '#7d6b4d', 'park-tree-trunk');
    extrusion(ring(size * .62), height * .36, height * .55, '#567944', 'park-tree-crown');
    extrusion(ring(size), height * .53, height * .76, seed < .5 ? '#72984b' : '#729447', 'park-tree-crown');
    extrusion(ring(size * .84), height * .75, height * .9, seed < .5 ? '#8caa53' : '#99b256', 'park-tree-top');
    extrusion(ring(size * .47), height * .89, height, '#a6bd61', 'park-tree-top');
  }
}

const projectFrom = (origin) => ([lng, lat]) => [
  (lng - origin[0]) * METERS_PER_LNG, (lat - origin[1]) * METERS_PER_LAT
];

export function buildTrackingStreetscape({ origin, buildings, pois, roads, greenAreas = [], waterAreas = [], landUse = [], routeStops = [], routePath, bridges, streetLevel = true, view, slopedSurface }) {
  const project = projectFrom(origin);
  const result = [];
  const extrusion = (rings, base, height, color, kind, nightColor) => {
    result.push({
      type: 'Feature',
      properties: { base, height, color, kind, ...(nightColor ? { nightColor } : {}) },
      geometry: {
        type: 'Polygon',
        coordinates: rings.map((ring) => ring.map(([x, y]) => [origin[0] + x / METERS_PER_LNG, origin[1] + y / METERS_PER_LAT]))
      }
    });
  };

  addFortWalls(project, extrusion);
  const spans = bridges ?? collectTrackingBridges(roads, project, RADIUS * 1.5);
  for (const bridge of spans) {
    addTrackingBridge(bridge, extrusion);
    if (slopedSurface) bridge.ramps?.forEach((ramp) => addRampMesh(ramp, slopedSurface));
  }
  addBridgeRoute(spans, routePath, project, RADIUS * (streetLevel ? 1.65 : 3), extrusion, slopedSurface);
  if (!streetLevel) return { type: 'FeatureCollection', features: result };

  const radius = view?.radius ?? RADIUS;
  const footprints = getBuildings(buildings, project, radius);
  const { venues, lamps, stops, trees } = getStreetPoints(pois, project, radius);
  const districts = landUseModels(landUse, project);
  const candidates = screenCoverage(footprints, view, MAX_BUILDINGS, (building) => building.center, 160);
  const detail = new Set(screenCoverage(candidates.filter((b) => b.distance < 325 || b.height >= 27),
    view, MAX_FACADES, (building) => building.center, 120));
  for (const building of candidates) {
    const type = buildingStyle(building, venues, districts);
    addBuilding(building, type, detail.has(building), origin, extrusion);
  }
  const roadside = roadsideDetails(roads, project, footprints, lamps, stops, radius);
  for (const lamp of roadside.lamps) {
    addLamp(lamp, extrusion);
    const [x, y] = lamp.point;
    result.push({
      type: 'Feature', properties: { kind: 'lamp-glow' },
      geometry: {
        type: 'Point',
        coordinates: [origin[0] + (x + lamp.direction[0] * 2) / METERS_PER_LNG,
          origin[1] + (y + lamp.direction[1] * 2) / METERS_PER_LAT]
      }
    });
  }
  addCityTrees({ areas: greenAreas, waterAreas, origin, project, footprints, roads: roadside.roads, mapped: trees, view, radius }, extrusion);

  const routeStands = [];
  const nearbyStops = routeStops.map((stop) => ({
    stop,
    point: project(stop.terminal?.coords || stop.coords)
  })).filter(({ point }) => nearby(point, RADIUS - 20))
    .sort((a, b) => Math.hypot(...a.point) - Math.hypot(...b.point));
  for (const { stop, point } of nearbyStops) {
    if (routeStands.length >= MAX_ROUTE_STANDS) break;
    const stand = nearestCurb(point, roadside.roads) || { start: point, axis: [1, 0], normal: [0, 1] };
    if (routeStands.some((other) => distance(other.start, stand.start) < 8)) continue;
    if (footprints.some((building) => contains(building, stand.start))) continue;
    routeStands.push(stand);
    addRouteStand(stand, Boolean(stop.terminal), extrusion);
  }
  roadside.shelters.filter((shelter) => !routeStands.some((other) => distance(other.start, shelter.start) < 11))
    .forEach((shelter) => addShelter(shelter, extrusion));
  return { type: 'FeatureCollection', features: result };
}

export function mountTrackingStreetscape(map, getStreetCenter, getTrackedRoute) {
  let timer;
  let previousOrigin;
  let previousStops;
  let previousPath;
  let tilesChanged = true;
  let previousStreetLevel;
  let previousAngle;
  let previousZoom;
  let bridges = [];
  const rampLayer = createTrackingRampLayer();
  map.addLayer(rampLayer, 'live-buses-3d-layer');

  const update = () => {
    const source = map.getSource(TRACKING_DETAIL_SOURCE);
    if (!source) return;
    const origin = getStreetCenter();
    const { stops: routeStops, coordinates: routePath } = getTrackedRoute() ?? {};
    const zoom = map.getZoom();
    const streetLevel = zoom >= TRACKING_DETAIL_ZOOM;
    const angle = [map.getBearing(), map.getPitch()];
    const turned = !previousAngle || Math.abs(((angle[0] - previousAngle[0] + 540) % 360) - 180) > 21 ||
      Math.abs(angle[1] - previousAngle[1]) > 5;
    if (!origin || zoom < TRACKING_BRIDGE_ZOOM) {
      if (previousOrigin) {
        source.setData(EMPTY);
        rampLayer.setMesh(null);
      }
      previousOrigin = undefined;
      bridges = [];
      return;
    }
    const step = previousOrigin && Math.hypot(
      (origin[0] - previousOrigin[0]) * METERS_PER_LNG,
      (origin[1] - previousOrigin[1]) * METERS_PER_LAT
    );
    if (!tilesChanged && previousOrigin && step < 45 && previousStops === routeStops &&
        previousPath === routePath && previousStreetLevel === streetLevel && !turned && Math.abs(zoom - previousZoom) < .22) return;

    const query = (sourceLayer) => map.querySourceFeatures('openfreemap', { sourceLayer });
    const roads = query('transportation');
    const canvas = map.getCanvas();
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const project = projectFrom(origin);
    const view = {
      width, height,
      radius: Math.min(2350, Math.max(740, ...[.16, .5, .84].map((x) =>
        Math.hypot(...project(map.unproject([width * x, height * .38]).toArray())) * 1.5))),
      screen: ([x, y]) => map.project([origin[0] + x / METERS_PER_LNG, origin[1] + y / METERS_PER_LAT])
    };
    bridges = collectTrackingBridges(roads, projectFrom(origin), RADIUS * (streetLevel ? 1.65 : 3));
    const mesh = createRampMeshBuilder(origin, (x, y) => [origin[0] + x / METERS_PER_LNG, origin[1] + y / METERS_PER_LAT]);
    source.setData(buildTrackingStreetscape({
      origin, routeStops, routePath, roads, streetLevel, bridges, view, slopedSurface: mesh.surface,
      buildings: streetLevel ? query('building') : [], pois: streetLevel ? query('poi') : [],
      landUse: streetLevel ? query('landuse') : [],
      waterAreas: streetLevel ? query('water') : [],
      greenAreas: streetLevel ? [...query('park'), ...query('landcover').filter(({ properties }) => properties?.class === 'wood')] : []
    }));
    rampLayer.setMesh(mesh.finish());
    tilesChanged = false;
    previousOrigin = origin;
    previousStops = routeStops;
    previousPath = routePath;
    previousStreetLevel = streetLevel;
    previousAngle = angle;
    previousZoom = zoom;
  };

  const schedule = () => {
    if (timer !== undefined) return;
    timer = setTimeout(() => {
      timer = undefined;
      update();
    }, 145);
  };
  const onTile = ({ sourceId, sourceDataType }) => {
    if (sourceId !== 'openfreemap' || sourceDataType !== 'content') return;
    tilesChanged = true;
    schedule();
  };
  map.on('sourcedata', onTile);
  map.on('moveend', schedule);
  schedule();
  return {
    schedule,
    deckHeight: (coords, bearing) => previousOrigin ?
      trackingDeckHeight(bridges, projectFrom(previousOrigin)(coords), bearing) : 0,
    dispose() {
      clearTimeout(timer);
      map.off('sourcedata', onTile);
      map.off('moveend', schedule);
      if (map.getLayer(rampLayer.id)) map.removeLayer(rampLayer.id);
    }
  };
}
