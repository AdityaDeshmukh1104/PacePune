import { useEffect, useRef, useState } from 'react';
import { WASH_DURATION } from './useWindshield';
import './bus-front.css';

const ROUTES = [
  { number: '165', name: 'EON IT Park', en: 'EON IT PARK', mr: 'ईऑन आयटी पार्क' },
  { number: '2', name: 'Shivajinagar', en: 'SHIVAJINAGAR', mr: 'शिवाजीनगर' },
  { number: '100', name: 'Hinjewadi Phase 3', en: 'HINJEWADI PHASE 3', mr: 'हिंजवडी फेज ३' }
];

const ICONS = {
  bus: <><rect x="5" y="3" width="14" height="16" rx="3" /><path d="M5 12h14M8 19v2m8-2v2M8 15.5h1m6 0h1M9 6h6" /></>,
  light: <><path d="M13 5c4 0 7 3 7 7s-3 7-7 7h-2V5zM3 7l5 1M3 12h5m-5 5 5-1" /></>,
  wiper: <><path d="M3 6a22 22 0 0 1 18 0l-3 13H6L3 6zM10 16l6-6m-7 3 5-5" /></>,
  board: <><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M6 10h.01M6 14h.01M10 10h.01M10 14h.01M14 10h.01M14 14h.01M18 10h.01M18 14h.01" strokeWidth="2.8" /></>,
  sun: <><circle cx="12" cy="12" r="3.5" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5" /></>,
  moon: <path d="M21 13a8.8 8.8 0 0 1-10-10 9 9 0 1 0 10 10Z" />,
  rain: <path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11zm-3 12a3 3 0 0 0 3 3" />,
  wash: <><path d="M3 15h4l3 3m-7-6h5l4 2m1-4 2-2m1 5h3m-5-7V3m6 6 2-1M18 5l1-2" /><path d="M3 15v4h5" /></>,
  hand: <><path d="M9 12V5a1.5 1.5 0 0 1 3 0v5h5a2 2 0 0 1 2 2v3a5 5 0 0 1-5 5h-2a4 4 0 0 1-3-1l-4-4a1.5 1.5 0 0 1 2-2l2 2" /><path d="M4 8H2m3-3L3 4" /></>,
  train: <><rect x="5" y="3" width="14" height="15" rx="4" /><path d="M5 11h14m-10 7-3 3m9-3 3 3M9 14.5h.01m6 0h.01M10 6h4" /></>,
  pause: <path d="M9 5v14m6-14v14" />,
  play: <path d="m8 5 11 7-11 7z" />,
  chevron: <path d="m6 9 6 6 6-6" />
};

