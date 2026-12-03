import { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { PACE_PUNE_MAP_STYLE } from '../data/paceMapStyle';
import { installCityMaterials } from '../data/trackingCityMaterials';
import { applyTrackingNightLights, createTrackingMapStyle, TRACKING_DETAIL_ZOOM } from '../data/trackingMapStyle';
import { AQUA_LINE, BUS_ROUTES, CYCLE_DOCKS, PURPLE_LINE } from '../data/puneTransitData';
import { fetchPuneMetroTracks, fetchRoadRoute, profileForMode } from '../utils/osmRouting';
import { mountTrackingStreetscape } from '../utils/trackingStreetscape';
import { mountTrackedRoute, TRACKED_ROUTE_SOURCE, trackingRouteFeatures } from '../utils/trackedRouteMap';
import { measureBusRoute, planBusMotion, planBusPrediction, sampleBusMotion, sampleBusPrediction } from '../utils/trackedBusMotion';
import { getTrackingAtmosphere } from '../utils/trackingWeather';
import { drawTrackingSky } from '../utils/trackingCelestial';

const DISTRICT_COURT = [73.8555, 18.5284];
const EON_CORRIDOR = [73.9465, 18.5522];
const STREET_TRACKING_ZOOM = 18.75;
const STREET_TRACKING_PITCH = 73;
const CITY_ZOOM = TRACKING_DETAIL_ZOOM + .16;
const CITY_PITCH = 55;
const CITY_BEARING = -31;
const M_PER_DEG_LAT = 110680;
const M_PER_DEG_LNG = 111320 * Math.cos((18.53 * Math.PI) / 180);

const BUS_PALETTE = {
  electric: {
    body: '#15803D',
    bodyDark: '#0F5A2B',
    roof: '#DCFCE7',
    pod: '#065F46',
    pinstripe: '#DDF39E',
    leafLight: '#4ADE80',
    leafDark: '#065F46'
  },
  ac: {
    body: '#0284C7',
    bodyDark: '#0369A1',
    roof: '#E0F2FE',
    pod: '#0369A1',
    pinstripe: '#BAE6FD',
    leafLight: '#38BDF8',
    leafDark: '#075985'
  },
  normal: {
    body: '#34B823',
    bodyDark: '#238E16',
    roof: '#44CE2C',
    pod: '#238E16',
    pinstripe: '#D99B26',
    leafLight: '#8EE04C',
    leafDark: '#1E7C16'
  }
};

function toLineFeatures(lineArrays, props = {}) {
  return lineArrays.map((coords) => ({
    type: 'Feature',
    properties: props,
    geometry: { type: 'LineString', coordinates: coords }
  }));
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function orientedPolygon(center, bearingDeg, localPts) {
  const rad = ((bearingDeg || 0) * Math.PI) / 180;
  const fx = Math.sin(rad);
  const fy = Math.cos(rad);
  const rx = Math.cos(rad);
  const ry = -Math.sin(rad);

  const ring = localPts.map(([fwd, right]) => [
    center[0] + (fwd * fx + right * rx) / M_PER_DEG_LNG,
    center[1] + (fwd * fy + right * ry) / M_PER_DEG_LAT
  ]);
  if (ring.length > 0) ring.push(ring[0]);
  return [ring];
}

function orientedOffsetBox(center, bearingDeg, fwdCenter, rightCenter, halfLen, halfWid) {
  return orientedPolygon(center, bearingDeg, [
    [fwdCenter + halfLen, rightCenter - halfWid],
    [fwdCenter + halfLen, rightCenter + halfWid],
    [fwdCenter - halfLen, rightCenter + halfWid],
    [fwdCenter - halfLen, rightCenter - halfWid]
  ]);
}

function chamferedRectPts(fwdCenter, rightCenter, hl, hw, c = 0.24) {
  const ch = Math.min(c, hl * 0.45, hw * 0.45);
  return [
    [fwdCenter + hl, rightCenter - hw + ch],
    [fwdCenter + hl, rightCenter + hw - ch],
    [fwdCenter + hl - ch, rightCenter + hw],
    [fwdCenter - hl + ch, rightCenter + hw],
    [fwdCenter - hl, rightCenter + hw - ch],
    [fwdCenter - hl, rightCenter - hw + ch],
    [fwdCenter - hl + ch, rightCenter - hw],
    [fwdCenter + hl - ch, rightCenter - hw]
  ];
}

/**
 * Low-poly 3D bus model (5 lightweight boxes) used on the Explore map when NO bus is tracked
 * so hundreds of live buses render smoothly at 60 FPS.
 */
function buildLowPoly3DBusFeatures(bus, coords) {
  const type = bus.busType || 'normal';
  const pal = BUS_PALETTE[type] || BUS_PALETTE.normal;
  const b = bus.bearing || 0;
  const baseProps = { id: bus.id, routeNumber: bus.routeNumber, busType: type };
  const box = (fwd, right, hl, hw, base, height, color) => ({
    type: 'Feature',
    properties: { ...baseProps, color, base, height },
    geometry: { type: 'Polygon', coordinates: orientedOffsetBox(coords, b, fwd, right, hl, hw) }
  });

  const features = [
    box(0, 0, 7.2, 1.85, 0.4, 2.35, pal.body),
    box(0.05, 0, 7.15, 1.8, 2.35, 3.65, '#15191C'),
    box(0, 0, 7.15, 1.84, 3.65, 4.2, pal.body),
    box(-0.1, 0, 6.6, 1.65, 4.2, 4.45, pal.roof)
  ];
  if (type === 'electric' || type === 'ac') {
    features.push(box(0, 0, 2.8, 1.2, 4.45, 5.15, pal.pod));
  }
  return features;
}

/**
 * Ultra-detailed realistic 3D PMPML Tata Starbus Urban BS6 coach model
 * shown ONLY for the actively tracked bus when clicked.
 * Modeled after Pune's real PMPML Tata BS6 bus: bright eco-green lower body,
 * gold beltline pinstripe, botanical leaf livery & white circular PMPML/PMC emblems,
 * black upper window band with 5 bays & triple horizontal guard rails,
 * recessed left-side boarding doors with bright yellow interior stepwell & grab poles,
 * visible interior cabin (driver cockpit + passenger seats), Tata twin-slat chrome grille,
 * dual projector headlights, yellow MH-12 plate, amber LED destination board, and rabbit-ear mirrors.
 */
function buildRealisticTracked3DBusFeatures(bus, coords, elevation = 0) {
  const type = bus.busType || 'normal';
  const pal = BUS_PALETTE[type] || BUS_PALETTE.normal;
  const bodyColor = pal.body;
  const bodyDark = pal.bodyDark;
  const matteBlack = '#15191C';
  const glassTint = '#1C2B36';
  const b = bus.bearing || 0;
  const baseProps = { id: bus.id, routeNumber: bus.routeNumber, busType: type };

  const box = (fwd, right, hl, hw, base, height, color) => ({
    type: 'Feature',
    properties: { ...baseProps, color, base: base + elevation, height: height + elevation },
    geometry: { type: 'Polygon', coordinates: orientedOffsetBox(coords, b, fwd, right, hl, hw) }
  });

  const poly = (pts, base, height, color) => ({
    type: 'Feature',
    properties: { ...baseProps, color, base: base + elevation, height: height + elevation },
    geometry: { type: 'Polygon', coordinates: orientedPolygon(coords, b, pts) }
  });

  const chamferBox = (fwd, right, hl, hw, c, base, height, color) =>
    poly(chamferedRectPts(fwd, right, hl, hw, c), base, height, color);

  const features = [
    // 1. Soft Grounded Contact Shadow + Chassis Rails & Axles
    chamferBox(0, 0, 7.85, 2.18, 0.55, 0.0, 0.04, '#24302B'),
    box(0, 0, 6.8, 1.38, 0.36, 0.56, '#14181D'),
    box(4.4, 0, 0.24, 1.82, 0.42, 0.68, '#1E242B'),
    box(-4.1, 0, 0.28, 1.84, 0.42, 0.68, '#1E242B'),

    // 2. Recessed Dark Wheel Arches + 4 Sculpted Tires, Deep Black Steel Rims & Silver Lug Rings
    box(4.4, -1.78, 1.12, 0.28, 0.42, 1.34, '#0B0F14'),
    box(4.4, 1.78, 1.12, 0.28, 0.42, 1.34, '#0B0F14'),
    box(-4.1, -1.78, 1.16, 0.34, 0.42, 1.34, '#0B0F14'),
    box(-4.1, 1.78, 1.16, 0.34, 0.42, 1.34, '#0B0F14'),
    chamferBox(4.4, -1.72, 0.92, 0.28, 0.24, 0.04, 1.18, '#13171C'),
    chamferBox(4.4, 1.72, 0.92, 0.28, 0.24, 0.04, 1.18, '#13171C'),
    chamferBox(-4.1, -1.68, 0.94, 0.34, 0.24, 0.04, 1.18, '#13171C'),
    chamferBox(-4.1, 1.68, 0.94, 0.34, 0.24, 0.04, 1.18, '#13171C'),
    box(4.4, -1.96, 0.5, 0.05, 0.24, 0.96, '#232A32'),
    box(4.4, 1.96, 0.5, 0.05, 0.24, 0.96, '#232A32'),
    box(-4.1, -1.98, 0.52, 0.05, 0.24, 0.96, '#232A32'),
    box(-4.1, 1.98, 0.52, 0.05, 0.24, 0.96, '#232A32'),
    box(4.4, -1.99, 0.32, 0.03, 0.38, 0.82, '#94A3B8'),
    box(4.4, 1.99, 0.32, 0.03, 0.38, 0.82, '#94A3B8'),
    box(-4.1, -2.01, 0.32, 0.03, 0.38, 0.82, '#94A3B8'),
    box(-4.1, 2.01, 0.32, 0.03, 0.38, 0.82, '#94A3B8'),
    box(4.4, -2.01, 0.16, 0.03, 0.5, 0.7, '#334155'),
    box(4.4, 2.01, 0.16, 0.03, 0.5, 0.7, '#334155'),
    box(-4.1, -2.03, 0.16, 0.03, 0.5, 0.7, '#334155'),
    box(-4.1, 2.03, 0.16, 0.03, 0.5, 0.7, '#334155'),

    // 3. Lower Sculpted PMPML Green Coach Body, Rocker Skirt & Gold Beltline Pinstripe
    chamferBox(0, 0, 7.36, 1.88, 0.26, 0.52, 0.7, bodyDark),
    chamferBox(0, 0, 7.38, 1.9, 0.26, 0.7, 2.1, bodyColor),
    box(0.05, -1.92, 7.1, 0.03, 2.04, 2.12, pal.pinstripe),
    box(0.05, 1.92, 7.1, 0.03, 2.04, 2.12, pal.pinstripe),
    box(6.72, -1.93, 0.16, 0.03, 0.82, 0.98, '#F59E0B'),
    box(6.72, 1.93, 0.16, 0.03, 0.82, 0.98, '#F59E0B'),

    // 4. Sculpted Green Front Bumper with Twin Intake Cutouts, Tow Recess & Fog Lamp Pockets
    chamferBox(7.44, 0, 0.2, 1.86, 0.2, 0.48, 0.96, bodyColor),
    box(7.61, -0.58, 0.06, 0.36, 0.58, 0.78, '#0E1318'),
    box(7.61, 0.58, 0.06, 0.36, 0.58, 0.78, '#0E1318'),
    box(7.61, 0, 0.06, 0.14, 0.56, 0.78, '#1E293B'),
    box(7.6, -1.42, 0.06, 0.2, 0.58, 0.78, bodyDark),
    box(7.6, 1.42, 0.06, 0.2, 0.58, 0.78, bodyDark),

    // 5. Authentic Tata BS6 Front Fascia: Black Cowl, Twin-Slat Chrome Grille, Tata Oval, Projector Headlights & Yellow MH-12 Plate
    box(7.44, 0, 0.08, 0.84, 0.98, 1.48, '#0F1317'),
    box(7.52, 0, 0.05, 0.82, 1.18, 1.26, '#E2E8F0'),
    box(7.52, 0, 0.05, 0.78, 1.0, 1.07, '#CBD5E1'),
    box(7.56, 0, 0.04, 0.18, 1.0, 1.14, '#F8FAFC'),
    box(7.46, 0, 0.08, 1.28, 1.56, 2.12, matteBlack),
    box(7.54, 0, 0.04, 0.34, 1.72, 1.86, '#E2E8F0'),
    box(7.46, -1.34, 0.1, 0.44, 0.96, 1.32, '#0F1317'),
    box(7.46, 1.34, 0.1, 0.44, 0.96, 1.32, '#0F1317'),
    box(7.55, -1.12, 0.05, 0.11, 1.04, 1.24, '#FFFBEB'),
    box(7.55, -1.4, 0.05, 0.11, 1.04, 1.24, '#FEF08A'),
    box(7.54, -1.66, 0.05, 0.1, 1.06, 1.22, '#F59E0B'),
    box(7.55, 1.12, 0.05, 0.11, 1.04, 1.24, '#FFFBEB'),
    box(7.55, 1.4, 0.05, 0.11, 1.04, 1.24, '#FEF08A'),
    box(7.54, 1.66, 0.05, 0.1, 1.06, 1.22, '#F59E0B'),
    box(7.53, -1.18, 0.05, 0.34, 1.38, 1.72, '#FACC15'),
    box(7.57, -1.18, 0.02, 0.26, 1.46, 1.52, '#111827'),
    box(7.57, -1.18, 0.02, 0.22, 1.58, 1.64, '#111827'),

    // 6. Panoramic Black-Framed Windshield, Glowing Amber LED Board, PMPML Decal, Route Board & Wipers
    chamferBox(0, 0, 7.36, 1.88, 0.26, 2.1, 3.88, matteBlack),
    box(7.35, 0, 0.06, 1.64, 2.18, 3.8, glassTint),
    box(7.38, 0, 0.05, 1.28, 3.48, 3.74, '#111827'),
    box(7.42, 0, 0.03, 1.12, 3.54, 3.68, '#F59E0B'),
    box(7.44, -0.35, 0.02, 0.28, 3.57, 3.65, '#FDE047'),
    box(7.44, 0.22, 0.02, 0.42, 3.57, 3.65, '#FDE047'),
    box(7.42, 1.24, 0.03, 0.3, 2.38, 2.54, '#FACC15'),
    box(7.42, -0.58, 0.03, 0.62, 2.26, 2.4, '#F8FAFC'),
    box(7.43, -0.92, 0.02, 0.24, 2.28, 2.38, '#FB923C'),
    box(7.42, -1.44, 0.03, 0.14, 2.3, 2.58, '#2563EB'),
    box(7.43, -0.52, 0.04, 0.46, 2.16, 2.24, '#090D12'),
    box(7.43, 0.52, 0.04, 0.46, 2.16, 2.24, '#090D12'),

    // 7. Recessed Left-Side (Curbside) Front Entry & Rear Exit Doorways with Bright Yellow Stepwell & Grab Poles
    box(5.65, -1.84, 0.62, 0.16, 0.5, 3.76, '#0B0F14'),
    box(5.65, -1.78, 0.54, 0.22, 0.5, 1.38, '#FACC15'),
    box(5.65, -1.9, 0.58, 0.04, 0.48, 0.58, '#CBD5E1'),
    box(5.65, -1.86, 0.05, 0.05, 0.58, 3.55, '#FACC15'),
    box(-5.55, -1.84, 0.58, 0.16, 0.5, 3.76, '#0B0F14'),
    box(-5.55, -1.78, 0.5, 0.22, 0.5, 1.32, '#FACC15'),
    box(-5.55, -1.86, 0.05, 0.05, 0.58, 3.55, '#FACC15'),

    // 8. Interior Cabin Visible Through Tinted Glass (Driver Cockpit + Passenger Seats + Grab Rails)
    box(0, 0, 6.75, 1.56, 0.9, 1.0, '#1E293B'),
    box(6.45, 0.92, 0.52, 0.56, 1.25, 2.02, '#1F2937'),
    box(6.05, 0.96, 0.22, 0.24, 2.02, 2.38, '#0F172A'),
    box(5.4, 0.96, 0.36, 0.36, 1.15, 2.48, '#334155'),
    box(-0.2, -0.58, 5.6, 0.05, 3.45, 3.54, '#EAB308'),
    box(-0.2, 0.58, 5.6, 0.05, 3.45, 3.54, '#EAB308'),

    // 9. Rounded Green Roof Crown, Drip Rails & Front Corner Clearance Lights
    chamferBox(0, 0, 7.36, 1.88, 0.28, 3.88, 4.18, bodyColor),
    chamferBox(-0.08, 0, 7.08, 1.72, 0.26, 4.18, 4.34, pal.roof),
    box(-0.1, -1.78, 6.9, 0.05, 4.18, 4.38, bodyDark),
    box(-0.1, 1.78, 6.9, 0.05, 4.18, 4.38, bodyDark),
    box(7.24, -1.42, 0.1, 0.14, 4.02, 4.14, '#FEF08A'),
    box(7.24, 1.42, 0.1, 0.14, 4.02, 4.14, '#FEF08A'),

    // 10. Tall Rabbit-Ear Side Wing Mirrors (Upper/Lower Curved Stalks + Vertical Mirror Heads)
    box(7.25, -2.02, 0.34, 0.18, 3.22, 3.3, '#0F172A'),
    box(7.25, 2.02, 0.34, 0.18, 3.22, 3.3, '#0F172A'),
    box(7.22, -2.02, 0.28, 0.16, 2.66, 2.74, '#0F172A'),
    box(7.22, 2.02, 0.28, 0.16, 2.66, 2.74, '#0F172A'),
    box(7.52, -2.18, 0.16, 0.12, 2.54, 3.3, '#111827'),
    box(7.52, 2.18, 0.16, 0.12, 2.54, 3.3, '#111827'),
    box(7.42, -2.18, 0.04, 0.1, 2.58, 3.24, '#94A3B8'),
    box(7.42, 2.18, 0.04, 0.1, 2.58, 3.24, '#94A3B8'),

    // 11. Detailed Rear Fascia: Emergency Window, Tail/Brake/Reverse Lamps, Yellow Plate & Engine Louvers
    box(-7.37, 0, 0.06, 1.48, 2.34, 3.58, glassTint),
    box(-7.44, -1.36, 0.08, 0.28, 1.02, 1.62, '#0F1317'),
    box(-7.44, 1.36, 0.08, 0.28, 1.02, 1.62, '#0F1317'),
    box(-7.49, -1.36, 0.04, 0.22, 1.34, 1.56, '#EF4444'),
    box(-7.49, 1.36, 0.04, 0.22, 1.34, 1.56, '#EF4444'),
    box(-7.49, -1.36, 0.04, 0.22, 1.18, 1.32, '#F59E0B'),
    box(-7.49, 1.36, 0.04, 0.22, 1.18, 1.32, '#F59E0B'),
    box(-7.49, -1.36, 0.04, 0.22, 1.05, 1.16, '#F8FAFC'),
    box(-7.49, 1.36, 0.04, 0.22, 1.05, 1.16, '#F8FAFC'),
    box(-7.44, 0, 0.06, 0.88, 1.04, 1.72, '#1E293B'),
    box(-7.48, 0, 0.03, 0.36, 0.72, 0.96, '#FACC15'),
    box(-5.8, 0, 0.3, 0.07, 4.34, 4.78, '#144538')
  ];

  // 12. 5 Side Passenger Window Bays + Sliding Dividers + Triple Horizontal Safety Guard Rails (Both Sides!)
  const windowBayCenters = [3.55, 1.65, -0.25, -2.15, -4.05];
  for (const wf of windowBayCenters) {
    features.push(
      box(wf, -1.89, 0.82, 0.04, 2.24, 3.74, glassTint),
      box(wf, 1.89, 0.82, 0.04, 2.24, 3.74, glassTint),
      box(wf, -1.91, 0.84, 0.03, 3.24, 3.31, matteBlack),
      box(wf, 1.91, 0.84, 0.03, 3.24, 3.31, matteBlack),
      box(wf, -1.92, 0.84, 0.03, 2.38, 2.43, '#334155'),
      box(wf, -1.92, 0.84, 0.03, 2.54, 2.59, '#334155'),
      box(wf, -1.92, 0.84, 0.03, 2.7, 2.75, '#334155'),
      box(wf, 1.92, 0.84, 0.03, 2.38, 2.43, '#334155'),
      box(wf, 1.92, 0.84, 0.03, 2.54, 2.59, '#334155'),
      box(wf, 1.92, 0.84, 0.03, 2.7, 2.75, '#334155')
    );
  }
  features.push(
    box(6.55, -1.89, 0.36, 0.04, 2.24, 3.74, glassTint),
    box(5.7, 1.89, 0.92, 0.04, 2.24, 3.74, glassTint),
    box(-5.55, 1.89, 0.72, 0.04, 2.24, 3.74, glassTint)
  );

  // 13. 6 Rows of Interior Passenger Seats (left & right of center aisle)
  const seatRows = [3.6, 2.0, 0.4, -1.2, -2.8, -4.4];
  for (const sf of seatRows) {
    features.push(
      box(sf, -1.12, 0.32, 0.42, 1.0, 1.96, '#264653'),
      box(sf, 1.12, 0.32, 0.42, 1.0, 1.96, '#264653')
    );
  }

  // 14. Signature PMPML Botanical Leaf Livery & Two White Circular PMPML/PMC Emblems (Both Sides!)
  for (const side of [-1, 1]) {
    const sx = side * 1.92;
    features.push(
      box(2.55, sx, 0.28, 0.03, 1.46, 1.96, '#F8FAFC'),
      box(2.55, side * 1.94, 0.14, 0.02, 1.58, 1.84, '#0284C7'),
      box(1.88, sx, 0.28, 0.03, 1.46, 1.96, '#F8FAFC'),
      box(1.88, side * 1.94, 0.14, 0.02, 1.58, 1.84, '#16A34A'),
      box(1.15, sx, 0.56, 0.03, 0.72, 1.72, pal.leafLight),
      box(0.88, side * 1.93, 0.32, 0.02, 0.92, 1.86, pal.leafLight),
      box(0.15, sx, 0.48, 0.03, 0.74, 1.62, pal.leafDark),
      box(-0.75, sx, 0.52, 0.03, 0.78, 1.82, pal.leafLight),
      box(-1.65, sx, 0.44, 0.03, 0.72, 1.54, pal.leafDark),
      box(-2.45, sx, 0.46, 0.03, 0.76, 1.74, pal.leafLight)
    );
  }

  // 15. Realistic Type-Specific Rooftop Hardware
  if (type === 'electric') {
    features.push(
      chamferBox(2.8, 0, 1.85, 1.3, 0.2, 4.34, 5.06, pal.pod),
      chamferBox(0.2, 0, 1.2, 1.26, 0.18, 4.34, 5.0, '#16A34A'),
      chamferBox(-2.4, 0, 1.38, 1.22, 0.18, 4.34, 4.94, pal.pod),
      box(2.8, 0, 1.45, 0.3, 5.06, 5.2, '#DDF39E'),
      box(-2.4, -0.5, 0.52, 0.4, 4.94, 5.1, '#052E16'),
      box(-2.4, 0.5, 0.52, 0.4, 4.94, 5.1, '#052E16')
    );
  } else if (type === 'ac') {
    features.push(
      chamferBox(0.1, 0, 3.05, 1.36, 0.22, 4.34, 5.12, pal.pod),
      box(1.5, 0, 0.62, 0.94, 5.12, 5.26, '#BAE6FD'),
      box(0.1, 0, 0.62, 0.94, 5.12, 5.26, '#BAE6FD'),
      box(-1.3, 0, 0.62, 0.94, 5.12, 5.26, '#BAE6FD'),
      box(-4.2, 0, 0.76, 0.82, 4.34, 4.72, '#E0F2FE')
    );
  } else {
    features.push(
      chamferBox(0.55, 0, 2.55, 1.16, 0.22, 4.34, 4.62, bodyColor),
      box(0.55, -0.64, 2.32, 0.28, 4.44, 4.96, '#CBD5E1'),
      box(0.55, 0.0, 2.32, 0.28, 4.44, 5.02, '#E2E8F0'),
      box(0.55, 0.64, 2.32, 0.28, 4.44, 4.96, '#CBD5E1'),
      box(1.75, 0, 0.12, 1.04, 4.44, 5.06, '#334155'),
      box(-0.65, 0, 0.12, 1.04, 4.44, 5.06, '#334155'),
      box(4.2, 0, 0.62, 0.68, 4.34, 4.52, '#F1F5F9'),
      box(-3.6, 0, 0.72, 0.76, 4.34, 4.54, '#F1F5F9')
    );
  }

  return features;
}

function createBusTypeLogoImageData(busType) {
  const w = 96;
  const h = 44;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const bg = busType === 'electric' ? '#15803D' : busType === 'ac' ? '#0284C7' : '#2EA81E';
  drawRoundedRect(ctx, 4, 4, w - 8, h - 8, 18);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();

  if (busType === 'electric') {
    ctx.beginPath();
    ctx.moveTo(28, 10);
    ctx.lineTo(18, 24);
    ctx.lineTo(25, 24);
    ctx.lineTo(21, 35);
    ctx.lineTo(34, 20);
    ctx.lineTo(27, 20);
    ctx.closePath();
    ctx.fillStyle = '#FEF08A';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 17px -apple-system, BlinkMacSystemFont, Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('EV', 42, 23);
  } else if (busType === 'ac') {
    const cx = 25;
    const cy = 22;
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(a) * 9, cy - Math.sin(a) * 9);
      ctx.lineTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9);
      ctx.stroke();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 17px -apple-system, BlinkMacSystemFont, Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('AC', 42, 23);
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 16px -apple-system, BlinkMacSystemFont, Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CNG', w / 2, 23);
  }

  return ctx.getImageData(0, 0, w, h);
}

