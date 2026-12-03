import { cityFacadePattern, cityRoofColor, cityWallColor, cityWaterPattern } from './trackingCityMaterials.js';
import { PACE_PUNE_MAP_STYLE } from './paceMapStyle.js';

export const TRACKING_DETAIL_SOURCE = 'tracking-street-details';
export const TRACKING_DETAIL_LAYER = 'tracking-street-architecture';
const TRACKING_LAMP_LAYER = 'tracking-street-lamp-glow';
export const TRACKING_DETAIL_ZOOM = 16.5;
export const TRACKING_BRIDGE_ZOOM = 15.25;

const ROAD_WIDTHS = {
  motorway: 33, trunk: 28, primary: 24, secondary: 20, tertiary: 16,
  busway: 14, minor: 12, service: 8, track: 5.5, path: 4.5
};

const ROAD_COLORS = {
  motorway: '#4d5053', trunk: '#53575a', primary: '#54575a', secondary: '#5d605f',
  tertiary: '#676762', busway: '#6c5954', minor: '#74726a', service: '#827e70',
  track: '#ae9777', path: '#c4ab87'
};

const CARRIAGEWAYS = {
  'pace-paths': ['path', 'track'],
  'pace-road-minor': ['minor', 'service', 'busway'],
  'pace-road-secondary': ['tertiary', 'secondary'],
  'pace-road-primary': ['primary', 'trunk', 'motorway']
};

const majorRoads = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'];
const surfaceFilter = [
  'all',
  ['==', ['geometry-type'], 'LineString'],
  ['!=', ['get', 'brunnel'], 'tunnel'],
  ['!=', ['get', 'indoor'], 1]
];

function roadProperty(values, fallback) {
  return ['match', ['get', 'class'], ...Object.entries(values).flat(), fallback];
}

function roadWidth(extra) {
  const width = ['+', roadProperty(ROAD_WIDTHS, 8), extra];
  return ['interpolate', ['exponential', 2], ['zoom'], 14, ['*', width, .075], 18, width, 21, ['*', width, 8]];
}

function roadLayer(layer, roadClasses, casing) {
  return {
    ...layer,
    filter: [...surfaceFilter, ['in', ['get', 'class'], ['literal', roadClasses]]],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': casing ? '#e5cdb1' : roadProperty(ROAD_COLORS, '#777267'),
      'line-width': roadWidth(casing ? 5 : 0)
    }
  };
}

function laneMarking(id, color, width, extraFilter, paint = {}) {
  return {
    id,
    type: 'line',
    source: 'openfreemap',
    'source-layer': 'transportation',
    minzoom: 16.4,
    filter: [...surfaceFilter, ['in', ['get', 'class'], ['literal', majorRoads]], ...extraFilter],
    layout: { 'line-cap': 'butt', 'line-join': 'round' },
    paint: {
      'line-color': color,
      'line-width': ['interpolate', ['exponential', 2], ['zoom'], 16, width * .45, 18, width, 21, width * 5.5],
      'line-opacity': .85,
      ...paint
    }
  };
}

const cityFills = {
  'pace-landuse-urban': '#e6d3b4',
  'pace-landuse-campus': '#d8cfac',
  'pace-landcover-green': '#98b669',
  'pace-parks': '#aac475'
};

const daylightWater = ['match', ['get', 'class'], ['lake', 'reservoir'], '#56aebc', '#68b4bd'];
const nightWater = ['match', ['get', 'class'], ['lake', 'reservoir'], '#397887', '#4b959e'];
const nightRoads = {
  motorway: '#3c4650', trunk: '#414953', primary: '#444d54', secondary: '#50585c',
  tertiary: '#585b5b', busway: '#675858', minor: '#5d605c', service: '#696960',
  track: '#8e7d65', path: '#aa947a'
};

export function applyTrackingNightLights(map, night) {
  if (!map.getLayer(TRACKING_LAMP_LAYER)) return;
  const visibility = night ? 'visible' : 'none';
  if (map.getLayoutProperty(TRACKING_LAMP_LAYER, 'visibility') === visibility) return;
  map.setLayoutProperty(TRACKING_LAMP_LAYER, 'visibility', visibility);
  map.setPaintProperty('osm-3d-buildings', 'fill-extrusion-pattern', cityFacadePattern(night));
  map.setPaintProperty(TRACKING_DETAIL_LAYER, 'fill-extrusion-color', night ?
    ['coalesce', ['get', 'nightColor'], ['get', 'color']] : ['get', 'color']);
  map.setPaintProperty('pace-water', 'fill-color', night ? nightWater : daylightWater);
  if (map.hasImage(cityWaterPattern(night))) map.setPaintProperty('pace-water', 'fill-pattern', cityWaterPattern(night));
  map.setPaintProperty('pace-background', 'background-color', night ? '#b9ad99' : '#f1dfc3');
  for (const [id, color] of Object.entries(cityFills)) {
    map.setPaintProperty(id, 'fill-color', night ? (id === 'pace-parks' ? '#829755' : id === 'pace-landcover-green' ? '#738954' : '#c1b5a0') : color);
  }
  const streets = roadProperty(night ? nightRoads : ROAD_COLORS, night ? '#606461' : '#777267');
  for (const id of Object.keys(CARRIAGEWAYS)) {
    map.setPaintProperty(id, 'line-color', streets);
    const casing = id === 'pace-paths' ? 'tracking-path-casing' : id + '-casing';
    if (map.getLayer(casing)) map.setPaintProperty(casing, 'line-color', night ? '#b0a18d' : '#e5cdb1');
  }
}

