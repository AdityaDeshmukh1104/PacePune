const widths = {
  motorway: 23, trunk: 20, primary: 15, secondary: 12, tertiary: 10,
  minor: 8, service: 6, busway: 8, path: 3.5, track: 4, rail: 9,
  transit: 8
};

const span = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const close = (ring) => [...ring, ring[0]];

function nearSegment(point, segment) {
  const { from, to, length } = segment;
  const axis = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const fraction = Math.max(0, Math.min(1, ((point[0] - from[0]) * axis[0] + (point[1] - from[1]) * axis[1]) / length));
  return span(point, mix(from, to, fraction));
}

function offsetLine(points, distance) {
  const normals = points.slice(1).map((to, i) => {
    const from = points[i];
    const length = span(from, to);
    return [(from[1] - to[1]) / length, (to[0] - from[0]) / length];
  });
  return points.map(([x, y], i) => {
    const first = normals[Math.max(0, i - 1)];
    const last = normals[Math.min(i, normals.length - 1)];
    const divisor = Math.max(.8, 1 + first[0] * last[0] + first[1] * last[1]);
    return [x + distance * (first[0] + last[0]) / divisor, y + distance * (first[1] + last[1]) / divisor];
  });
}

const ribbon = (points, left, right) => close([...offsetLine(points, left), ...offsetLine(points, right).reverse()]);

const segmentsOf = (points) => points.slice(1).map((to, i) => ({
  from: points[i], to, length: span(points[i], to)
}));

function sliceLine(points, distance) {
  const part = [points[0]];
  for (const { from, to, length } of segmentsOf(points)) {
    if (distance <= length) {
      if (distance > .01) part.push(mix(from, to, distance / length));
      return part;
    }
    part.push(to);
    distance -= length;
  }
  return part;
}

