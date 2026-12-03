import { bearingDegrees, distanceKm } from './osmRouting.js';

const SNAP_LIMIT = 45;
const JITTER_METERS = 3;
const STOP_RADIUS = 22;
const PREDICTION_AGE_MS = 110_000;
const ROAD_CLASSES = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service', 'busway']);

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const metersBetween = (a, b) => distanceKm(a, b) * 1000;
const lerpPoint = (a, b, t) => a.map((value, index) => value + (b[index] - value) * t);
const angleBetween = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

export function turnTowards(from, to, amount) {
  const turn = ((to - from + 540) % 360) - 180;
  return (from + turn * amount + 360) % 360;
}

export function measureBusRoute(coordinates) {
  let length = 0;
  const segments = [];
  for (let i = 1; i < (coordinates?.length ?? 0); i++) {
    const from = coordinates[i - 1].slice(0, 2);
    const to = coordinates[i].slice(0, 2);
    const distance = metersBetween(from, to);
    if (distance < .05) continue;
    segments.push({ from, to, start: length, distance });
    length += distance;
  }
  return segments.length ? { segments, length } : null;
}

function project(route, point, preferred, radius = Infinity) {
  let best = null;
  const longitudeScale = Math.cos(point[1] * Math.PI / 180);
  for (const { from, to, start, distance } of route.segments) {
    const dx = (to[0] - from[0]) * longitudeScale;
    const dy = to[1] - from[1];
    const fraction = clamp((((point[0] - from[0]) * longitudeScale * dx) +
      (point[1] - from[1]) * dy) / (dx * dx + dy * dy), 0, 1);
    const progress = start + fraction * distance;
    if (preferred != null && Math.abs(progress - preferred) > radius) continue;
    const coords = lerpPoint(from, to, fraction);
    const gap = metersBetween(point, coords);
    if (gap > SNAP_LIMIT) continue;
    const score = gap + (preferred == null ? 0 : Math.abs(progress - preferred) * .035);
    if (!best || score < best.score) best = { coords, progress, gap, score };
  }
  return best;
}

function pointOnRoute(route, progress) {
  const { segments, length } = route;
  const offset = clamp(progress, 0, length);
  let low = 0;
  let high = segments.length - 1;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (segments[mid].start + segments[mid].distance < offset) low = mid + 1;
    else high = mid;
  }
  const { from, to, start, distance } = segments[low];
  return lerpPoint(from, to, (offset - start) / distance);
}

export function planBusMotion(previous, bus, route, now) {
  const priorFix = previous?.fix;
  if (previous && bus.timestamp < previous.latestTimestamp) return previous;
  if (previous && !previous.suspended && previous.route === route && metersBetween(priorFix.coords, bus.coords) < JITTER_METERS) {
    previous.latestTimestamp = bus.timestamp;
    return previous;
  }

  const current = previous?.pose;
  const direct = current ? metersBetween(current.coords, bus.coords) : 0;
  const progress = previous?.route === route ? current?.progress : null;
  const start = route && current && project(route, current.coords, progress, 30);
  const end = route && project(route, bus.coords, start?.progress, Math.max(90, direct * 3 + 45));
  const onRoute = end && (!current || (start && start.gap <= 28));
  const path = onRoute ? route : null;
  const from = current?.coords || (onRoute ? end.coords : bus.coords);
  const to = onRoute ? end.coords : bus.coords;
  const startProgress = onRoute ? start?.progress ?? end.progress : null;
  const endProgress = onRoute ? end.progress : null;
  const pathDistance = onRoute ? Math.abs(endProgress - startProgress) : 0;
  const distance = Math.max(pathDistance, metersBetween(from, to));
  const bearing = current?.bearing ?? bus.bearing ?? 0;
  const actualTravel = priorFix && metersBetween(priorFix.coords, bus.coords) >= 5;
  const heading = actualTravel ? bearingDegrees(priorFix.coords, bus.coords) :
    bus.bearingKnown === false ? undefined : bus.bearing;
  const direction = onRoute && actualTravel && angleBetween(heading, routeHeading(path, endProgress, 1)) > 115 ? -1 : 1;
  const startedAt = now;
  // Short hops glide at street speed and longer gaps catch up at a higher playback speed.
  const duration = distance < .25 ? 0 : clamp((distance / 19 + Math.min(distance, 30) / 11) * 1000, 1250, 12000);
  return {
    fix: bus, latestTimestamp: bus.timestamp, route, path, from, to, startProgress, endProgress, startedAt, duration,
    pose: { coords: from, bearing, progress: startProgress },
    bearing, heading, direction, lastFrame: now
  };
}

function routeHeading(path, progress, direction) {
  return bearingDegrees(pointOnRoute(path, progress - 5 * direction), pointOnRoute(path, progress + 5 * direction));
}

