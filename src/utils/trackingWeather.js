const CACHE_MS = 10 * 60_000;
const RETRY_MS = 2 * 60_000;
const cache = new Map();

const skies = {
  day: { sky: '#79b6e8', horizon: '#e9f4ff', light: '#fff0dc', intensity: .61, position: [1.3, 228, 37] },
  cloud: { sky: '#a9bed3', horizon: '#ebf0f6', light: '#e9f3ff', intensity: .32, position: [1.3, 210, 48] },
  wet: { sky: '#7c96b0', horizon: '#d5e3ed', light: '#dcecff', intensity: .32, position: [1.3, 210, 48] },
  night: { sky: '#102744', horizon: '#7594a8', light: '#eee5d4', intensity: .53, position: [1.3, 216, 41] },
  'night-wet': { sky: '#182d45', horizon: '#718994', light: '#d7e1de', intensity: .43, position: [1.3, 216, 44] }
};

export function describeTrackingWeather(current) {
  if (!Number.isFinite(current?.weather_code) || !Number.isFinite(current.temperature_2m)) return null;
  const code = current.weather_code;
  const night = current.is_day === 0;
  const storm = code >= 95;
  const rain = storm || (code >= 51 && code <= 67) || (code >= 80 && code <= 82) ||
    (code <= 3 && current.precipitation > .05);
  const fog = code === 45 || code === 48;
  const cloudy = code >= 2 || current.cloud_cover >= 55;
  const condition = storm ? 'Thunderstorms' : rain ? 'Rain' : fog ? 'Fog' :
    cloudy ? (code === 3 ? 'Overcast' : 'Partly cloudy') : 'Clear';
  const scene = night ? (rain || fog ? 'night-wet' : 'night') :
    rain || fog ? 'wet' : cloudy ? 'cloud' : 'day';
  return {
    condition, scene, cloudCover: current.cloud_cover, temperature: Math.round(current.temperature_2m),
    rain: rain ? (storm || current.precipitation >= 2 ? 'steady' : 'light') : null
  };
}

export function getTrackingAtmosphere(weather, sun) {
  const night = sun ? sun.altitude <= -5 : weather?.scene?.startsWith('night');
  const wet = weather?.rain || weather?.condition === 'Fog';
  const scene = night ? (wet ? 'night-wet' : 'night') :
    wet ? 'wet' : (weather?.cloudCover >= 45 ? 'cloud' : 'day');
  const twilight = sun && sun.altitude > -5 && sun.altitude < 6 && !wet;
  const { sky, horizon, light, intensity, position } = skies[scene];
  const solarLight = sun && !night ? [1.3, sun.azimuth, Math.max(15, 90 - sun.altitude)] : position;
  return {
    sky: {
      'sky-color': twilight ? '#5c86b0' : sky, 'horizon-color': twilight ? '#eeb796' : horizon, 'sky-horizon-blend': .66,
      'fog-color': horizon, 'horizon-fog-blend': .7, 'atmosphere-blend': 0
    },
    light: { anchor: 'map', color: twilight ? '#ffdfbe' : light, intensity, position: solarLight },
    night: Boolean(night)
  };
}

export function weatherCell([lng, lat]) {
  return [lat.toFixed(2), lng.toFixed(2)].join(',');
}

export async function loadTrackingWeather(cell) {
  const now = Date.now();
  const cached = cache.get(cell);
  if (cached && now < cached.expires) return cached.request;

  const [latitude, longitude] = cell.split(',');
  const params = new URLSearchParams({
    latitude, longitude,
    current: 'temperature_2m,is_day,cloud_cover,weather_code,precipitation',
    timezone: 'UTC'
  });
  const entry = { expires: now + CACHE_MS };
  entry.request = fetch('https://api.open-meteo.com/v1/forecast?' + params, { signal: AbortSignal.timeout(6500) })
    .then(async (response) => {
      if (!response.ok) throw new Error('Weather request failed');
      const data = await response.json();
      const weather = describeTrackingWeather(data.current);
      if (!weather) throw new Error('Weather response is incomplete');
      return weather;
    })
    .catch(() => {
      entry.expires = Date.now() + RETRY_MS;
      return null;
    });
  cache.set(cell, entry);
  for (const [key, value] of cache) {
    if (value.expires <= now) cache.delete(key);
  }
  return entry.request;
}