function direction(from, to) {
  const length = span(from, to);
  return [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
}

function continuation(point, heading, lines, rail, preferredClass, excluded, gapLimit) {
  let best = null;
  for (const line of lines) {
    if (line.rail !== rail || excluded.has(line)) continue;
    const ends = [line.points[0], line.points.at(-1)];
    for (let end = 0; end < ends.length; end++) {
      const gap = span(point, ends[end]);
      if (gap > gapLimit) continue;
      const next = end ? line.points.at(-2) : line.points[1];
      const [dx, dy] = direction(ends[end], next);
      const alignment = dx * heading[0] + dy * heading[1];
      if (alignment < .3) continue;
      const score = gap + (1 - alignment) * 9 + (line.roadClass === preferredClass ? 0 : 2.5) - (line.ramp ? 2 : 0);
      if (!best || score < best.score) best = { line, end, gap, score };
    }
  }
  return best;
}

function approachLine(point, heading, ground, bridge) {
  const points = [point];
  const used = new Set();
  let length = 0;
  const target = Math.min(150, Math.max(40, bridge.height * 11));
  while (length < target && used.size < 5) {
    const end = points.at(-1);
    const match = continuation(end, heading, ground, bridge.rail, bridge.roadClass, used, 3.8);
    if (!match) break;
    used.add(match.line);
    const next = match.end ? [...match.line.points].reverse() : match.line.points;
    for (const point of next) {
      const step = span(points.at(-1), point);
      if (step < .45) continue;
      heading = direction(points.at(-1), point);
      points.push(point);
      length += step;
    }
  }
  return length >= Math.min(20, target * .45) ? sliceLine(points, target) : null;
}

function profiledRamp(points, height, width, rail) {
  const parts = segmentsOf(points);
  const total = parts.reduce((sum, segment) => sum + segment.length, 0);
  if (total < 1) return null;
  const zAt = (s) => {
    const t = s / total;
    // The grade eases into the deck and the road surface at the two ends.
    return .055 + (height - .055) * (1 - t * t * (3 - 2 * t));
  };
  const nodes = [{ point: points[0], z: height }];
  let distance = 0;
  for (const { from, to, length } of parts) {
    const count = Math.max(1, Math.ceil(length / 4));
    for (let i = 1; i <= count; i++) {
      nodes.push({ point: mix(from, to, i / count), z: zAt(distance + length * i / count) });
    }
    distance += length;
  }
  return { nodes, width, rail };
}

function profileBridge(bridge, bridges, ground) {
  const original = bridge.points;
  const ramps = [];
  const fullLength = segmentsOf(original).reduce((sum, segment) => sum + segment.length, 0);
  let deck = original;
  for (const atEnd of [false, true]) {
    const outward = atEnd ? original : [...original].reverse();
    const end = outward.at(-1);
    const heading = direction(outward.at(-2), end);
    const peers = bridges.filter((candidate) => Math.abs(candidate.height - bridge.height) < .3);
    if (continuation(end, heading, peers, bridge.rail, bridge.roadClass, new Set([bridge]), 2.4)) continue;
    let approach = approachLine(end, heading, ground, bridge);
    if (!approach && !bridge.rail && fullLength >= 7) {
      // The tile may omit a connector. Taper the last part of the mapped road itself.
      const back = atEnd ? [...deck].reverse() : deck;
      const cut = Math.min(42, bridge.height * 7, fullLength * .33);
      const lower = sliceLine(back, cut);
      const remaining = segmentsOf(back).reduce((sum, segment) => sum + segment.length, 0) - cut;
      const keep = sliceLine([...back].reverse(), remaining).reverse();
      keep[0] = lower.at(-1);
      deck = atEnd ? keep.reverse() : keep;
      approach = lower.reverse();
    }
    const ramp = approach && profiledRamp(approach, bridge.height, bridge.width, bridge.rail);
    if (ramp) ramps.push(ramp);
  }
  const flat = segmentsOf(deck).map((segment) => ({ ...segment, startHeight: bridge.height, endHeight: bridge.height }));
  const graded = ramps.flatMap(({ nodes }) => segmentsOf(nodes.map(({ point }) => point)).map((segment, i) => ({
    ...segment, startHeight: nodes[i].z, endHeight: nodes[i + 1].z
  })));
  return { ...bridge, points: deck, segments: flat, ramps, elevationSegments: [...flat, ...graded] };
}

export function collectTrackingBridges(roads, project, radius) {
  const bridges = [];
  const ground = [];
  const seen = new Set();
  for (const { geometry, properties = {} } of roads) {
    const width = widths[properties.class];
    const layer = Number(properties.layer) || 0;
    if (!width || properties.indoor || layer < 0 || properties.brunnel === 'tunnel') continue;
    const elevated = properties.brunnel === 'bridge' || layer > 0;
    const lines = geometry?.type === 'LineString' ? [geometry.coordinates] :
      geometry?.type === 'MultiLineString' ? geometry.coordinates : [];
    for (const coordinates of lines) {
      const points = [];
      for (const coordinate of coordinates) {
        const point = project(coordinate);
        if (!points.length || span(point, points.at(-1)) > .4) points.push(point);
      }
      if (points.length < 2) continue;
      const key = [elevated, properties.class, layer, ...points.map((point) => point.map(Math.round).join(',')).sort()].join('/');
      if (seen.has(key)) continue;
      const segments = segmentsOf(points);
      const distance = segments.reduce((closest, segment) => Math.min(closest, nearSegment([0, 0], segment)), Infinity);
      if (distance > radius + (elevated ? 0 : 155)) continue;
      seen.add(key);
      (elevated ? bridges : ground).push({
        points, segments, distance, roadClass: properties.class, ramp: Boolean(properties.ramp),
        width: Number(properties.oneway) && width > 8 ? width * .68 : width,
        height: 5.8 + Math.max(0, Math.min(4, layer - 1)) * 4,
        rail: ['rail', 'transit'].includes(properties.class)
      });
    }
  }
  return bridges.sort((a, b) => a.distance - b.distance).slice(0, 90)
    .map((bridge) => profileBridge(bridge, bridges, ground));
}

export function addTrackingBridge(bridge, extrusion) {
  const { points, segments, height, width, rail } = bridge;
  extrusion([ribbon(points, -width / 2, width / 2)], height - 1.14, height, '#b9c8d3', 'bridge-deck');
  extrusion([ribbon(points, -width / 2 + .55, width / 2 - .55)], height - .14, height + .025,
    rail ? '#83949d' : '#687078', 'bridge-surface');
  for (const side of [-1, 1]) {
    const edge = side * (width / 2 - .20);
    extrusion([ribbon(points, edge - .18, edge + .18)], height, height + .95, '#f4f7fa', 'bridge-parapet');
    extrusion([ribbon(points, edge - .22, edge + .22)], height + .9, height + 1.02, '#dce4ed', 'bridge-railing');
    if (rail) {
      extrusion([ribbon(points, side * .73 - .07, side * .73 + .07)], height, height + .11, '#64798a', 'bridge-rail');
    }
  }
  if (!rail && width >= 7) {
    extrusion([ribbon(points, -.065, .065)], height, height + .065, '#f6f4e5', 'bridge-lanes');
  }
  let carry = 14;
  for (const { from, to, length } of segments) {
    while (carry < length) {
      const radius = width >= 14 ? 1.35 : .86;
      const [x, y] = mix(from, to, carry / length);
      const pillar = (r) => [close(Array.from({ length: 8 }, (_, index) => {
        const theta = index * Math.PI / 4;
        return [x + r * Math.cos(theta), y + r * Math.sin(theta)];
      }))];
      extrusion(pillar(radius), 0, height - 1.1, '#dbe3eb', 'bridge-pier');
      extrusion(pillar(radius * 1.35), height - 1.6, height - 1.03, '#c5d0dc', 'bridge-pier-cap');
      carry += width >= 14 ? 25 : 19;
    }
    carry -= length;
  }
}

export function trackingDeckHeight(bridges, point, bearing) {
  const heading = bearing * Math.PI / 180;
  let matchedGap = Infinity;
  let height = 0;
  for (const bridge of bridges) {
    if (bridge.rail) continue;
    for (const segment of bridge.elevationSegments ?? bridge.segments) {
      const { from, to, length } = segment;
      const along = Math.abs(((to[0] - from[0]) * Math.sin(heading) + (to[1] - from[1]) * Math.cos(heading)) / length);
      if (along < .84) continue;
      const gap = nearSegment(point, segment);
      if (gap <= Math.min(4.8, bridge.width * .39) && gap < matchedGap) {
        matchedGap = gap;
        const fraction = Math.max(0, Math.min(1, ((point[0] - from[0]) * (to[0] - from[0]) +
          (point[1] - from[1]) * (to[1] - from[1])) / (length * length)));
        const start = segment.startHeight ?? bridge.height;
        const end = segment.endHeight ?? bridge.height;
        height = start + (end - start) * fraction + .035;
      }
    }
  }
  return height;
}

export function addBridgeRoute(bridges, coordinates, project, radius, extrusion, addSlopedSurface) {
  if (!coordinates?.length || !bridges.length) return;
  for (let i = 1; i < coordinates.length; i++) {
    const from = project(coordinates[i - 1]);
    const to = project(coordinates[i]);
    const length = span(from, to);
    if (length < .5 || nearSegment([0, 0], { from, to, length }) > radius) continue;
    const heading = Math.atan2(to[0] - from[0], to[1] - from[1]) * 180 / Math.PI;
    const count = Math.ceil(length / 6);
    for (let step = 0; step < count; step++) {
      const start = mix(from, to, step / count);
      const end = mix(from, to, (step + 1) / count);
      const base = trackingDeckHeight(bridges, mix(start, end, .5), heading);
      if (!base) continue;
      if (addSlopedSurface) {
        addSlopedSurface([
          { point: start, z: trackingDeckHeight(bridges, start, heading) + .1 },
          { point: end, z: trackingDeckHeight(bridges, end, heading) + .1 }
        ], -.52, .52, '#6cc5b4');
      } else {
        extrusion([ribbon([start, end], -.52, .52)], base, base + .07, '#6cc5b4', 'bridge-route');
      }
    }
  }
}

export function addRampMesh({ nodes, width, rail }, surface) {
  const half = width / 2;
  surface(nodes, -half, half, '#b9c8d3', 1.14);
  surface(nodes, -half + .42, half - .42, rail ? '#83949d' : '#687078', 0, .026);
  for (const side of [-1, 1]) {
    const edge = side * (half - .18);
    surface(nodes, edge - .16, edge + .16, '#d5dee2', .82, .82, true);
    if (rail) surface(nodes, side * .73 - .07, side * .73 + .07, '#566c7a', .07, .05);
  }
  if (!rail && width >= 7) surface(nodes, -.075, .075, '#e9e4cf', 0, .057);
}

export function slopeStrip(nodes, left, right, thickness = 0, lift = 0, taper = false) {
  const points = nodes.map(({ point }) => point);
  const near = offsetLine(points, left);
  const far = offsetLine(points, right);
  const top = (point, i) => [...point, nodes[i].z + lift * (taper ? Math.min(1, (nodes[i].z - .055) / 1.5) : 1)];
  const down = (point) => [point[0], point[1], Math.max(0, point[2] - thickness)];
  const vertices = [];
  for (let i = 1; i < nodes.length; i++) {
    const a = top(near[i - 1], i - 1);
    const b = top(far[i - 1], i - 1);
    const c = top(far[i], i);
    const d = top(near[i], i);
    vertices.push([a, b, c, a, c, d]);
    if (thickness) vertices.push([a, d, down(d), a, down(d), down(a), b, down(b), c, c, down(b), down(c)]);
  }
  return vertices;
}