function nearbyRoad(roads, point, heading) {
  let best = null;
  for (const { geometry, properties } of roads) {
    if (!ROAD_CLASSES.has(properties?.class) || properties.brunnel === 'tunnel') continue;
    const lines = geometry?.type === 'LineString' ? [geometry.coordinates] :
      geometry?.type === 'MultiLineString' ? geometry.coordinates : [];
    for (const line of lines) {
      const path = measureBusRoute(line);
      const match = path && project(path, point);
      if (!match || match.gap > 18) continue;
      const directions = [-1, '-1'].includes(properties.oneway) ? [-1] :
        [true, 1, '1', 'yes'].includes(properties.oneway) ? [1] : [1, -1];
      for (const direction of directions) {
        const turn = angleBetween(heading, routeHeading(path, match.progress, direction));
        if (turn > 55 || (direction > 0 ? path.length - match.progress : match.progress) < 2) continue;
        const score = match.gap + turn * .18;
        if (!best || score < best.score) best = { path, progress: match.progress, direction, score };
      }
    }
  }
  return best;
}

export function planBusPrediction(motion, stops, getRoads, clock) {
  const { fix, path, to, heading } = motion;
  const startsAt = motion.startedAt + motion.duration;
  const remaining = PREDICTION_AGE_MS - Math.max(0, clock.wall - fix.timestamp * 1000);
  const endsAt = clock.frame + remaining;
  const nearbyStops = stops.filter((stop) => metersBetween(to, stop.coords) < 85);
  if (nearbyStops.some((stop) => metersBetween(fix.coords, stop.coords) <= STOP_RADIUS)) {
    return { status: 'stop', startsAt, budget: 0 };
  }
  if (!Number.isFinite(endsAt) || endsAt <= startsAt) return { startsAt, budget: 0 };

  const match = path ? { path, progress: motion.endProgress, direction: motion.direction } :
    Number.isFinite(heading) ? nearbyRoad(getRoads(), to, heading) : null;
  if (!match) {
    return { startsAt, endsAt, budget: Number.isFinite(heading) ? 5 : 0, speed: .18, heading };
  }

  const room = match.direction > 0 ? match.path.length - match.progress : match.progress;
  let budget = Math.min(room, path ? 60 : 16);
  for (const stop of nearbyStops) {
    const projected = project(match.path, stop.coords, match.progress, budget + 5);
    if (!projected || projected.gap > STOP_RADIUS) continue;
    const ahead = (projected.progress - match.progress) * match.direction;
    if (ahead > 0) budget = Math.min(budget, ahead);
  }
  return { ...match, startsAt, endsAt, budget, speed: path ? 1.05 : .55 };
}

export function sampleBusPrediction(motion, prediction, previous, now) {
  const { path, progress, direction, startsAt, endsAt, budget } = prediction;
  const travelled = previous?.travelled ?? 0;
  const at = Math.min(now, endsAt);
  const elapsed = Math.max(0, Math.min(.1, (at - (previous?.at ?? startsAt)) / 1000));
  const offset = progress + direction * travelled;
  const heading = path ? routeHeading(path, offset, direction) : prediction.heading;
  const bend = path ? angleBetween(heading, routeHeading(path, offset + direction * 12, direction)) : 0;
  const next = Math.min(budget, travelled + elapsed * prediction.speed / (1 + bend / 18));
  let coords;
  if (path) {
    const start = pointOnRoute(path, progress);
    const point = pointOnRoute(path, progress + direction * next);
    coords = point.map((value, i) => value + (motion.to[i] - start[i]) * Math.max(0, 1 - next / 12));
  } else {
    const radians = heading * Math.PI / 180;
    const [lon, lat] = motion.to;
    coords = [lon + Math.sin(radians) * next / (111_195 * Math.cos(lat * Math.PI / 180)),
      lat + Math.cos(radians) * next / 111_195];
  }
  const bearing = turnTowards(motion.pose.bearing, heading, 1 - Math.exp(-elapsed / .3));
  motion.pose = { coords, bearing, progress: motion.path ? progress + direction * next : null };
  return { ...motion.pose, at, travelled: next, finished: next >= budget || at >= endsAt };
}

export function sampleBusMotion(motion, now) {
  const { path, from, to, startProgress, endProgress, startedAt, duration } = motion;
  const elapsed = now - startedAt;
  const fraction = duration ? clamp(elapsed / duration, 0, 1) : 1;
  const t = fraction * .55 + fraction * fraction * (3 - 2 * fraction) * .45;
  const progress = path ? startProgress + (endProgress - startProgress) * t : null;
  let coords = lerpPoint(from, to, t);
  let heading = motion.bearing;
  if (path) {
    const point = pointOnRoute(path, progress);
    const start = pointOnRoute(path, startProgress);
    coords = point.map((value, index) => value + (from[index] - start[index]) * (1 - t));
    heading = routeHeading(path, progress, motion.direction);
  } else if (duration) {
    heading = motion.heading ?? bearingDegrees(from, to);
  }
  const amount = duration ? 1 - Math.exp(-Math.max(0, now - motion.lastFrame) / 170) : 1;
  const bearing = turnTowards(motion.pose.bearing, heading, amount);
  motion.pose = { coords, bearing, progress };
  motion.lastFrame = now;
  return { ...motion.pose, finished: fraction === 1 };
}
