import { useEffect, useRef } from 'react';

export const WASH_DURATION = 3150;

export function useWiperClock({ wipers, washCount, paused }) {
  const listeners = useRef(new Set());
  const clock = useRef({ phase: 0, washRemaining: 0 });

  useEffect(() => {
    if (washCount) clock.current.washRemaining = WASH_DURATION;
  }, [washCount]);

  useEffect(() => {
    const state = clock.current;
    if (paused || (wipers === 'off' && state.washRemaining <= 0 && state.phase === 0)) return undefined;

    let frame;
    let previousTime;
    const tick = (time) => {
      const delta = previousTime === undefined ? 0 : Math.min(time - previousTime, 60);
      previousTime = time;
      const washing = state.washRemaining > 0;
      state.washRemaining = Math.max(0, state.washRemaining - delta);
      const running = wipers !== 'off' || washing;
      const duration = wipers === 'high' || washing ? 830 : 1550;
      const nextPhase = state.phase + delta / duration;
      state.phase = running ? nextPhase % 1 : Math.min(nextPhase, 1);
      const fraction = (1 - Math.cos(state.phase * Math.PI * 2)) / 2;

      listeners.current.forEach((paint) => paint(fraction));

      if (state.phase === 1) state.phase = 0;
      if (running || state.phase > 0) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [paused, washCount, wipers]);

  return listeners.current;
}

function sweepSector({ x, y, origin, radius, sweep }, fraction) {
  const radians = Math.PI / 180;
  const start = origin * radians;
  const end = (origin + sweep * fraction) * radians;
  const startX = x + radius * Math.cos(start);
  const startY = y + radius * Math.sin(start);
  const endX = x + radius * Math.cos(end);
  const endY = y + radius * Math.sin(end);
  return `M${x} ${y} L${startX} ${startY} A${radius} ${radius} 0 0 ${sweep > 0 ? 1 : 0} ${endX} ${endY}Z`;
}

export function useWindshield(root, blades, { rain, washCount, wiperClock }) {
  const widestSweep = useRef(0);

  useEffect(() => {
    const glass = root.current.querySelector('[data-glass-hit]');
    const trace = root.current.querySelector('[data-swipe-trail]');
    let pointer = null;
    let dragged = false;

    const start = (event) => {
      if (pointer || !event.isPrimary || event.button !== 0) return;
      glass.setPointerCapture(event.pointerId);
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
      dragged = false;
    };

    const move = (event) => {
      if (event.pointerId !== pointer?.id) return;
      if (!dragged && Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) < 6) return;

      const matrix = glass.ownerSVGElement.getScreenCTM();
      if (!matrix) return;
      const inverse = matrix.inverse();
      const coordinates = (x, y) => {
        const point = new DOMPoint(x, y).matrixTransform(inverse);
        return `${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
      };
      const path = trace.getAttribute('d') || '';
      const startPoint = dragged ? '' : ` M${coordinates(pointer.x, pointer.y)}`;
      trace.setAttribute('d', `${path}${startPoint} L${coordinates(event.clientX, event.clientY)}`);
      dragged = true;
    };

    const stop = (event) => {
      if (event.pointerId === pointer?.id) pointer = null;
    };
    const onClick = (event) => {
      if (dragged) event.stopPropagation();
      dragged = false;
    };
    const stopEvents = ['pointerup', 'pointercancel', 'lostpointercapture'];

    glass.addEventListener('pointerdown', start);
    glass.addEventListener('pointermove', move);
    glass.addEventListener('click', onClick);
    stopEvents.forEach((event) => glass.addEventListener(event, stop));
    return () => {
      glass.removeEventListener('pointerdown', start);
      glass.removeEventListener('pointermove', move);
      glass.removeEventListener('click', onClick);
      stopEvents.forEach((event) => glass.removeEventListener(event, stop));
    };
  }, [root]);

  useEffect(() => {
    widestSweep.current = 0;
    root.current.querySelector('[data-wiper-trail]').removeAttribute('d');
    root.current.querySelector('[data-swipe-trail]').removeAttribute('d');
  }, [root, rain, washCount]);

  useEffect(() => {
    const nodes = root.current.querySelectorAll('[data-wiper]');
    const trace = root.current.querySelector('[data-wiper-trail]');
    const paint = (fraction) => {
      blades.forEach(({ x, y, sweep }, index) => {
        nodes[index].setAttribute('transform', `rotate(${sweep * fraction} ${x} ${y})`);
      });
      if (fraction > widestSweep.current) {
        widestSweep.current = fraction;
        trace.setAttribute('d', blades.map((blade) => sweepSector(blade, fraction)).join(' '));
      }
    };

    wiperClock.add(paint);
    return () => wiperClock.delete(paint);
  }, [blades, root, wiperClock]);
}