const roadMarkings = [
  laneMarking('tracking-road-center', '#e6d9aa', 1.15, [
    ['!', ['in', ['get', 'oneway'], ['literal', [true, 1, -1, 'yes']]]]
  ], { 'line-dasharray': [3, 5] }),
  ...[-1, 1].map((side) => laneMarking(`tracking-road-edge-${side < 0 ? 'left' : 'right'}`, '#e7e4d7', .8, [
    ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary']]]
  ], {
    'line-offset': ['interpolate', ['exponential', 2], ['zoom'],
      16, ['*', roadProperty(ROAD_WIDTHS, 12), side * .095],
      18, ['*', roadProperty(ROAD_WIDTHS, 12), side * .39],
      21, ['*', roadProperty(ROAD_WIDTHS, 12), side * 3.12]]
  }))
];

export function createTrackingMapStyle() {
  const layers = PACE_PUNE_MAP_STYLE.layers.flatMap((layer) => {
    const casing = layer.id.endsWith('-casing');
    const roadClasses = CARRIAGEWAYS[layer.id.replace(/-casing$/, '')];
    if (roadClasses) {
      const styledRoad = roadLayer(layer, roadClasses, casing);
      return layer.id === 'pace-paths'
        ? [roadLayer({ ...layer, id: 'tracking-path-casing' }, roadClasses, true), styledRoad]
        : [styledRoad];
    }
    if (cityFills[layer.id]) {
      return [{ ...layer, paint: { ...layer.paint, 'fill-color': cityFills[layer.id] } }];
    }
    if (layer.id === 'pace-waterway') {
      return [{ ...layer, paint: { ...layer.paint, 'line-color': '#68b4bd' } }];
    }
    if (layer.id === 'pace-water') {
      return [{ ...layer, paint: { ...layer.paint, 'fill-color': daylightWater } }, {
        id: 'tracking-water-shore', type: 'line', source: 'openfreemap', 'source-layer': 'water',
        minzoom: 14,
        paint: { 'line-color': '#6eacbf', 'line-width': ['interpolate', ['linear'], ['zoom'], 14, .5, 18, 2.2], 'line-opacity': .58 }
      }];
    }
    if (layer.id === 'pace-building-2d') {
      return [{ ...layer, paint: { ...layer.paint, 'fill-color': '#dce4ed' } }];
    }
    if (layer.id === 'pace-rail') return [...roadMarkings, layer];
    if (layer.id === 'pace-background') {
      return [{ ...layer, paint: { 'background-color': '#f1dfc3' } }];
    }
    if (layer.id === 'pace-road-labels') {
      return [{
        ...layer,
        layout: { ...layer.layout, 'text-size': ['interpolate', ['linear'], ['zoom'], 13, 9, 18, 10.5] },
        paint: { 'text-color': '#3e5467', 'text-halo-color': '#f1f5f8', 'text-halo-width': 1.1 }
      }];
    }
    if (layer.id === 'osm-3d-buildings') {
      const minimum = ['max', 0, ['number', ['get', 'render_min_height'], 0]];
      const rawHeight = ['number', ['get', 'render_height'], 0];
      const height = ['case', ['>', rawHeight, ['+', minimum, 1]], rawHeight, ['max', ['+', minimum, 2], 6.5]];
      const filter = ['!', ['in', ['get', 'hide_3d'], ['literal', [true, 1, 'true']]]];
      return [{
        id: 'tracking-building-shadows', type: 'fill', source: 'openfreemap', 'source-layer': 'building',
        minzoom: 14, filter,
        paint: {
          'fill-color': '#504e39',
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14, .16, 17, .27],
          'fill-translate': [3, 4], 'fill-translate-anchor': 'map'
        }
      }, {
        ...layer, filter,
        paint: {
          'fill-extrusion-color': cityWallColor,
          'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 14, height],
          'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], 13, 0, 14, minimum],
          'fill-extrusion-opacity': 1
        }
      }, {
        ...layer, id: 'tracking-city-roof', filter, minzoom: 14,
        paint: {
          'fill-extrusion-color': cityRoofColor,
          'fill-extrusion-height': ['+', height, .14],
          'fill-extrusion-base': height,
          'fill-extrusion-vertical-gradient': false
        }
      }];
    }
    if (layer.id === 'pace-water-labels') {
      return [{
        id: TRACKING_LAMP_LAYER,
        type: 'circle',
        source: TRACKING_DETAIL_SOURCE,
        minzoom: TRACKING_DETAIL_ZOOM,
        filter: ['==', ['get', 'kind'], 'lamp-glow'],
        layout: { visibility: 'none' },
        paint: {
          'circle-color': '#ffe5a8', 'circle-opacity': .65, 'circle-blur': .92,
          'circle-pitch-alignment': 'map', 'circle-pitch-scale': 'map',
          'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 17, 5, 19, 17, 21, 60]
        }
      }, {
        id: TRACKING_DETAIL_LAYER,
        type: 'fill-extrusion',
        source: TRACKING_DETAIL_SOURCE,
        minzoom: TRACKING_BRIDGE_ZOOM,
        filter: ['==', ['geometry-type'], 'Polygon'],
        paint: {
          'fill-extrusion-color': ['get', 'color'],
          'fill-extrusion-height': ['get', 'height'],
          'fill-extrusion-base': ['get', 'base'],
          'fill-extrusion-opacity': 1
        }
      }, layer];
    }
    return [layer];
  });
  return {
    ...PACE_PUNE_MAP_STYLE,
    name: 'Pace Pune · Street level',
    sources: {
      ...PACE_PUNE_MAP_STYLE.sources,
      [TRACKING_DETAIL_SOURCE]: { type: 'geojson', maxzoom: 19, tolerance: .15, data: { type: 'FeatureCollection', features: [] } }
    },
    layers
  };
}
