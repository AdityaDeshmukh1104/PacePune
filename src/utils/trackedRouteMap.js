export const TRACKED_ROUTE_SOURCE = 'tracked-route';
const STOP_LAYER = 'tracked-route-stops';
const LABEL_LAYER = 'tracked-route-stop-labels';
const SPECIAL = ['any', ['get', 'next'], ['get', 'selected']];
const SOLID = ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'published'], true]];
const APPROXIMATE = ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'published'], false]];
const POINT = ['==', ['geometry-type'], 'Point'];

export function trackingRouteFeatures(route) {
  if (!route?.stops.length) return { type: 'FeatureCollection', features: [] };
  const coordinates = route.coordinates || route.stops.map((stop) => stop.coords);
  const features = route.stops.map((stop) => {
    const selected = stop.sequence === route.selected;
    const next = stop.sequence === route.next;
    return {
      type: 'Feature',
      properties: {
        sequence: stop.sequence,
        name: stop.name,
        next,
        selected,
        terminal: Boolean(stop.terminal),
        priority: selected ? 0 : next ? 1 : stop.terminal ? 2 : 3
      },
      geometry: { type: 'Point', coordinates: stop.coords }
    };
  });
  if (coordinates.length >= 2) features.unshift({
    type: 'Feature',
    properties: { published: Boolean(route.coordinates) },
    geometry: { type: 'LineString', coordinates }
  });
  return { type: 'FeatureCollection', features };
}

export function mountTrackedRoute(map, onStop) {
  map.addSource(TRACKED_ROUTE_SOURCE, { type: 'geojson', data: trackingRouteFeatures(null) });
  const path = {
    type: 'line',
    source: TRACKED_ROUTE_SOURCE,
    layout: { 'line-join': 'round', 'line-cap': 'round' }
  };
  map.addLayer({
    ...path, id: 'tracked-route-casing', filter: SOLID,
    paint: { 'line-color': '#173b34', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 5, 19, 10], 'line-opacity': .85 }
  }, 'osm-3d-buildings');
  map.addLayer({
    ...path, id: 'tracked-route-path', filter: SOLID,
    paint: { 'line-color': '#70e9c5', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 3, 19, 6] }
  }, 'osm-3d-buildings');
  map.addLayer({
    ...path, id: 'tracked-route-approximate', filter: APPROXIMATE,
    paint: { 'line-color': '#85c6b6', 'line-width': 3, 'line-opacity': .85, 'line-dasharray': [2, 2] }
  }, 'osm-3d-buildings');

  map.addLayer({
    id: STOP_LAYER, type: 'circle', source: TRACKED_ROUTE_SOURCE, filter: POINT,
    paint: {
      'circle-color': ['case', SPECIAL, '#f0f89c', ['get', 'terminal'], '#8feccf', '#f5fcf4'],
      'circle-radius': ['interpolate', ['linear'], ['zoom'],
        11, ['case', SPECIAL, 4, 2.5], 18, ['case', SPECIAL, 9, ['get', 'terminal'], 7.5, 5.75]],
      'circle-stroke-color': '#184e41',
      'circle-stroke-width': ['case', SPECIAL, 3, 2],
      'circle-pitch-alignment': 'viewport'
    }
  });
  map.addLayer({
    id: LABEL_LAYER, type: 'symbol', source: TRACKED_ROUTE_SOURCE, filter: POINT, minzoom: 15.5,
    layout: {
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Bold'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 16, 10.5, 19, 12.5],
      'text-anchor': 'bottom',
      'text-offset': [0, -1.15],
      'text-max-width': 13,
      'symbol-sort-key': ['get', 'priority']
    },
    paint: { 'text-color': '#18392e', 'text-halo-color': '#fbfff5', 'text-halo-width': 1.75 }
  });

  map.on('click', STOP_LAYER, (event) => {
    const sequence = event.features?.[0]?.properties?.sequence;
    if (Number.isInteger(sequence)) onStop(sequence);
  });
  map.on('mouseenter', STOP_LAYER, () => { map.getCanvas().style.cursor = 'pointer'; });
  map.on('mouseleave', STOP_LAYER, () => { map.getCanvas().style.cursor = ''; });
}