export function BusIcon({ name, size = 19 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

function Segments({ label, choices, value, onChange }) {
  return (
    <div className="bus-segments" role="group" aria-label={label}>
      {choices.map(({ id, text, icon }) => (
        <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}>
          {icon && <BusIcon name={icon} size={15} />}
          {text}
        </button>
      ))}
    </div>
  );
}

export function useCabSettings({ initialLighting = 'night', routes = ROUTES, paused = false } = {}) {
  const [headlights, setHeadlights] = useState(true);
  const [lighting, setLighting] = useState(initialLighting);
  const [rain, setRain] = useState(false);
  const [washCount, setWashCount] = useState(0);
  const [washing, setWashing] = useState(false);
  const washRemaining = useRef(0);
  const [routeIndex, setRouteIndex] = useState(0);
  const [language, setLanguage] = useState('auto');
  const [autoLanguage, setAutoLanguage] = useState('en');
  const displayedLanguage = language === 'auto' ? autoLanguage : language;
  const route = routes[routeIndex];

  useEffect(() => {
    if (washCount) washRemaining.current = WASH_DURATION;
  }, [washCount]);

  useEffect(() => {
    if (!washing || paused) return undefined;
    const start = performance.now();
    const timer = setTimeout(() => setWashing(false), washRemaining.current);
    return () => {
      clearTimeout(timer);
      washRemaining.current = Math.max(0, washRemaining.current - (performance.now() - start));
    };
  }, [paused, washCount, washing]);

  useEffect(() => {
    if (language !== 'auto' || paused) return undefined;
    const timer = setInterval(() => setAutoLanguage((current) => current === 'en' ? 'mr' : 'en'), 7000);
    return () => clearInterval(timer);
  }, [language, paused, routeIndex]);

  const wash = () => {
    setWashCount((count) => count + 1);
    setWashing(true);
  };

  const chooseRoute = (index) => {
    setRouteIndex(index);
    setAutoLanguage('en');
  };

  const chooseLanguage = (value) => {
    setLanguage(value);
    setAutoLanguage('en');
  };

  return {
    artwork: { night: lighting === 'night', rain, washCount, route, language: displayedLanguage },
    headlights, lighting, rain, washing, routes, routeIndex, language,
    setHeadlights, setLighting, setRain, wash, chooseRoute, chooseLanguage
  };
}

export function BusCab({
  cab, wipers, onWipersChange, onClose, motion, title = 'Cab controls', icon = 'bus'
}) {
  const {
    headlights, lighting, rain, washing, routes, routeIndex, language,
    setHeadlights, setLighting, setRain, wash, chooseRoute, chooseLanguage
  } = cab;

  return (
    <aside className="bus-console" aria-label={title}>
      <header className="bus-console-header">
        <span className="bus-console-icon"><BusIcon name={icon} size={23} /></span>
        <h2>{title}</h2>
        {onClose && <button type="button" className="bus-console-close" onClick={onClose} aria-label={`Close ${title.toLowerCase()}`}>×</button>}
      </header>
      {motion && (
        <div className="bus-actions fleet-motion">
          <button type="button" onClick={motion.toggle}>
            <BusIcon name={motion.paused ? 'play' : 'pause'} size={16} />
            {motion.paused ? 'Resume both animations' : 'Pause both animations'}
          </button>
        </div>
      )}

      <section className="bus-control-group" aria-labelledby="cab-lighting">
        <div className="bus-control-heading">
          <BusIcon name="light" />
          <h3 id="cab-lighting">Headlights</h3>
          <button className="bus-switch" type="button" role="switch" aria-label="Headlights" aria-checked={headlights} onClick={() => setHeadlights((value) => !value)}>
            <span />
          </button>
        </div>
        <Segments label="Scene lighting" value={lighting} onChange={setLighting}
          choices={[{ id: 'day', text: 'Day', icon: 'sun' }, { id: 'night', text: 'Night', icon: 'moon' }]} />
      </section>

      <section className="bus-control-group" aria-labelledby="cab-wipers">
        <div className="bus-control-heading">
          <BusIcon name="wiper" />
          <h3 id="cab-wipers">{motion ? 'Synced wipers' : 'Windshield wipers'}</h3>
        </div>
        <Segments label="Wiper speed" value={wipers} onChange={onWipersChange}
          choices={[{ id: 'off', text: 'Off' }, { id: 'low', text: 'Low' }, { id: 'high', text: 'High' }]} />
        <div className="bus-actions">
          <button type="button" aria-pressed={rain} onClick={() => setRain((value) => !value)}>
            <BusIcon name="rain" size={16} /> Rain
          </button>
          <button type="button" onClick={wash} className={washing ? 'bus-action-active' : undefined}>
            <BusIcon name="wash" size={16} /> {washing ? 'Washing…' : 'Wash glass'}
          </button>
        </div>
        <span className="bus-sr-only" role="status">{washing ? 'Washer running' : ''}</span>
      </section>

      <section className="bus-control-group bus-control-board" aria-labelledby="cab-board">
        <div className="bus-control-heading">
          <BusIcon name="board" />
          <h3 id="cab-board">Destination board</h3>
        </div>
        <label className="bus-field">
          <span className="bus-sr-only">{icon === 'train' ? 'Metro destination' : 'Bus destination'}</span>
          <select value={routeIndex} onChange={(event) => chooseRoute(Number(event.target.value))}>
            {routes.map(({ id, number, name }, index) => (
              <option key={id ?? number} value={index}>{number ? `${number} · ${name}` : name}</option>
            ))}
          </select>
          <BusIcon name="chevron" size={16} />
        </label>
        <Segments label="Board language" value={language} onChange={chooseLanguage}
          choices={[{ id: 'auto', text: 'Auto' }, { id: 'en', text: 'English' }, { id: 'mr', text: <span lang="mr">मराठी</span> }]} />
        <p className="bus-console-note"><span /> Demo routes · EN / मराठी LED</p>
      </section>
    </aside>
  );
}
