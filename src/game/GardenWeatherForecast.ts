import { WeatherType } from '../types';

export interface WeatherForecastEntry {
  hour: number;
  label: string;
  weather: WeatherType;
  symbol: string;
  description: string;
  careHint: string;
}

const WEATHER_META: Record<WeatherType, { symbol: string; description: string; careHint: string }> = {
  snow: { symbol: '❄', description: 'Light snow and a calm, cold canopy.', careHint: 'Check soil moisture before watering.' },
  sunny: { symbol: '☀', description: 'A bright spell with clearer skies.', careHint: 'Moisture may fall a little faster.' },
  windy: { symbol: '〰', description: 'A breezy period with moving branches.', careHint: 'Inspect branch tips after stronger gusts.' },
  frost: { symbol: '✧', description: 'A crisp frost window with sparkling needles.', careHint: 'Avoid overwatering cold soil.' },
};

const TRANSITIONS: Record<WeatherType, WeatherType[]> = {
  snow: ['snow', 'frost', 'windy', 'sunny'],
  sunny: ['sunny', 'windy', 'snow', 'frost'],
  windy: ['windy', 'snow', 'sunny', 'frost'],
  frost: ['frost', 'snow', 'sunny', 'windy'],
};

function stableNoise(seed: number) {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function formatHour(hour: number) {
  const normalized = ((hour % 24) + 24) % 24;
  return `${String(normalized).padStart(2, '0')}:00`;
}

/** A lightweight deterministic outlook that avoids weather flicker. */
export function getGardenWeatherForecast(
  current: WeatherType,
  hour: number,
  treeAge: number,
  count = 3,
): WeatherForecastEntry[] {
  const entries: WeatherForecastEntry[] = [];
  let previous = current;
  const baseHour = Math.floor(hour);
  const safeCount = Math.max(1, Math.min(6, Math.round(count)));
  for (let i = 1; i <= safeCount; i++) {
    const seed = Math.floor(treeAge * 1000) + baseHour * 31 + i * 97;
    const choices = TRANSITIONS[previous];
    const roll = stableNoise(seed);
    const next = choices[Math.floor(roll * choices.length)] ?? previous;
    const meta = WEATHER_META[next];
    const nextHour = (baseHour + i * 3) % 24;
    entries.push({
      hour: nextHour,
      label: formatHour(nextHour),
      weather: next,
      symbol: meta.symbol,
      description: meta.description,
      careHint: meta.careHint,
    });
    previous = next;
  }
  return entries;
}

export function describeWeather(weather: WeatherType) {
  return WEATHER_META[weather];
}
