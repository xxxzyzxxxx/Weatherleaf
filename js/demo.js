import {
  DEFAULT_PLACE,
  normalizeWeather,
  timezoneOffsetSeconds
} from './weather.js';
import { localIsoToUtc } from './solar.js';

const DEMO_DATE = '2026-03-20';

export const DEMO_PRESETS = [
  {
    id: 'noon',
    label: '晴天正午',
    shortLabel: '正午',
    description: '直射光最强，屋檐阴影清晰',
    time: '12:10',
    weatherCode: 0,
    temperature: 24,
    apparent: 25,
    humidity: 41,
    cloudCover: 8,
    radiation: 840,
    rain: 0,
    windKmh: 7,
    windFromDeg: 148,
    icon: 'noon'
  },
  {
    id: 'evening',
    label: '晴天傍晚',
    shortLabel: '傍晚',
    description: '低角度暖光，影子拉长',
    time: '17:35',
    weatherCode: 0,
    temperature: 18,
    apparent: 17,
    humidity: 52,
    cloudCover: 18,
    radiation: 150,
    rain: 0,
    windKmh: 8,
    windFromDeg: 212,
    icon: 'evening'
  },
  {
    id: 'overcast',
    label: '阴天',
    shortLabel: '阴天',
    description: '直射光被云削弱，阴影变淡',
    time: '14:20',
    weatherCode: 3,
    temperature: 16,
    apparent: 15,
    humidity: 69,
    cloudCover: 95,
    radiation: 78,
    rain: 0,
    windKmh: 11,
    windFromDeg: 232,
    icon: 'overcast'
  },
  {
    id: 'light-rain',
    label: '小雨',
    shortLabel: '小雨',
    description: '稀疏雨滴，石板逐渐变深',
    time: '14:40',
    weatherCode: 61,
    temperature: 14,
    apparent: 13,
    humidity: 84,
    cloudCover: 100,
    radiation: 52,
    rain: 0.9,
    windKmh: 13,
    windFromDeg: 238,
    icon: 'lightRain'
  },
  {
    id: 'heavy-rain',
    label: '大雨',
    shortLabel: '大雨',
    description: '密集雨滴，水花与水洼反光',
    time: '15:00',
    weatherCode: 65,
    temperature: 13,
    apparent: 11,
    humidity: 96,
    cloudCover: 100,
    radiation: 20,
    rain: 9.6,
    windKmh: 26,
    windFromDeg: 252,
    icon: 'heavyRain'
  },
  {
    id: 'snow',
    label: '雪',
    shortLabel: '雪',
    description: '积雪、飘雪与屋檐冰凌',
    time: '09:20',
    weatherCode: 75,
    temperature: -3,
    apparent: -6,
    humidity: 88,
    cloudCover: 100,
    radiation: 70,
    rain: 0,
    snowfall: 2.8,
    windKmh: 9,
    windFromDeg: 318,
    icon: 'snow'
  },
  {
    id: 'thunderstorm',
    label: '雷暴',
    shortLabel: '雷暴',
    description: '暴雨、低云与枝状闪电',
    time: '16:40',
    weatherCode: 95,
    temperature: 18,
    apparent: 17,
    humidity: 92,
    cloudCover: 100,
    radiation: 25,
    rain: 12.4,
    windKmh: 42,
    windFromDeg: 244,
    icon: 'storm'
  }
];

export function getDemoPreset(id) {
  return DEMO_PRESETS.find((preset) => preset.id === id) || DEMO_PRESETS[0];
}

export function createDemoSnapshot(presetId, place = DEFAULT_PLACE) {
  const preset = getDemoPreset(presetId);
  const basePlace = {
    ...DEFAULT_PLACE,
    ...place
  };
  const approxDate = new Date(Date.UTC(2026, 2, 20, 12, 0, 0));
  const offsetSeconds = timezoneOffsetSeconds(basePlace.timezone, approxDate);
  const localIso = `${DEMO_DATE}T${preset.time}:00`;
  const observedAtUtc = localIsoToUtc(localIso, offsetSeconds);
  const conditionLabel = preset.label;

  const raw = {
    latitude: basePlace.latitude,
    longitude: basePlace.longitude,
    timezone: basePlace.timezone || 'auto',
    timezone_abbreviation: basePlace.timezoneAbbr || '演示时区',
    utc_offset_seconds: offsetSeconds,
    current_units: {
      time: 'iso8601',
      temperature_2m: '°C',
      precipitation: 'mm',
      rain: 'mm',
      cloud_cover: '%',
      wind_speed_10m: 'km/h',
      wind_direction_10m: '°',
      shortwave_radiation: 'W/m²'
    },
    current: {
      time: localIso,
      interval: 900,
      temperature_2m: preset.temperature,
      relative_humidity_2m: preset.humidity,
      apparent_temperature: preset.apparent,
      is_day: 1,
      precipitation: preset.rain + (preset.snowfall || 0),
      rain: preset.rain,
      showers: 0,
      snowfall: preset.snowfall || 0,
      weather_code: preset.weatherCode,
      cloud_cover: preset.cloudCover,
      pressure_msl: 1013,
      wind_speed_10m: preset.windKmh,
      wind_direction_10m: preset.windFromDeg,
      wind_gusts_10m: preset.windKmh * 1.45,
      shortwave_radiation: preset.radiation
    }
  };

  const snapshot = normalizeWeather(raw, basePlace, Date.now());
  snapshot.demo = true;
  snapshot.demoId = preset.id;
  snapshot.demoLabel = preset.label;
  snapshot.demoShortLabel = preset.shortLabel;
  snapshot.demoDescription = preset.description;
  snapshot.condition = {
    ...snapshot.condition,
    label: conditionLabel
  };
  snapshot.raw = raw;
  snapshot.observedAtUtc = observedAtUtc;
  snapshot.fetchedAt = Date.now();
  return snapshot;
}
