import { getMoonIllumination, getMoonPosition, getPosition } from 'suncalc';

const rad = Math.PI / 180;
const J2000 = Date.UTC(2000, 0, 1, 12);

// Right ascension in degrees, declination in degrees, and visual magnitude.
const brightStars = [
  [101.287, -16.716, -1.46], [95.988, -52.696, -.74], [213.915, 19.182, -.05],
  [279.235, 38.784, .03], [79.172, 45.998, .08], [78.634, -8.202, .13],
  [114.825, 5.225, .34], [88.793, 7.407, .42], [24.429, -57.237, .46],
  [210.956, -60.373, .61], [297.696, 8.868, .77], [68.98, 16.509, .85],
  [247.352, -26.432, .96], [201.298, -11.161, .98], [116.329, 28.026, 1.14],
  [344.413, -29.622, 1.16], [310.358, 45.28, 1.25], [191.93, -59.689, 1.25],
  [152.093, 11.967, 1.35], [104.656, -28.972, 1.5], [113.65, 31.888, 1.58],
  [187.792, -57.113, 1.63], [81.283, 6.35, 1.64], [165.932, 61.751, 1.79],
  [51.081, 49.861, 1.79], [138.3, -69.717, 1.68], [51.792, 9.732, 3.6],
  [194.007, 55.96, 1.77], [206.885, 49.313, 1.86], [31.793, 23.462, 2.0],
  [2.097, 29.09, 2.06], [10.897, -17.987, 2.04], [5.017, -64.875, 4.24],
  [83.002, -.299, 2.23], [84.053, -1.202, 1.69], [85.19, -1.943, 1.74],
  [37.955, 89.264, 1.98], [305.557, 40.257, 2.2], [198.956, -23.171, 2.95]
];

export function trackingCelestial(time, lng, lat) {
  const date = new Date(time);
  const sun = getPosition(date, lat, lng);
  const moon = getMoonPosition(date, lat, lng);
  const { fraction, phase, angle } = getMoonIllumination(date);
  const latitude = lat * rad;
  const sidereal = (280.46061837 + 360.98564736629 * ((time - J2000) / 86400000) + lng) % 360;
  const stars = sun.altitude > -7 ? [] : brightStars.map(([ascension, declination, magnitude]) => {
    const hour = (sidereal - ascension) * rad;
    const dec = declination * rad;
    const east = -Math.cos(dec) * Math.sin(hour);
    const north = Math.sin(dec) * Math.cos(latitude) - Math.cos(dec) * Math.cos(hour) * Math.sin(latitude);
    const up = Math.sin(dec) * Math.sin(latitude) + Math.cos(dec) * Math.cos(hour) * Math.cos(latitude);
    return { azimuth: (Math.atan2(east, north) / rad + 360) % 360, altitude: Math.asin(Math.max(-1, Math.min(1, up))) / rad, magnitude };
  }).filter((star) => star.altitude > 0);
  return { sun, moon: { ...moon, fraction, phase, limb: angle - moon.parallacticAngle }, stars };
}

export function skyScreenPoint(body, bearing, pitch, width, height, focal) {
  if (body.altitude < 0) return null;
  const azimuth = (body.azimuth - bearing) * rad;
  const altitude = body.altitude * rad;
  const sinPitch = Math.sin(pitch * rad);
  const cosPitch = Math.cos(pitch * rad);
  const forward = Math.cos(altitude) * Math.cos(azimuth);
  const up = Math.sin(altitude);
  const depth = forward * sinPitch - up * cosPitch;
  if (depth <= 0) return null;
  const x = width / 2 + focal * Math.cos(altitude) * Math.sin(azimuth) / depth;
  const y = height / 2 - .85 * focal * (forward * cosPitch + up * sinPitch) / depth;
  return x >= -20 && x <= width + 20 && y >= -20 && y <= height ? [x, y] : null;
}

export function drawTrackingSky(canvas, map, sky, weather) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const pixelsWide = Math.round(width * ratio);
  const pixelsHigh = Math.round(height * ratio);
  if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
    canvas.width = pixelsWide;
    canvas.height = pixelsHigh;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  if (!sky || map.getPitch() < 60) return;

  // MapLibre 4 draws the sky gradient against its camera focal length and horizon.
  const focal = map.transform.cameraToCenterDistance;
  const bearing = map.getBearing();
  const pitch = map.getPitch();
  const horizon = height / 2 - .85 * focal / Math.tan(pitch * rad);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, Math.max(0, horizon));
  ctx.clip();
  const veil = weather?.rain || weather?.condition === 'Fog' ? .12 :
    1 - Math.min(.83, (weather?.cloudCover ?? 0) / 100);
  const place = (body) => skyScreenPoint(body, bearing, pitch, width, height, focal);

  ctx.fillStyle = '#e6f2ff';
  for (const star of sky.stars) {
    const xy = place(star);
    if (!xy) continue;
    ctx.globalAlpha = veil * Math.min(.85, .64 - .09 * star.magnitude);
    ctx.beginPath();
    ctx.arc(xy[0], xy[1], Math.max(.62, 1.22 - star.magnitude * .14), 0, 2 * Math.PI);
    ctx.fill();
  }

  const sun = place(sky.sun);
  if (sun) {
    ctx.globalAlpha = veil;
    const glow = ctx.createRadialGradient(...sun, 2, ...sun, 24);
    glow.addColorStop(0, '#fff3c8ca');
    glow.addColorStop(1, '#fff3c800');
    ctx.fillStyle = glow;
    ctx.fillRect(sun[0] - 24, sun[1] - 24, 48, 48);
    ctx.fillStyle = '#fff8dc';
    ctx.beginPath();
    ctx.arc(...sun, 5.7, 0, 2 * Math.PI);
    ctx.fill();
  }
  const moon = place(sky.moon);
  if (moon && sky.moon.fraction > .01) {
    const radius = 7.5;
    const terminator = radius * (1 - 2 * sky.moon.fraction);
    ctx.translate(...moon);
    ctx.rotate((-sky.moon.limb - 90) * rad);
    ctx.globalAlpha = veil * (sky.sun.altitude > 0 ? .53 : .94);
    ctx.fillStyle = '#fff5dd';
    ctx.beginPath();
    ctx.moveTo(0, -radius);
    ctx.arc(0, 0, radius, -Math.PI / 2, Math.PI / 2);
    ctx.bezierCurveTo(terminator * 4 / 3, radius, terminator * 4 / 3, -radius, 0, -radius);
    ctx.fill();
  }
  ctx.restore();
}