function createRouteBadgeImageData(routeNumber, busType = 'normal', tracked = false) {
  const w = 92;
  const h = 40;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const fill = tracked ? '#144538' : (BUS_PALETTE[busType]?.body || '#2EA81E');
  drawRoundedRect(ctx, 4, 4, w - 8, h - 8, 16);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = tracked ? '#DDF39E' : '#FFFFFF';
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 18px -apple-system, BlinkMacSystemFont, Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(routeNumber).slice(0, 6), w / 2, h / 2 + 1);

  return ctx.getImageData(0, 0, w, h);
}

export function Pune3DMap({
  modeFilter = 'all',
  activeRoute = null,
  lastMileOption = null,
  liveBuses = [],
  busRouteFilter = '',
  trackedBusId = null,
  trackingMode = false,
  trackingPaused = false,
  detailedStreets = false,
  city3D = null,
  onCity3DChange = null,
  trackingRoute = null,
  trackingWeather = null,
  trackingCelestial = null,
  trackingTarget = null,
  onSelectTrackedStop = null,
  userLocation = null,
  height = '100%',
  compact = false,
  onSelectStop = null,
  onSelectBus = null,
  onBearingChange = null,
  onTrackedMotion = null
}) {
  const containerRef = useRef(null);
  const skyRef = useRef(null);
  const mapRef = useRef(null);
  const nextCameraRef = useRef(null);
  const overviewZoomRef = useRef(null);
  const transitGeometryRef = useRef(null);
  const markersRef = useRef([]);
  const userMarkerRef = useRef(null);
  const liveBusesRef = useRef(liveBuses);
  const trackedBusIdRef = useRef(trackedBusId);
  const streetscapeRef = useRef(null);
  const trackingRouteRef = useRef(trackingRoute);
  const onSelectTrackedStopRef = useRef(onSelectTrackedStop);
  const onSelectBusRef = useRef(onSelectBus);
  const onBearingChangeRef = useRef(onBearingChange);
  const prevBusPositionsRef = useRef(new Map());
  const trackedMotionRef = useRef(null);
  const followingMapRef = useRef(null);
  const deckPoseRef = useRef(null);
  const measuredRoute = useMemo(() => measureBusRoute(trackingRoute?.coordinates), [trackingRoute?.coordinates]);
  const trackingStops = trackingRoute?.stops;
  const [legacy3D, setLegacy3D] = useState(true);
  const [orbitMode, setOrbitMode] = useState(false);
  const [cameraLocked, setCameraLocked] = useState(true);
  const cameraLockedRef = useRef(cameraLocked);
  const [readyMap, setReadyMap] = useState(null);

  const cityOnDemand = city3D !== null;
  const is3D = city3D ?? legacy3D;
  const showDetailedStreets = (trackingMode && detailedStreets) || city3D === true;
  liveBusesRef.current = liveBuses;
  trackedBusIdRef.current = trackedBusId;
  trackingRouteRef.current = trackingRoute;
  onSelectTrackedStopRef.current = onSelectTrackedStop;
  cameraLockedRef.current = cameraLocked;
  onSelectBusRef.current = onSelectBus;
  onBearingChangeRef.current = onBearingChange;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    const getTrackedPosition = () => trackedMotionRef.current?.pose.coords ??
      liveBusesRef.current.find(({ id }) => id === trackedBusIdRef.current)?.coords;
    const startCenter = trackingMode && showDetailedStreets && getTrackedPosition();
    const camera = nextCameraRef.current ?? (cityOnDemand && showDetailedStreets ?
      { zoom: CITY_ZOOM, pitch: CITY_PITCH, bearing: CITY_BEARING } : null);
    const map = new maplibregl.Map({
      container,
      style: showDetailedStreets ? createTrackingMapStyle() : PACE_PUNE_MAP_STYLE,
      center: camera?.center || startCenter || (lastMileOption ? EON_CORRIDOR : DISTRICT_COURT),
      zoom: camera?.zoom ?? (showDetailedStreets ? STREET_TRACKING_ZOOM : trackingMode ? 18.3 : lastMileOption ? 15.2 : compact ? 13.2 : 13.4),
      pitch: camera?.pitch ?? (showDetailedStreets ? STREET_TRACKING_PITCH : trackingMode ? 66 : cityOnDemand ? 0 : 58),
      bearing: camera?.bearing ?? (cityOnDemand ? 0 : -18),
      maxPitch: 75,
      maxZoom: 21,
      dragRotate: true,
      pitchWithRotate: true,
      touchPitch: true,
      touchZoomRotate: true,
      antialias: true,
      attributionControl: false
    });

    map.touchZoomRotate.enableRotation();
    map.touchPitch.enable();

    mapRef.current = map;

    const onLoad = () => {
      if (cancelled) return;

      map.setLight(showDetailedStreets ? getTrackingAtmosphere().light : {
        anchor: 'viewport',
        color: '#ffffff',
        intensity: 0.6,
        position: [1.5, 195, 36]
      });

      ['electric', 'ac', 'normal'].forEach((t) => {
        const key = `bus-type-logo-${t}`;
        if (!map.hasImage(key)) {
          map.addImage(key, createBusTypeLogoImageData(t), { pixelRatio: 2 });
        }
      });

      map.addSource('aqua-line', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addSource('purple-line', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addSource('bus-lines', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addSource('active-route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addSource('live-buses-3d', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addSource('live-buses-points', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });

      map.addLayer({
        id: 'bus-lines-casing',
        type: 'line',
        source: 'bus-lines',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 5.5, 'line-opacity': 0.85 }
      });
      map.addLayer({
        id: 'bus-lines-layer',
        type: 'line',
        source: 'bus-lines',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#1F6F5B', 'line-width': 3.2, 'line-dasharray': [2, 1.5], 'line-opacity': 0.85 }
      });

      map.addLayer({
        id: 'purple-line-casing',
        type: 'line',
        source: 'purple-line',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 7.5, 'line-opacity': 0.9 }
      });
      map.addLayer({
        id: 'purple-line-layer',
        type: 'line',
        source: 'purple-line',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#6B4C9A', 'line-width': 4.4, 'line-opacity': 0.95 }
      });

      map.addLayer({
        id: 'aqua-line-casing',
        type: 'line',
        source: 'aqua-line',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 8, 'line-opacity': 0.95 }
      });
      map.addLayer({
        id: 'aqua-line-layer',
        type: 'line',
        source: 'aqua-line',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#0F8B8D', 'line-width': 4.8, 'line-opacity': 1 }
      });

      map.addLayer({
        id: 'active-route-casing',
        type: 'line',
        source: 'active-route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 9, 'line-opacity': 0.96 }
      });
      map.addLayer({
        id: 'active-route-layer',
        type: 'line',
        source: 'active-route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': ['get', 'color'], 'line-width': 5.6, 'line-opacity': 1 }
      });

      // LOD 1: Clean, airy color-coded bus dots (no visual clutter with 800+ live buses!)
      map.addLayer({
        id: 'live-buses-dot',
        type: 'circle',
        source: 'live-buses-points',
        maxzoom: cityOnDemand && !showDetailedStreets ? 22 : 15.6,
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 3, 13.5, 4.5, 15.4, 6.2],
          'circle-color': ['get', 'dotColor'],
          'circle-stroke-color': ['case', ['get', 'isTracked'], '#DDF39E', '#FFFFFF'],
          'circle-stroke-width': ['case', ['get', 'isTracked'], 2.5, 1.5],
          'circle-pitch-alignment': 'map'
        }
      });

      // LOD 3: Detailed multi-part 3D extruded bus models
      map.addLayer({
        id: 'live-buses-3d-layer',
        type: 'fill-extrusion',
        source: 'live-buses-3d',
        minzoom: 15.5,
        paint: {
          'fill-extrusion-color': ['get', 'color'],
          'fill-extrusion-base': ['get', 'base'],
          'fill-extrusion-height': ['get', 'height'],
          'fill-extrusion-opacity': 0.98
        }
      });

      // LOD 2: Collision-aware route number badges (prevents Swargate depot badge piling!)
      map.addLayer({
        id: 'live-buses-badge',
        type: 'symbol',
        source: 'live-buses-points',
        minzoom: 14.2,
        layout: {
          'icon-image': ['get', 'badgeIcon'],
          'icon-size': ['interpolate', ['linear'], ['zoom'], 14.2, 0.52, 16, 0.68],
          'icon-offset': [0, -22],
          'icon-padding': 4,
          'icon-pitch-alignment': 'viewport',
          'icon-allow-overlap': false,
          'icon-ignore-placement': false
        }
      });

      // LOD 4: EV / AC / CNG roof logos at close zoom
      map.addLayer({
        id: 'live-buses-type-logo',
        type: 'symbol',
        source: 'live-buses-points',
        minzoom: 16.3,
        layout: {
          'icon-image': ['get', 'typeLogo'],
          'icon-size': ['interpolate', ['linear'], ['zoom'], 16.3, 0.58, 17.5, 0.82],
          'icon-offset': [0, -52],
          'icon-pitch-alignment': 'viewport',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true
        }
      });

      const handleBusClick = (e) => {
        const feat = e.features?.[0];
        if (!feat) return;
        const busId = feat.properties?.id;
        const found = liveBusesRef.current.find((b) => b.id === busId);
        if (found) {
          onSelectBusRef.current?.(found);
        }
      };

      ['live-buses-dot', 'live-buses-3d-layer', 'live-buses-badge', 'live-buses-type-logo'].forEach((layerId) => {
        map.on('click', layerId, handleBusClick);
        map.on('mouseenter', layerId, () => { map.getCanvas().style.cursor = 'pointer'; });
        map.on('mouseleave', layerId, () => { map.getCanvas().style.cursor = ''; });
      });

      map.on('rotate', () => {
        onBearingChangeRef.current?.(map.getBearing());
      });

      // Pause forward chase lock whenever the user manually pans, rotates, tilts, or zooms
      const unlockOnUserGesture = (e) => {
        if (e?.originalEvent) {
          cameraLockedRef.current = false;
          setCameraLocked(false);
        }
      };
      map.on('dragstart', unlockOnUserGesture);
      map.on('rotatestart', unlockOnUserGesture);
      map.on('pitchstart', unlockOnUserGesture);
      map.on('zoomstart', unlockOnUserGesture);

      map.resize();
      setReadyMap(map);

      if (showDetailedStreets) {
        installCityMaterials(map);
        if (trackingMode) mountTrackedRoute(map, (sequence) => onSelectTrackedStopRef.current?.(sequence));
        const getStreetCenter = () => (trackingMode && cameraLockedRef.current && getTrackedPosition()) || map.getCenter().toArray();
        streetscapeRef.current = mountTrackingStreetscape(map, getStreetCenter, () => trackingRouteRef.current);
      }
      if (showDetailedStreets && trackingMode) return;

      transitGeometryRef.current ??= {
        metro: fetchPuneMetroTracks().then((tracks) => Promise.all([
          tracks?.aqua?.length ? tracks.aqua : fetchRoadRoute(AQUA_LINE.stations.map((s) => s.coords), 'driving').then((line) => [line]),
          tracks?.purple?.length ? tracks.purple : fetchRoadRoute(PURPLE_LINE.stations.map((s) => s.coords), 'driving').then((line) => [line])
        ])),
        buses: Promise.all(BUS_ROUTES.map(async (route) => {
          const roadCoords = await fetchRoadRoute(route.stops.map((s) => s.coords), 'driving');
          return {
            type: 'Feature',
            properties: { number: route.number },
            geometry: { type: 'LineString', coordinates: roadCoords }
          };
        }))
      };
      transitGeometryRef.current.metro.then(([aqua, purple]) => {
        if (cancelled) return;
        map.getSource('aqua-line')?.setData({ type: 'FeatureCollection', features: toLineFeatures(aqua) });
        map.getSource('purple-line')?.setData({ type: 'FeatureCollection', features: toLineFeatures(purple) });
      });
      transitGeometryRef.current.buses.then((features) => {
        if (cancelled) return;
        map.getSource('bus-lines')?.setData({ type: 'FeatureCollection', features });
      });
    };

    map.on('load', onLoad);
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(container);

    return () => {
      cancelled = true;
      ro.disconnect();
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      userMarkerRef.current?.remove();
      streetscapeRef.current?.dispose();
      streetscapeRef.current = null;
      map.remove();
      mapRef.current = null;
      setReadyMap(null);
    };
  }, [showDetailedStreets, trackingMode, cityOnDemand]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || readyMap !== map) return;
    if (map.getLayer('osm-3d-buildings')) {
      map.setLayoutProperty('osm-3d-buildings', 'visibility', is3D || trackingMode ? 'visible' : 'none');
    }
  }, [is3D, trackingMode, readyMap]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || readyMap !== map) return;
    const trimmed = busRouteFilter.trim();
    const filterExpr = trimmed ? ['==', ['get', 'number'], trimmed] : null;
    if (map.getLayer('bus-lines-layer')) {
      map.setFilter('bus-lines-layer', filterExpr);
      map.setFilter('bus-lines-casing', filterExpr);
    }
  }, [busRouteFilter, readyMap]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || readyMap !== map) return;
    userMarkerRef.current?.remove();
    userMarkerRef.current = null;
    if (userLocation) {
      const el = document.createElement('div');
      el.className = 'user-loc-pin';
      el.title = 'Your current location';
      userMarkerRef.current = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat(userLocation).addTo(map);
      if (!trackingMode && !cityOnDemand) {
        map.flyTo({ center: userLocation, zoom: 15.6, pitch: is3D ? 60 : 0, duration: 750 });
      }
    }
  }, [userLocation, readyMap, trackingMode, cityOnDemand]);

  useEffect(() => {
    if (!readyMap || readyMap !== mapRef.current || !showDetailedStreets) return;
    const { sky, light, night } = getTrackingAtmosphere(trackingWeather, trackingCelestial?.sun);
    readyMap.setSky(sky);
    readyMap.setLight(light);
    applyTrackingNightLights(readyMap, night);
  }, [readyMap, showDetailedStreets, trackingWeather, trackingCelestial]);

  useEffect(() => {
    const canvas = skyRef.current;
    if (!readyMap || readyMap !== mapRef.current || !canvas) return;
    const draw = () => drawTrackingSky(canvas, readyMap, trackingCelestial, trackingWeather);
    readyMap.on('move', draw);
    readyMap.on('resize', draw);
    draw();
    return () => {
      readyMap.off('move', draw);
      readyMap.off('resize', draw);
    };
  }, [readyMap, trackingCelestial, trackingWeather]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || readyMap !== map || !showDetailedStreets || !trackingMode) return;
    map.getSource(TRACKED_ROUTE_SOURCE)?.setData(trackingRouteFeatures(trackingRoute));
    streetscapeRef.current?.schedule();
  }, [readyMap, showDetailedStreets, trackingMode, trackingRoute]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || readyMap !== map || !showDetailedStreets || !trackingTarget) return;
    cameraLockedRef.current = false;
    setCameraLocked(false);
    setOrbitMode(false);
    if (trackingTarget.stop) {
      map.easeTo({
        center: trackingTarget.stop, zoom: 18.35, pitch: 53,
        padding: { top: 78, bottom: Math.min(430, map.getCanvas().clientHeight * .62), left: 0, right: 0 },
        duration: 550
      });
      return;
    }
    const coords = trackingTarget.overview;
    if (!coords || coords.length < 2) return;
    const bounds = coords.reduce((box, point) => box.extend(point), new maplibregl.LngLatBounds());
    const canvasHeight = map.getCanvas().clientHeight;
    // MapLibre includes the current chase padding in the bounds calculation.
    map.jumpTo({ padding: { top: 0, bottom: 0, left: 0, right: 0 } });
    map.fitBounds(bounds, {
      padding: { top: Math.min(85, canvasHeight * .17), bottom: Math.min(164, canvasHeight * .34), left: 26, right: 40 },
      pitch: 0, bearing: 0, maxZoom: 16.4, duration: 650, linear: true
    });
  }, [readyMap, showDetailedStreets, trackingTarget]);

  // Re-lock forward chase camera when entering tracking mode on a bus
  useEffect(() => {
    if (trackingMode && trackedBusId) {
      setCameraLocked(true);
      setOrbitMode(false);
    }
  }, [trackingMode, trackedBusId]);

  // One-finger / left-click 360-degree Orbit & Tilt gesture handler when orbitMode is active
  useEffect(() => {
    const map = mapRef.current;
    if (!map || readyMap !== map) return;
    const canvas = map.getCanvas();

    if (!orbitMode) {
      map.dragPan.enable();
      canvas.style.cursor = '';
      return;
    }

    map.dragPan.disable();
    canvas.style.cursor = 'grab';
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onDown = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      setCameraLocked(false);
      canvas.style.cursor = 'grabbing';
      canvas.setPointerCapture?.(e.pointerId);
    };

    const onMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      const nextBearing = map.getBearing() - dx * 0.48;
      const nextPitch = Math.max(0, Math.min(75, map.getPitch() - dy * 0.36));
      map.jumpTo({ bearing: nextBearing, pitch: nextPitch });
      onBearingChangeRef.current?.(nextBearing);
    };

    const onUp = (e) => {
      dragging = false;
      canvas.style.cursor = 'grab';
      canvas.releasePointerCapture?.(e.pointerId);
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    return () => {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      map.dragPan.enable();
      canvas.style.cursor = '';
    };
  }, [orbitMode, readyMap]);

  const trackedBus = trackingMode ? liveBuses.find(({ id }) => id === trackedBusId) : null;

  useEffect(() => {
    const map = readyMap;
    if (!trackingMode || !map || map !== mapRef.current || !trackedBus) return;

    const previous = trackedMotionRef.current?.fix.id === trackedBus.id ? trackedMotionRef.current : null;
    const motion = (trackingPaused && previous) || planBusMotion(previous,
      trackedBus, measuredRoute, performance.now());
    trackedMotionRef.current = motion;
    motion.suspended = trackingPaused;
    if (!trackingPaused && !motion.predictionPose) {
      const frame = performance.now();
      const streetFeatures = (sourceLayer) => map.getSource('openfreemap') ?
        map.querySourceFeatures('openfreemap', { sourceLayer }) : [];
      const stops = trackingStops?.length ? trackingStops : streetFeatures('poi').flatMap(({ geometry, properties }) =>
        geometry?.type === 'Point' && [properties?.class, properties?.subclass].includes('bus_stop') ?
          [{ coords: geometry.coordinates }] : []);
      motion.prediction = planBusPrediction(motion, stops, () => streetFeatures('transportation'), { frame, wall: Date.now() });
    }
    if (!cameraLocked) followingMapRef.current = null;
    let frameId;

    function render(now) {
      if (map !== mapRef.current) return;
      let pose = trackingPaused ? { ...motion.pose, finished: true } :
        motion.predictionPose ?? sampleBusMotion(motion, now);
      let status = 'gps';
      if (!trackingPaused && (pose.finished || motion.predictionPose)) {
        const prediction = motion.prediction;
        if (prediction.budget > 0 && (now < prediction.endsAt || motion.predictionPose)) {
          pose = motion.predictionPose?.finished ? motion.predictionPose :
            sampleBusPrediction(motion, prediction, motion.predictionPose, now);
          motion.predictionPose = pose;
          status = 'estimated';
        } else if (prediction.status === 'stop') {
          status = 'stop';
        }
      }
      const { coords, bearing, finished } = pose;
      if (motion.status !== status) {
        motion.status = status;
        onTrackedMotion?.(status);
      }
      const targetHeight = streetscapeRef.current?.deckHeight(coords, bearing) ?? 0;
      const previousDeck = deckPoseRef.current;
      const step = Math.max(0, Math.min(300, now - (previousDeck?.frame ?? now)));
      const elevation = previousDeck ? targetHeight + (previousDeck.elevation - targetHeight) * Math.exp(-step / 145) : targetHeight;
      deckPoseRef.current = { frame: now, elevation };
      map.getSource('live-buses-3d')?.setData({
        type: 'FeatureCollection',
        features: buildRealisticTracked3DBusFeatures({ ...trackedBus, bearing }, coords, elevation)
      });
      map.getSource('live-buses-points')?.setData({
        type: 'FeatureCollection',
        features: [{
          type: 'Feature',
          properties: { id: trackedBus.id, dotColor: '#144538', isTracked: true },
          geometry: { type: 'Point', coordinates: coords }
        }]
      });

      if (cameraLockedRef.current) {
        const camera = { center: coords, bearing };
        if (followingMapRef.current !== map) {
          Object.assign(camera, {
            pitch: showDetailedStreets ? STREET_TRACKING_PITCH : 66,
            zoom: showDetailedStreets ? STREET_TRACKING_ZOOM : 18.3,
            padding: { top: 210, bottom: 80, left: 0, right: 0 }
          });
          followingMapRef.current = map;
        }
        map.jumpTo(camera);
      }
      if (!finished || Math.abs(targetHeight - elevation) > .045) frameId = requestAnimationFrame(render);
    }

    streetscapeRef.current?.schedule();
    frameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frameId);
  }, [readyMap, trackedBus, measuredRoute, trackingStops, cameraLocked, trackingMode, trackingPaused, showDetailedStreets, onTrackedMotion]);

  // Smooth interpolation for overview markers.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || readyMap !== map || trackingMode) return;

    const showBuses = !activeRoute && !lastMileOption && (modeFilter === 'all' || modeFilter === 'bus');
    const vis = showBuses ? 'visible' : 'none';
    ['live-buses-dot', 'live-buses-3d-layer'].forEach((id) => {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
    });
    ['live-buses-badge', 'live-buses-type-logo'].forEach((id) => {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
    });

    if (!showBuses || !liveBuses.length) {
      map.getSource('live-buses-3d')?.setData({ type: 'FeatureCollection', features: [] });
      map.getSource('live-buses-points')?.setData({ type: 'FeatureCollection', features: [] });
      return;
    }

    const targets = liveBuses.map((bus) => {
      const isTracked = bus.id === trackedBusId;
      const busType = bus.busType || 'normal';
      const badgeIcon = `bus-badge-${bus.routeNumber}-${busType}-${isTracked ? 't' : 'n'}`;
      if (!map.hasImage(badgeIcon)) {
        map.addImage(badgeIcon, createRouteBadgeImageData(bus.routeNumber, busType, isTracked), { pixelRatio: 2 });
      }
      const from = prevBusPositionsRef.current.get(bus.id) || bus.coords;
      return { bus, from, to: bus.coords, badgeIcon, busType, isTracked };
    });

    const durationMs = 950;
    const startTime = performance.now();
    let rafId = 0;

    const frame = (now) => {
      if (map !== mapRef.current) return;
      const zoom = map.getZoom();
      const detailedBounds = city3D && zoom >= 15.5 ? map.getBounds() : null;
      const t = Math.min(1, (now - startTime) / durationMs);
      const polyFeatures = [];
      const pointFeatures = [];

      for (const { bus, from, to, badgeIcon, busType, isTracked } of targets) {
        const current = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
        prevBusPositionsRef.current.set(bus.id, current);
        if (!cityOnDemand || detailedBounds?.contains(current)) {
          polyFeatures.push(...buildLowPoly3DBusFeatures(bus, current));
        }
        const dotColor = isTracked ? '#144538' : (BUS_PALETTE[busType]?.body || '#1D4ED8');
        pointFeatures.push({
          type: 'Feature',
          properties: {
            id: bus.id,
            routeNumber: bus.routeNumber,
            busType,
            isTracked,
            dotColor,
            badgeIcon,
            typeLogo: `bus-type-logo-${busType}`
          },
          geometry: { type: 'Point', coordinates: current }
        });
      }

      map.getSource('live-buses-3d')?.setData({ type: 'FeatureCollection', features: polyFeatures });
      map.getSource('live-buses-points')?.setData({ type: 'FeatureCollection', features: pointFeatures });

      if (t < 1) rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [liveBuses, modeFilter, activeRoute, lastMileOption, trackedBusId, trackingMode, readyMap, city3D, cityOnDemand]);

  // Reset camera padding cleanly when exiting forward-perspective tracking mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map || readyMap !== map || trackingMode) return;
    map.easeTo({ padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 400 });
  }, [trackingMode, readyMap]);

  // Sync static station pins & active routes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || readyMap !== map) return;

    let cancelled = false;
    const showOverviewTransit = !(trackingMode && showDetailedStreets) && !activeRoute && !lastMileOption;
    const showMetro = showOverviewTransit && (modeFilter === 'all' || modeFilter === 'metro');
    const showBus = showOverviewTransit && (modeFilter === 'all' || modeFilter === 'bus');
    const showCycle = showOverviewTransit && (modeFilter === 'all' || modeFilter === 'cycle');

    const metroVis = showMetro ? 'visible' : 'none';
    const busVis = showBus ? 'visible' : 'none';
    map.setLayoutProperty('aqua-line-layer', 'visibility', metroVis);
    map.setLayoutProperty('aqua-line-casing', 'visibility', metroVis);
    map.setLayoutProperty('purple-line-layer', 'visibility', metroVis);
    map.setLayoutProperty('purple-line-casing', 'visibility', metroVis);
    map.setLayoutProperty('bus-lines-layer', 'visibility', busVis);
    map.setLayoutProperty('bus-lines-casing', 'visibility', busVis);

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const addMarker = (coords, className, label, onClick) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `map-pin ${className}`;
      el.title = label;
      el.setAttribute('aria-label', label);
      el.addEventListener('click', () => {
        map.flyTo({ center: coords, zoom: city3D ? CITY_ZOOM : 16, pitch: city3D ? CITY_PITCH : is3D ? 62 : 0, duration: 700 });
        onClick?.();
      });
      const marker = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat(coords).addTo(map);
      markersRef.current.push(marker);
    };

    async function updateActiveRoute() {
      if (lastMileOption) {
        const profile = profileForMode(lastMileOption.id);
        const roadCoords = await fetchRoadRoute(lastMileOption.coords, profile);
        if (cancelled) return;
        map.getSource('active-route')?.setData({
          type: 'FeatureCollection',
          features: [{ type: 'Feature', properties: { color: lastMileOption.color }, geometry: { type: 'LineString', coordinates: roadCoords } }]
        });
        addMarker(roadCoords[0], 'map-pin--aqua', 'Ramwadi Metro Gate 1');
        addMarker(roadCoords[roadCoords.length - 1], 'map-pin--dest', 'EON IT Park');
        const bounds = roadCoords.reduce((b, c) => b.extend(c), new maplibregl.LngLatBounds(roadCoords[0], roadCoords[0]));
        map.fitBounds(bounds, { padding: 34, pitch: is3D ? 58 : 0, duration: 650 });
        return;
      }

      if (activeRoute) {
        const colorMap = { walk: '#144538', aqua: '#0F8B8D', purple: '#6B4C9A', bus: '#1F6F5B', auto: '#D97706', cycle: '#0F6B57' };
        const legsWithCoords = activeRoute.legs.filter((l) => l.coords && l.coords.length >= 2);
        const features = await Promise.all(
          legsWithCoords.map(async (leg) => {
            const profile = leg.mode === 'aqua' || leg.mode === 'purple' ? 'driving' : profileForMode(leg.mode);
            const snapped = await fetchRoadRoute(leg.coords, profile);
            return { type: 'Feature', properties: { color: colorMap[leg.mode] || '#144538' }, geometry: { type: 'LineString', coordinates: snapped } };
          })
        );
        if (cancelled) return;
        map.getSource('active-route')?.setData({ type: 'FeatureCollection', features });
        const allCoords = features.flatMap((f) => f.geometry.coordinates);
        if (allCoords.length >= 2) {
          addMarker(allCoords[0], 'map-pin--origin', 'Origin');
          addMarker(allCoords[allCoords.length - 1], 'map-pin--dest', 'Destination');
          const bounds = allCoords.reduce((b, c) => b.extend(c), new maplibregl.LngLatBounds(allCoords[0], allCoords[0]));
          map.fitBounds(bounds, { padding: 34, pitch: is3D ? 55 : 0, duration: 700 });
        }
        return;
      }

      map.getSource('active-route')?.setData({ type: 'FeatureCollection', features: [] });
      if (showMetro) {
        AQUA_LINE.stations.forEach((st) =>
          addMarker(st.coords, st.interchange ? 'map-pin--interchange' : 'map-pin--aqua', `${st.name} (Aqua Line)`, () =>
            onSelectStop?.({ ...st, type: 'Metro · Aqua Line', color: AQUA_LINE.color })
          )
        );
        PURPLE_LINE.stations.forEach((st) => {
          if (st.interchange) return;
          addMarker(st.coords, 'map-pin--purple', `${st.name} (Purple Line)`, () =>
            onSelectStop?.({ ...st, type: 'Metro · Purple Line', color: PURPLE_LINE.color })
          );
        });
      }
      if (showBus) {
        const trimmed = busRouteFilter.trim();
        BUS_ROUTES.filter((r) => !trimmed || r.number === trimmed).forEach((route) =>
          route.stops.forEach((st) =>
            addMarker(st.coords, 'map-pin--bus', `${st.name} (Bus ${route.number})`, () =>
              onSelectStop?.({ ...st, type: `PMPML Bus ${st.routes.join(', ')}`, color: route.color })
            )
          )
        );
      }
      if (showCycle) {
        CYCLE_DOCKS.forEach((dock) =>
          addMarker(dock.coords, 'map-pin--cycle', `${dock.name} (${dock.bikes} cycles)`, () =>
            onSelectStop?.({ name: dock.name, type: `Shared Cycle · ${dock.bikes} available`, nextMin: 0, color: '#0F6B57' })
          )
        );
      }
    }

    updateActiveRoute();
    return () => {
      cancelled = true;
    };
  }, [modeFilter, busRouteFilter, activeRoute, lastMileOption, readyMap, is3D, onSelectStop, showDetailedStreets, trackingMode, city3D]);

  const toggle3D = () => {
    const next = !is3D;
    const map = mapRef.current;
    if (cityOnDemand) {
      if (!map) return;
      const center = map.getCenter();
      const zoom = map.getZoom();
      if (next) overviewZoomRef.current = zoom;
      nextCameraRef.current = next ?
        { center, zoom: Math.max(zoom, CITY_ZOOM), pitch: CITY_PITCH, bearing: CITY_BEARING } :
        { center, zoom: overviewZoomRef.current ?? 13.4, pitch: 0, bearing: 0 };
      onCity3DChange?.(next);
      return;
    }
    setLegacy3D(next);
    if (!map) return;
    if (next) {
      map.easeTo({ zoom: Math.max(map.getZoom(), 15.6), pitch: 62, bearing: -18, duration: 600 });
    } else {
      map.easeTo({ zoom: Math.min(map.getZoom(), 12.8), pitch: 0, bearing: 0, duration: 500 });
    }
  };

  const recenter = () => {
    const map = mapRef.current;
    if (!map) return;
    if (trackingMode && trackedBusId) {
      setOrbitMode(false);
      setCameraLocked(true);
      return;
    }
    map.flyTo({
      center: userLocation || (lastMileOption ? EON_CORRIDOR : DISTRICT_COURT),
      zoom: city3D ? CITY_ZOOM : is3D ? 15.6 : 12.8,
      pitch: city3D ? CITY_PITCH : is3D ? 60 : 0,
      bearing: city3D ? CITY_BEARING : is3D ? -18 : 0,
      duration: 650
    });
  };

  const showCity = () => {
    const map = mapRef.current;
    if (!map || map !== readyMap) return;
    cameraLockedRef.current = false;
    setCameraLocked(false);
    setOrbitMode(false);
    const center = trackedMotionRef.current?.pose.coords ?? map.getCenter();
    map.easeTo({ center, zoom: CITY_ZOOM, pitch: CITY_PITCH, bearing: CITY_BEARING,
      padding: { top: 38, bottom: 110, left: 0, right: 0 }, duration: 650 });
  };

  return (
    <div className="map-wrap" style={{ height }}>
      <div ref={containerRef} className="map-canvas" />
      {showDetailedStreets && <canvas className="tracking-celestial-canvas" ref={skyRef} aria-hidden="true" />}
      <div className="map-controls">
        <button
          type="button"
          className={`map-ctrl-btn ${orbitMode ? 'map-ctrl-btn--active' : ''}`}
          onClick={() => {
            setOrbitMode((prev) => !prev);
            setCameraLocked(false);
          }}
          title="Toggle 360° one-finger / left-drag orbit & tilt"
        >
          360°
        </button>
        {trackingMode && showDetailedStreets && (
          <button type="button" className="map-ctrl-btn" title="3D city view" aria-label="3D city view" onClick={showCity}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <path d="M12 2.7 21 7.8v8.4l-9 5.1-9-5.1V7.8l9-5.1ZM3 7.8l9 5.1 9-5.1M12 12.9v8.4" />
            </svg>
          </button>
        )}
        {!trackingMode && (
          <button type="button" className={`map-ctrl-btn ${city3D ? 'map-ctrl-btn--active' : ''}`}
            onClick={toggle3D} title={cityOnDemand ? 'Detailed 3D map' : 'Toggle 3D view'}
            aria-pressed={cityOnDemand ? is3D : undefined}>
            {cityOnDemand ? (is3D ? '2D' : '3D') : (is3D ? '3D' : '2D')}
          </button>
        )}
        <button type="button" className="map-ctrl-btn" onClick={() => mapRef.current?.zoomIn()} title="Zoom in">
          +
        </button>
        <button type="button" className="map-ctrl-btn" onClick={() => mapRef.current?.zoomOut()} title="Zoom out">
          −
        </button>
        <button
          type="button"
          className={`map-ctrl-btn ${trackingMode && !cameraLocked ? 'map-ctrl-btn--active' : ''}`}
          onClick={recenter}
          title={trackingMode ? 'Re-lock forward bus view' : 'Recenter map'}
        >
          ◎
        </button>
      </div>
    </div>
  );
}
