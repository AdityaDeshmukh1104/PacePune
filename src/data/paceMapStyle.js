/**
 * Custom OpenStreetMap Vector Map Style tailored to the Pace Pune design theme:
 * - Warm off-white alabaster canvas (#EFF2EB)
 * - Soft sage parks (#D6E5D7) and calm slate-aqua Mula-Mutha River (#BDD8D6)
 * - Clean white & sage-cased roads (no harsh orange/yellow clutter)
 * - 3D extruded OSM buildings in architectural eucalyptus/sage tones
 * - Noto Sans typography in Pace Forest Green (#153E35)
 */
export const PACE_PUNE_MAP_STYLE = {
  version: 8,
  name: 'Pace Pune Studio',
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    openfreemap: {
      type: 'vector',
      url: 'https://tiles.openfreemap.org/planet'
    }
  },
  layers: [
    // 1. Base Canvas
    {
      id: 'pace-background',
      type: 'background',
      paint: {
        'background-color': '#EFF2EB'
      }
    },

    // 2. Landuse & Soft Botanical Parks
    {
      id: 'pace-landuse-urban',
      type: 'fill',
      source: 'openfreemap',
      'source-layer': 'landuse',
      filter: ['in', ['get', 'class'], ['literal', ['residential', 'commercial', 'industrial', 'suburb']]],
      paint: {
        'fill-color': '#E8ECE4',
        'fill-opacity': 0.7
      }
    },
    {
      id: 'pace-landuse-campus',
      type: 'fill',
      source: 'openfreemap',
      'source-layer': 'landuse',
      filter: ['in', ['get', 'class'], ['literal', ['hospital', 'school', 'university', 'college', 'stadium']]],
      paint: {
        'fill-color': '#E2EAE2',
        'fill-opacity': 0.8
      }
    },
    {
      id: 'pace-landcover-green',
      type: 'fill',
      source: 'openfreemap',
      'source-layer': 'landcover',
      filter: ['in', ['get', 'class'], ['literal', ['grass', 'wood', 'wetland']]],
      paint: {
        'fill-color': '#D7E6D8',
        'fill-opacity': 0.85
      }
    },
    {
      id: 'pace-parks',
      type: 'fill',
      source: 'openfreemap',
      'source-layer': 'park',
      paint: {
        'fill-color': '#CFE1D1',
        'fill-opacity': 0.85
      }
    },

    // 3. Mula-Mutha River & Water Bodies
    {
      id: 'pace-waterway',
      type: 'line',
      source: 'openfreemap',
      'source-layer': 'waterway',
      paint: {
        'line-color': '#BDD8D6',
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.2, 15, 5]
      }
    },
    {
      id: 'pace-water',
      type: 'fill',
      source: 'openfreemap',
      'source-layer': 'water',
      paint: {
        'fill-color': '#BDD8D6'
      }
    },

    // 4. Aeroway (Pune Airport)
    {
      id: 'pace-aeroway',
      type: 'line',
      source: 'openfreemap',
      'source-layer': 'aeroway',
      paint: {
        'line-color': '#D3DBD2',
        'line-width': ['interpolate', ['linear'], ['zoom'], 11, 2, 15, 12]
      }
    },

    // 5. Road Hierarchy (Casing + Clean White/Cream Surfaces)
    {
      id: 'pace-paths',
      type: 'line',
      source: 'openfreemap',
      'source-layer': 'transportation',
      minzoom: 14,
      filter: ['in', ['get', 'class'], ['literal', ['path', 'track']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#D5DDD3',
        'line-width': ['interpolate', ['linear'], ['zoom'], 14, 0.8, 17, 2],
        'line-dasharray': [2, 2]
      }
    },
    {
      id: 'pace-road-minor-casing',
      type: 'line',
      source: 'openfreemap',
      'source-layer': 'transportation',
      minzoom: 12,
      filter: ['in', ['get', 'class'], ['literal', ['minor', 'service']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#D6DDD4',
        'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 12, 1.2, 15, 5, 18, 14]
      }
    },
    {
      id: 'pace-road-minor',
      type: 'line',
      source: 'openfreemap',
      'source-layer': 'transportation',
      minzoom: 12,
      filter: ['in', ['get', 'class'], ['literal', ['minor', 'service']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#FFFFFF',
        'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 12, 0.6, 15, 3.4, 18, 11]
      }
    },
    {
      id: 'pace-road-secondary-casing',
      type: 'line',
      source: 'openfreemap',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['tertiary', 'secondary']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#C5D0C5',
        'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 10, 1.4, 14, 6.5, 17, 16]
      }
    },
    {
      id: 'pace-road-secondary',
      type: 'line',
      source: 'openfreemap',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['tertiary', 'secondary']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#FFFFFF',
        'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 10, 0.8, 14, 4.6, 17, 13]
      }
    },
    {
      id: 'pace-road-primary-casing',
      type: 'line',
      source: 'openfreemap',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['primary', 'trunk', 'motorway']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#AEBEB2',
        'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 9, 1.8, 13, 6.5, 16, 17]
      }
    },
    {
      id: 'pace-road-primary',
      type: 'line',
      source: 'openfreemap',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['primary', 'trunk', 'motorway']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#FAFBF8',
        'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 9, 1.1, 13, 4.6, 16, 14]
      }
    },
    {
      id: 'pace-rail',
      type: 'line',
      source: 'openfreemap',
      'source-layer': 'transportation',
      filter: ['==', ['get', 'class'], 'rail'],
      paint: {
        'line-color': '#B2BFB7',
        'line-width': ['interpolate', ['linear'], ['zoom'], 11, 1, 15, 2.2],
        'line-dasharray': [4, 3]
      }
    },

    // 6. 2D Building Footprints (subtle at low zoom before 3D extrusions rise)
    {
      id: 'pace-building-2d',
      type: 'fill',
      source: 'openfreemap',
      'source-layer': 'building',
      minzoom: 12,
      maxzoom: 14,
      paint: {
        'fill-color': '#DCE3DA',
        'fill-opacity': 0.65
      }
    },

    // 7. 3D Extruded OSM Buildings (architectural Pace Pune sage palette)
    {
      id: 'osm-3d-buildings',
      source: 'openfreemap',
      'source-layer': 'building',
      type: 'fill-extrusion',
      minzoom: 13,
      filter: ['!=', ['get', 'hide_3d'], true],
      paint: {
        'fill-extrusion-color': [
          'interpolate',
          ['linear'],
          ['coalesce', ['get', 'render_height'], 12],
          0, '#E3E9E1',
          15, '#CDDCD1',
          35, '#AEC7B9',
          70, '#7EA694',
          120, '#4E7B69'
        ],
        'fill-extrusion-height': [
          'interpolate',
          ['linear'],
          ['zoom'],
          13, 0,
          14, ['*', ['coalesce', ['get', 'render_height'], 12], 1.25]
        ],
        'fill-extrusion-base': [
          'interpolate',
          ['linear'],
          ['zoom'],
          13, 0,
          14, ['coalesce', ['get', 'render_min_height'], 0]
        ],
        'fill-extrusion-opacity': 0.92
      }
    },

    // 8. Clean Pace Pune Typography (Noto Sans)
    {
      id: 'pace-water-labels',
      type: 'symbol',
      source: 'openfreemap',
      'source-layer': 'water_name',
      layout: {
        'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
        'text-font': ['Noto Sans Italic'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 11, 10, 15, 12.5],
        'symbol-placement': 'line',
        'text-letter-spacing': 0.12
      },
      paint: {
        'text-color': '#3C7271',
        'text-halo-color': '#EFF2EB',
        'text-halo-width': 1.5
      }
    },
    {
      id: 'pace-road-labels',
      type: 'symbol',
      source: 'openfreemap',
      'source-layer': 'transportation_name',
      minzoom: 13,
      layout: {
        'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 13, 9.5, 16, 11.5],
        'symbol-placement': 'line',
        'text-max-angle': 30
      },
      paint: {
        'text-color': '#4F615A',
        'text-halo-color': '#FFFFFF',
        'text-halo-width': 1.8
      }
    },
    {
      id: 'pace-place-labels',
      type: 'symbol',
      source: 'openfreemap',
      'source-layer': 'place',
      filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'suburb', 'neighbourhood', 'quarter']]],
      layout: {
        'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
        'text-font': ['Noto Sans Bold'],
        'text-size': [
          'interpolate',
          ['linear'],
          ['zoom'],
          10, ['match', ['get', 'class'], 'city', 15, 10.5],
          14, ['match', ['get', 'class'], 'city', 17, 'suburb', 13, 11.5],
          16, 13
        ],
        'text-letter-spacing': 0.02,
        'text-max-width': 8
      },
      paint: {
        'text-color': '#153E35',
        'text-halo-color': 'rgba(244, 245, 240, 0.92)',
        'text-halo-width': 2
      }
    }
  ]
};
