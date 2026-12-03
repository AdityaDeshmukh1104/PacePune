import { useEffect, useState } from 'react';
import { loadTrackingWeather, weatherCell } from '../../utils/trackingWeather';

export function useTrackingWeather(coords) {
  const cell = weatherCell(coords);
  const [report, setReport] = useState(null);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const weather = await loadTrackingWeather(cell);
      if (active) setReport({ cell, weather });
    };
    refresh();
    const timer = setInterval(refresh, 3 * 60_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [cell]);

  return report?.cell === cell ? report.weather : null;
}

export default function TrackingWeather({ weather, night }) {
  if (!weather) return null;
  const drops = weather.rain === 'steady' ? 28 : weather.rain ? 15 : 0;
  return (
    <>
      <div className="tracking-weather-effect" data-weather={night ? (weather.rain ? 'night-wet' : 'night') : weather.rain ? 'wet' : 'day'} aria-hidden="true">
        {Array.from({ length: drops }, (_, i) => (
          <i key={i} style={{
            '--drop-x': ((i * 67 + 13) % 103) + '%',
            '--drop-delay': -(i * .139) + 's',
            '--drop-time': (.72 + ((i * 19) % 11) * .073) + 's',
            '--drop-size': (13 + ((i * 7) % 14)) + 'px'
          }} />
        ))}
      </div>
      <a className="tracking-weather-chip" href="https://open-meteo.com/" target="_blank" rel="noreferrer"
        aria-label={weather.condition + ', ' + weather.temperature + ' degrees Celsius. Weather by Open-Meteo.'}>
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.65"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {weather.rain ? <path d="M6 15a4 4 0 1 1 1.5-7.7 5 5 0 0 1 9.4 1.8A3 3 0 1 1 18 15M9 17l-1 3m5-3-1 3m5-3-1 3" /> :
            night ? <path d="M20.6 15A9 9 0 0 1 9 3.4 9 9 0 1 0 20.6 15Z" /> :
              weather.scene === 'day' ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></> :
                <path d="M6 17a4 4 0 1 1 1.5-7.7 5 5 0 0 1 9.4 1.8A3 3 0 1 1 18 17Z" />}
        </svg>
        <span>{weather.temperature}° · {weather.condition}</span>
      </a>
    </>
  );
}
