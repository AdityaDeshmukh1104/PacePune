// Buildings in the vector tiles usually carry heights and IDs, with use tags where available.
const materials = {
  home: [
    ['#f2cfad', '#ac5943', '#63767a'],
    ['#eee0b9', '#be9a59', '#617b6a'],
    ['#ddd9cf', '#657783', '#6b7384'],
    ['#c0d0b8', '#71896d', '#4c716a'],
    ['#cadce0', '#547e88', '#4c7684'],
    ['#e8c6c6', '#9c7182', '#707890'],
    ['#e4d2b4', '#baae9b', '#686f79']
  ],
  apartment: [
    ['#e0bd98', '#a47d61', '#687d79'],
    ['#d8d4b7', '#8e9987', '#547781'],
    ['#dac0b7', '#a17d82', '#727488'],
    ['#c8dce1', '#6e8fa1', '#426d83'],
    ['#e6d8b2', '#ad8b55', '#687e74']
  ],
  office: [
    ['#82b2bf', '#8da9a8', '#357185'],
    ['#a5c3ce', '#729bae', '#3e6c83'],
    ['#a6bdb3', '#739e95', '#3e766b']
  ],
  civic: [
    ['#f2dfb7', '#a78255', '#5c7f7a'],
    ['#dbe2cd', '#9fae9c', '#5b7f88'],
    ['#dfc5ae', '#b18871', '#647e91']
  ],
  industrial: [
    ['#b7c6b9', '#6c8a7b', '#5f7281'],
    ['#b3c5c9', '#7195a2', '#536a78'],
    ['#dac0a2', '#a1846d', '#686f79']
  ],
  heritage: [
    ['#b78e62', '#885844', '#66584b'],
    ['#c49e74', '#965d4d', '#725b4d'],
    ['#ba9569', '#a4784d', '#655850']
  ]
};

const identity = ['abs', ['floor', ['/', ['to-number', ['id'], 0], 2]]];
const use = ['coalesce', ['get', 'building'], ['get', 'amenity'], ['get', 'historic'], ''];
const type = ['match', use,
  ['house', 'detached', 'terrace', 'bungalow'], 'home',
  ['apartments', 'residential', 'dormitory'], 'apartment',
  ['office', 'commercial'], 'office',
  ['industrial', 'warehouse', 'factory'], 'industrial',
  ['hospital', 'school', 'university', 'public', 'retail'], 'civic',
  ['castle', 'fort', 'heritage', 'palace'], 'heritage',
  ['case',
    ['>=', ['to-number', ['get', 'render_height'], 0], 34], 'office',
    ['>=', ['to-number', ['get', 'render_height'], 0], 14], 'apartment',
    ['==', ['%', ['to-number', ['id'], 0], 11], 2], 'civic',
    'home'
  ]
];

const swatch = (column, fallback) => ['match', type, ...Object.entries(materials).flatMap(([kind, variants]) =>
  [kind, ['match', ['%', identity, variants.length], ...variants.flatMap((colors, i) => [i, colors[column]]), fallback]]), fallback];

export const cityRoofColor = swatch(1, '#b59374');
export const cityWallColor = swatch(0, '#d6b295');

export function cityFacadePattern(night) {
  const variant = ['match', type, ...Object.entries(materials).flatMap(([kind, variants]) =>
    [kind, ['%', identity, variants.length]]), 0];
  return ['image', ['concat', 'pune-facade-', type, '-', ['to-string', variant], night ? '-night' : '-day']];
}

export function buildingPalette(kind, identity) {
  const variants = materials[kind] ?? materials.home;
  const [wall, roof, glass] = variants[Math.abs(Math.floor(identity)) % variants.length];
  return { wall, roof, glass };
}

export const cityWaterPattern = (night) => night ? 'pune-water-night' : 'pune-water-day';

function paintFacade(ctx, kind, [wall, roof, glass], index, night) {
  const paint = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const office = kind === 'office';
  const warehouse = kind === 'industrial';
  const rows = warehouse ? 2 : 4;
  const columns = office ? 4 : kind === 'heritage' ? 3 : 2;
  const floor = 64 / rows;
  const bay = 64 / columns;
  paint(0, 0, 64, 64, wall);
  for (let row = 0; row < rows; row++) {
    const y = row * floor;
    paint(0, y, 64, office ? 1 : 2, roof);
    if (!office) paint(0, y + 2, 64, 1, '#ffffff50');
    for (let col = 0; col < columns; col++) {
      const x = col * bay;
      const side = office ? 2 : Math.floor(bay * .21);
      const gap = office ? 3 : Math.floor(floor * .26);
      const width = Math.ceil(bay - 2 * side);
      const height = Math.ceil(floor - 2 * gap);
      const lit = night && (row * 7 + col * 11 + index * 13) % 9 < (office ? 2 : 4);
      paint(x + side - 1, y + gap - 1, width + 2, height + 2, '#35464a72');
      paint(x + side, y + gap, width, height, lit ? '#ffdc93' : glass);
      paint(x + side, y + gap + height - 2, width, 2, '#ffffff60');
      if (kind !== 'office') paint(x + Math.floor(bay / 2), y + gap, 1, height, '#eadfce99');
      if (kind === 'apartment') paint(x + side - 2, y + gap + height, width + 4, 3, '#fbe4b7cc');
    }
  }
}

export function installCityMaterials(map) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  for (const [kind, variants] of Object.entries(materials)) {
    for (const [index, colors] of variants.entries()) {
      for (const night of [false, true]) {
        const name = `pune-facade-${kind}-${index}-${night ? 'night' : 'day'}`;
        paintFacade(ctx, kind, colors, index, night);
        map.addImage(name, ctx.getImageData(0, 0, 64, 64));
      }
    }
  }
  for (const night of [false, true]) {
    ctx.fillStyle = night ? '#468a94' : '#65b4bb';
    ctx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 48; i++) {
      const x = (i * 37 + 13) % 64;
      const y = (i * 17 + 5) % 64;
      const length = i % 7 + 1;
      ctx.fillStyle = i % 3 ? '#a5d8ce45' : '#1b6c7c2c';
      ctx.fillRect(x, y, length, 1);
      if (x + length > 64) ctx.fillRect(0, y, x + length - 64, 1);
    }
    map.addImage(cityWaterPattern(night), ctx.getImageData(0, 0, 64, 64));
  }
  map.setPaintProperty('osm-3d-buildings', 'fill-extrusion-pattern', cityFacadePattern(false));
  map.setPaintProperty('pace-water', 'fill-pattern', cityWaterPattern(false));
}
