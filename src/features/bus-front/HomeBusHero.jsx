import { useId, useRef, useState } from 'react';
import BusFront from './BusFront';
import { BusCab, useCabSettings } from './BusCab';
import HomeMetroFront, { METRO_DESTINATIONS } from './HomeMetroFront';
import { useWiperClock } from './useWindshield';
import './home-bus-hero.css';

export default function HomeBusHero() {
  const controlsId = useId();
  const trigger = useRef(null);
  const [activeVehicle, setActiveVehicle] = useState(null);
  const [paused, setPaused] = useState(false);
  const [wipers, setWipers] = useState(() => (
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'off' : 'low'
  ));

  const bus = useCabSettings({ initialLighting: 'day', paused });
  const metro = useCabSettings({ initialLighting: 'day', routes: METRO_DESTINATIONS, paused });
  const wiperClock = useWiperClock({
    wipers,
    washCount: bus.artwork.washCount + metro.artwork.washCount,
    paused
  });

  const closeControls = () => {
    setActiveVehicle(null);
    trigger.current?.focus();
  };

  const onKeyDown = (event) => {
    if (event.key === 'Escape' && activeVehicle && !event.defaultPrevented) closeControls();
  };

  const vehicleButton = (vehicle, cab, title) => ({
    'aria-label': title,
    'aria-expanded': activeVehicle === vehicle,
    'aria-controls': controlsId,
    'data-lighting': cab.lighting,
    'data-headlights': cab.headlights,
    'data-rain': cab.rain,
    onClick(event) {
      trigger.current = event.currentTarget;
      setActiveVehicle((current) => current === vehicle ? null : vehicle);
    }
  });

  return (
    <section className="home-bus-hero" data-controls-open={Boolean(activeVehicle)} onKeyDown={onKeyDown}>
      <h1 className="hero-headline">Go easily where you want to</h1>
      <div className="home-bus-scene" data-paused={paused}>
        <button type="button" className="home-vehicle home-metro" {...vehicleButton('metro', metro, 'Pune Metro controls')}>
          <svg className="home-metro-track" viewBox="0 0 118 60" aria-hidden="true" focusable="false">
            <path d="M44 1h30l31 59H13Z" fill="#9aa89c" opacity=".34" />
            <path d="M42 8h34M37 17h44M32 27h54M26 38h66M19 51h80" fill="none"
              stroke="#627067" strokeWidth="4" strokeLinecap="round" />
            <path d="M49 1 28 60M69 1l21 59" fill="none" stroke="#354a43" strokeWidth="4" />
            <path d="M49 1 28 60M69 1l21 59" fill="none" stroke="#d4dbd4" strokeWidth="1.25" />
          </svg>
          <span className="bus-stage-rain" aria-hidden="true" />
          <HomeMetroFront {...metro.artwork} wiperClock={wiperClock} />
        </button>
        <button type="button" className="home-vehicle home-bus" {...vehicleButton('bus', bus, 'PMPML bus controls')}>
          <span className="bus-stage-rain" aria-hidden="true" />
          <BusFront {...bus.artwork} wiperClock={wiperClock} compact />
        </button>
      </div>
      <div className="home-bus-panel" id={controlsId} hidden={!activeVehicle}>
        {activeVehicle && (
          <BusCab cab={activeVehicle === 'metro' ? metro : bus}
            title={activeVehicle === 'metro' ? 'Pune Metro controls' : 'PMPML bus controls'}
            icon={activeVehicle === 'metro' ? 'train' : 'bus'}
            wipers={wipers} onWipersChange={setWipers} onClose={closeControls}
            motion={{ paused, toggle: () => setPaused((value) => !value) }} />
        )}
      </div>
    </section>
  );
}
