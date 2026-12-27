import { computeSunPosition, localIsoToUtc, smoothstep } from './solar.js';

export const WEATHER_CACHE_MS = 10 * 60 * 1000;
export const WEATHER_REFRESH_MS = 10 * 60 * 1000;
export const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
export const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
export const API_SOURCE_LABEL = 'Open-Meteo Forecast API';

export const DEFAULT_PLACE = {
  id: 'default-hangzhou',
  name: '杭州',
  admin1: '浙江省',
  admin2: '杭州市',
  country: '中国',
  countryCode: 'CN',
  latitude: 30.246,
  longitude: 120.2108,
  timezone: 'Asia/Shanghai',
  timezoneAbbr: 'GMT+8',
  utcOffsetSeconds: 28800,
  source: 'default'
};

export const QUICK_CITIES = [
  DEFAULT_PLACE,
  {
    id: 'quick-shanghai',
    name: '上海',
    admin1: '上海市',
    country: '中国',
    countryCode: 'CN',
    latitude: 31.22222,
    longitude: 121.45806,
    timezone: 'Asia/Shanghai',
    source: 'quick'
  },
  {
    id: 'quick-beijing',
    name: '北京',
    admin1: '北京市',
    country: '中国',
    countryCode: 'CN',
    latitude: 39.9042,
    longitude: 116.4074,
    timezone: 'Asia/Shanghai',
    source: 'quick'
  },
  {
    id: 'quick-chengdu',
    name: '成都',
    admin1: '四川省',
    country: '中国',
    countryCode: 'CN',
    latitude: 30.5728,
    longitude: 104.0668,
    timezone: 'Asia/Shanghai',
    source: 'quick'
  },
  {
    id: 'quick-london',
    name: '伦敦',
    admin1: '英格兰',
    country: '英国',
    countryCode: 'GB',
    latitude: 51.5072,
    longitude: -0.1276,
    timezone: 'Europe/London',
    source: 'quick'
  },
  {
    id: 'quick-new-york',
    name: '纽约',
    admin1: '纽约州',
    country: '美国',
    countryCode: 'US',
    latitude: 40.7128,
    longitude: -74.006,
    timezone: 'America/New_York',
    source: 'quick'
  },
  {
    id: 'quick-tokyo',
    name: '东京',
    admin1: '东京都',
    country: '日本',
    countryCode: 'JP',
    latitude: 35.6762,
    longitude: 139.6503,
    timezone: 'Asia/Tokyo',
    source: 'quick'
  },
  {
    id: 'quick-sydney',
    name: '悉尼',
    admin1: '新南威尔士州',
    country: '澳大利亚',
    countryCode: 'AU',
    latitude: -33.8688,
    longitude: 151.2093,
    timezone: 'Australia/Sydney',
    source: 'quick'
  }
];

const WEATHER_CODES = {
  0: { label: '晴朗', icon: 'clear', family: 'clear' },
  1: { label: '大致晴朗', icon: 'partly', family: 'clear' },
  2: { label: '局部多云', icon: 'partly', family: 'cloud' },
  3: { label: '阴', icon: 'cloudy', family: 'cloud' },
  45: { label: '有雾', icon: 'fog', family: 'fog' },
  48: { label: '雾凇', icon: 'fog', family: 'fog' },
  51: { label: '毛毛雨', icon: 'drizzle', family: 'rain' },
  53: { label: '细小雨', icon: 'drizzle', family: 'rain' },
  55: { label: '密集毛毛雨', icon: 'rain', family: 'rain' },
  56: { label: '冻毛毛雨', icon: 'drizzle', family: 'rain' },
  57: { label: '强冻毛毛雨', icon: 'rain', family: 'rain' },
  61: { label: '小雨', icon: 'rain', family: 'rain' },
  63: { label: '中雨', icon: 'rain', family: 'rain' },
  65: { label: '大雨', icon: 'heavyRain', family: 'rain' },
  66: { label: '冻雨', icon: 'rain', family: 'rain' },
  67: { label: '强冻雨', icon: 'heavyRain', family: 'rain' },
  71: { label: '小雪', icon: 'snow', family: 'snow' },
  73: { label: '中雪', icon: 'snow', family: 'snow' },
  75: { label: '大雪', icon: 'snow', family: 'snow' },
  77: { label: '米雪', icon: 'snow', family: 'snow' },
  80: { label: '阵雨', icon: 'rain', family: 'rain' },
  81: { label: '强阵雨', icon: 'rain', family: 'rain' },
  82: { label: '暴雨', icon: 'heavyRain', family: 'rain' },
  85: { label: '阵雪', icon: 'snow', family: 'snow' },
  86: { label: '强阵雪', icon: 'snow', family: 'snow' },
  95: { label: '雷暴', icon: 'storm', family: 'storm' },
  96: { label: '雷暴伴冰雹', icon: 'storm', family: 'storm' },
  99: { label: '强雷暴伴冰雹', icon: 'storm', family: 'storm' }
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const toNumber = (value, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};
const toNullableNumber = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const HOURLY_FIELDS = [
  'temperature_2m',
  'relative_humidity_2m',
  'apparent_temperature',
  'is_day',
  'precipitation',
  'rain',
  'showers',
  'snowfall',
  'weather_code',
  'cloud_cover',
  'pressure_msl',
  'wind_speed_10m',
  'wind_direction_10m',
  'wind_gusts_10m',
  'shortwave_radiation'
];

function localClock(value) {
  if (!value) return null;
  const time = String(value).split('T')[1];
  return time ? time.slice(0, 5) : null;
}

function normalizeDaily(raw) {
  const daily = raw?.daily;
  const times = daily?.time;
  if (!Array.isArray(times)) return [];
  return times.map((date, index) => ({
    date,
    sunriseLocal: localClock(daily?.sunrise?.[index]),
    sunsetLocal: localClock(daily?.sunset?.[index])
  }));
}

export function placeKey(place) {
  return `${Number(place.latitude).toFixed(3)},${Number(place.longitude).toFixed(3)}`;
}

export function weatherCondition(code) {
  return WEATHER_CODES[Number(code)] || {
    label: '天气变化中',
    icon: 'cloudy',
    family: 'cloud'
  };
}

function buildHourlySnapshots(raw, baseSnapshot) {
  const hourly = raw?.hourly;
  const times = hourly?.time;
  if (!Array.isArray(times)) return [];

  const at = (field, index, fallback = 0) => toNumber(hourly?.[field]?.[index], fallback);

  return times.map((time, index) => {
    const weatherCode = at('weather_code', index, baseSnapshot.weatherCode);
    const condition = weatherCondition(weatherCode);
    const liquidRain = Math.max(0, at('rain', index) + at('showers', index));
    const snowfall = Math.max(0, at('snowfall', index));
    const precipitation = Math.max(0, at('precipitation', index, liquidRain + snowfall));
    const pressure = toNullableNumber(hourly?.pressure_msl?.[index]);
    const day = String(time).slice(0, 10);
    const dayInfo = (baseSnapshot.daily || []).find((entry) => entry.date === day);
    return {
      ...baseSnapshot,
      sunriseLocal: dayInfo?.sunriseLocal || null,
      sunsetLocal: dayInfo?.sunsetLocal || null,
      observedAtLocal: time,
      observedAtUtc: localIsoToUtc(time, baseSnapshot.utcOffsetSeconds),
      temperatureC: at('temperature_2m', index, baseSnapshot.temperatureC),
      apparentC: at('apparent_temperature', index, baseSnapshot.apparentC),
      humidity: clamp(at('relative_humidity_2m', index, baseSnapshot.humidity), 0, 100),
      weatherCode,
      condition,
      cloudCover: clamp(at('cloud_cover', index, baseSnapshot.cloudCover), 0, 100),
      precipitation,
      liquidRain,
      snowfall,
      isDay: Boolean(hourly?.is_day?.[index]),
      windKmh: Math.max(0, at('wind_speed_10m', index, baseSnapshot.windKmh)),
      windGustKmh: Math.max(0, at('wind_gusts_10m', index, baseSnapshot.windGustKmh)),
      windFromDeg: ((at('wind_direction_10m', index, baseSnapshot.windFromDeg) % 360) + 360) % 360,
      pressureHpa: pressure ?? baseSnapshot.pressureHpa,
      radiationWm2: toNullableNumber(hourly?.shortwave_radiation?.[index]),
      intervalSeconds: 3600,
      forecast: true,
      demo: false,
      stale: false,
      hourly: undefined
    };
  });
}

export function normalizeWeather(raw, place, fetchedAt = Date.now()) {
  const current = raw?.current;
  if (!current) {
    throw new Error('天气接口未返回 current 数据');
  }

  const weatherCode = toNumber(current.weather_code, 0);
  const condition = weatherCondition(weatherCode);
  const liquidRain = Math.max(
    0,
    toNumber(current.rain, 0) + toNumber(current.showers, 0)
  );
  const snowfall = Math.max(0, toNumber(current.snowfall, 0));
  const precipitation = Math.max(0, toNumber(current.precipitation, liquidRain + snowfall));
  const cloudCover = clamp(toNumber(current.cloud_cover, 0), 0, 100);
  const radiation = toNullableNumber(current.shortwave_radiation);
  const utcOffsetSeconds = toNumber(raw.utc_offset_seconds, 0);
  const timezone = raw.timezone || place.timezone || 'auto';
  const localTime = current.time || raw.current_units?.time || '';
  const daily = normalizeDaily(raw);
  const currentDate = localTime.slice(0, 10);
  const currentDay = daily.find((day) => day.date === currentDate) || daily[0] || null;

  const snapshot = {
    place: {
      ...place,
      // Keep the requested coordinates as the stable identity/cache key.
      // Open-Meteo returns its model grid centre in the top-level response.
      gridLatitude: toNullableNumber(raw.latitude),
      gridLongitude: toNullableNumber(raw.longitude),
      timezone,
      timezoneAbbr: raw.timezone_abbreviation || place.timezoneAbbr || '',
      utcOffsetSeconds
    },
    observedAtLocal: localTime,
    observedAtUtc: localIsoToUtc(localTime, utcOffsetSeconds),
    utcOffsetSeconds,
    daily,
    sunriseLocal: currentDay?.sunriseLocal || null,
    sunsetLocal: currentDay?.sunsetLocal || null,
    timezone,
    timezoneAbbr: raw.timezone_abbreviation || '当地时间',
    temperatureC: toNumber(current.temperature_2m, 0),
    apparentC: toNumber(current.apparent_temperature, toNumber(current.temperature_2m, 0)),
    humidity: clamp(toNumber(current.relative_humidity_2m, 0), 0, 100),
    weatherCode,
    condition,
    cloudCover,
    precipitation,
    liquidRain,
    snowfall,
    isDay: Boolean(current.is_day),
    windKmh: Math.max(0, toNumber(current.wind_speed_10m, 0)),
    windGustKmh: Math.max(0, toNumber(current.wind_gusts_10m, 0)),
    windFromDeg: ((toNumber(current.wind_direction_10m, 0) % 360) + 360) % 360,
    pressureHpa: toNullableNumber(current.pressure_msl),
    radiationWm2: radiation,
    radiationUnit: raw.current_units?.shortwave_radiation || 'W/m²',
    intervalSeconds: toNumber(current.interval, 900),
    source: 'open-meteo',
    sourceLabel: API_SOURCE_LABEL,
    fetchedAt,
    demo: false,
    stale: false,
    forecast: false
  };
  snapshot.hourly = buildHourlySnapshots(raw, snapshot);
  return snapshot;
}

export function deriveSceneWeather(snapshot) {
  const sun = computeSunPosition(
    snapshot.place.latitude,
    snapshot.place.longitude,
    snapshot.observedAtUtc
  );

  const cloud = clamp(snapshot.cloudCover / 100, 0, 1);
  const windNorm = clamp(snapshot.windKmh / 45, 0, 1);
  const weatherCode = Number(snapshot.weatherCode);
  const family = snapshot.condition?.family || '';
  const isSnow = family === 'snow' || [71, 73, 75, 77, 85, 86].includes(weatherCode);
  const isStorm = family === 'storm' || [95, 96, 99].includes(weatherCode);
  const snowfall = Math.max(0, snapshot.snowfall || 0);
  const altitude = sun.altitudeDeg;
  const daylight = sun.daylight;

  let directSun = 0;
  let sunSource = 'estimated';
  if (snapshot.radiationWm2 !== null && snapshot.radiationWm2 !== undefined) {
    // Shortwave radiation already includes cloud attenuation. Do not multiply
    // by cloud cover again for the direct beam.
    const normalizedRadiation = clamp(snapshot.radiationWm2 / 680, 0, 1);
    directSun = Math.pow(normalizedRadiation, 0.82);
    sunSource = snapshot.demo ? 'demo' : 'radiation';
  } else {
    const clearSky = Math.pow(Math.max(0, Math.sin((altitude * Math.PI) / 180)), 0.62);
    const cloudAttenuation = 1 - 0.8 * Math.pow(cloud, 1.45);
    directSun = clamp(clearSky * cloudAttenuation, 0, 1);
    sunSource = 'estimated';
  }

  if (altitude <= -1) {
    directSun = 0;
    sunSource = snapshot.demo ? 'demo' : sunSource;
  }

  const snowCodeLevel = {
    71: 0.38,
    73: 0.62,
    75: 0.92,
    77: 0.46,
    85: 0.56,
    86: 0.88,
    95: 0,
    96: 0,
    99: 0
  }[weatherCode] || 0;
  const snowVisual = isSnow
    ? clamp(Math.max(snowCodeLevel, 0.34 + Math.min(0.52, snowfall / 3.2)), 0, 1)
    : 0;
  const snowCoverTarget = isSnow ? clamp(0.28 + snowVisual * 0.78, 0, 1) : 0;
  const snowLevel = snowVisual <= 0.01
    ? 'none'
    : snowVisual < 0.48
      ? 'light'
      : snowVisual < 0.76
        ? 'moderate'
        : 'heavy';
  const stormCodeStrength = { 95: 0.88, 96: 0.94, 99: 1 }[weatherCode] || 0.82;
  const stormVisual = isStorm
    ? clamp(stormCodeStrength + Math.min(0.08, (snapshot.liquidRain || 0) / 120), 0, 1)
    : 0;
  const sunIntensity = clamp((directSun - 0.22) / 0.78, 0, 1) *
    (1 - cloud * 0.22) *
    daylight;
  const rain = isSnow
    ? 0
    : Math.max(0, snapshot.liquidRain || 0, isStorm ? 4.5 : 0);

  const overcastFill = 0.48 + cloud * 0.46;
  const ambient = 0.32 + daylight * (overcastFill + (1 - directSun) * 0.2);
  const nightness = 1 - daylight;

  const warmMix = smoothstep(0.02, 0.48, Math.max(0, Math.sin((altitude * Math.PI) / 180)));
  const sunColor = mixHex('#ff9b4e', '#fff0d3', warmMix);
  const fillColor = mixHex('#aab7ac', '#d9e6ef', daylight);

  const clearSkyTop = '#78a8d4';
  const clearSkyHorizon = '#eee7d8';
  const overcastTop = '#929b9d';
  const overcastHorizon = '#d6d5cd';
  const nightTop = '#0c1a30';
  const nightHorizon = '#2b3c52';
  const goldenHorizon = '#f1bc75';
  const goldenTop = '#8d9dc0';

  const cloudyTop = mixHex(clearSkyTop, overcastTop, cloud * 0.92);
  const cloudyHorizon = mixHex(clearSkyHorizon, overcastHorizon, cloud * 0.92);
  const goldenAmount = sun.golden * daylight * (1 - cloud * 0.42);
  let skyTop = mixHex(cloudyTop, goldenTop, goldenAmount * 0.48);
  let skyHorizon = mixHex(cloudyHorizon, goldenHorizon, goldenAmount * 0.76);
  skyTop = mixHex(nightTop, skyTop, daylight);
  skyHorizon = mixHex(nightHorizon, skyHorizon, daylight);
  if (isStorm) {
    skyTop = mixHex(skyTop, '#303844', 0.72);
    skyHorizon = mixHex(skyHorizon, '#5b5852', 0.62);
  } else if (isSnow) {
    skyTop = mixHex(skyTop, '#abb8c5', 0.26);
    skyHorizon = mixHex(skyHorizon, '#dfe3e3', 0.24);
  }

  const rainVisual = rain <= 0.02
    ? 0
    : clamp(0.16 + 0.84 * Math.pow(clamp(rain / 10, 0, 1), 0.46), 0, 1);
  const wetnessTarget = rain <= 0.02
    ? 0
    : clamp(0.18 + 0.82 * Math.pow(clamp(rain / 7, 0, 1), 0.55), 0, 1);
  const rainLevel = rain <= 0.02
    ? 'none'
    : rain < 1
      ? 'light'
      : rain < 4
        ? 'moderate'
        : 'heavy';

  const windDirection = ((snapshot.windFromDeg + 180) % 360) * (Math.PI / 180);
  const lampGlow = clamp(0.14 + nightness * 1.25 + (1 - directSun) * 0.34, 0, 1.7);

  // Shortwave radiation is a horizontal irradiance value. Compensating a
  // little for a low sun keeps golden-hour vertical surfaces readable instead
  // of multiplying the grazing angle attenuation twice.
  const sunSine = Math.max(0.025, Math.sin((altitude * Math.PI) / 180));
  const lowSunCompensation = 1 / Math.max(0.34, Math.sqrt(sunSine));
  const keyLight = altitude <= -1 ? 0 : clamp(directSun * 5.8 * lowSunCompensation, 0, 8.2);

  return {
    ...snapshot,
    sun,
    sunAltitudeDeg: altitude,
    sunAzimuthDeg: sun.azimuthDeg,
    sunDirection: sun.direction,
    daylight,
    nightness,
    cloud,
    directSun,
    keyLight,
    sunSource,
    sunColor,
    fillColor,
    ambient,
    skyTop,
    skyHorizon,
    fogColor: skyHorizon,
    starOpacity: clamp((nightness - 0.42) / 0.58, 0, 1) * 0.9,
    cloudOpacity: clamp(0.22 + cloud * 0.72, 0, 0.94),
    cloudBrightness: clamp(0.62 + directSun * 0.3 - cloud * 0.05, 0.35, 0.95),
    rain,
    rainVisual,
    rainLevel,
    wetnessTarget,
    snow: snowfall,
    snowVisual,
    snowCoverTarget,
    snowLevel,
    stormVisual,
    sunIntensity,
    lightning: isStorm,
    windNorm,
    windDirection,
    windX: -Math.sin((snapshot.windFromDeg * Math.PI) / 180),
    windZ: Math.cos((snapshot.windFromDeg * Math.PI) / 180),
    treeSway: 0.006 + windNorm * 0.055,
    lampGlow,
    shadowSoftness: 1.3 + (1 - directSun) * 4.8,
    sunDiscOpacity: clamp((directSun - 0.12) * 1.4, 0, 0.92) * daylight,
    exposure: 1.0
  };
}

export function mixHex(a, b, amount) {
  const t = clamp(amount, 0, 1);
  const ar = parseInt(a.slice(1, 3), 16);
  const ag = parseInt(a.slice(3, 5), 16);
  const ab = parseInt(a.slice(5, 7), 16);
  const br = parseInt(b.slice(1, 3), 16);
  const bg = parseInt(b.slice(3, 5), 16);
  const bb = parseInt(b.slice(5, 7), 16);
  const toHex = (n) => Math.round(n).toString(16).padStart(2, '0');
  return `#${toHex(ar + (br - ar) * t)}${toHex(ag + (bg - ag) * t)}${toHex(ab + (bb - ab) * t)}`;
}

export function formatWind(snapshot) {
  const labels = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
  const normalized = ((snapshot.windFromDeg % 360) + 360) % 360;
  const index = Math.round(normalized / 45) % 8;
  return `${labels[index]}风 ${Math.round(snapshot.windKmh)} km/h`;
}

export function formatRainAmount(rain) {
  if (!rain || rain <= 0.02) return '无';
  if (rain < 0.1) return '微量';
  return `${rain < 10 ? rain.toFixed(1) : Math.round(rain)} mm`;
}

export function formatSnowAmount(snowfall) {
  if (!snowfall || snowfall <= 0.01) return '无';
  if (snowfall < 0.1) return '微量';
  return `${snowfall < 10 ? snowfall.toFixed(1) : Math.round(snowfall)} cm`;
}

export function formatObservedTime(snapshot) {
  if (!snapshot?.observedAtLocal) return '时间未知';
  const [, time = ''] = snapshot.observedAtLocal.split('T');
  return time.slice(0, 5) || '时间未知';
}

export function formatLocalDate(snapshot) {
  if (!snapshot?.observedAtLocal) return '';
  const [date = ''] = snapshot.observedAtLocal.split('T');
  const [year, month, day] = date.split('-');
  if (!year) return '';
  return `${Number(month)}月${Number(day)}日`;
}

export function formatTimezoneOffset(offsetSeconds) {
  const offsetMinutes = Math.round(Number(offsetSeconds) / 60);
  const sign = offsetMinutes >= 0 ? '+' : '−';
  const absolute = Math.abs(offsetMinutes);
  const hours = Math.floor(absolute / 60);
  const minutes = absolute % 60;
  return `UTC${sign}${hours}${minutes ? `:${String(minutes).padStart(2, '0')}` : ''}`;
}

export function formatPlaceRegion(place) {
  if (!place) return '';
  if (place.source === 'geolocation') {
    const latitude = Number(place.latitude);
    const longitude = Number(place.longitude);
    const latLabel = `${Math.abs(latitude).toFixed(2)}°${latitude >= 0 ? 'N' : 'S'}`;
    const lonLabel = `${Math.abs(longitude).toFixed(2)}°${longitude >= 0 ? 'E' : 'W'}`;
    return `浏览器定位 · ${latLabel}, ${lonLabel}`;
  }
  const city = place.admin2 === place.name + '市' ? '' : place.admin2;
  const pieces = [place.country, place.admin1, city].filter(Boolean);
  return [...new Set(pieces)].join(' · ') || place.timezone || '';
}

function buildForecastUrl(place) {
  const params = new URLSearchParams({
    latitude: Number(place.latitude).toFixed(4),
    longitude: Number(place.longitude).toFixed(4),
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'is_day',
      'precipitation',
      'rain',
      'showers',
      'snowfall',
      'weather_code',
      'cloud_cover',
      'pressure_msl',
      'wind_speed_10m',
      'wind_direction_10m',
      'wind_gusts_10m',
      'shortwave_radiation'
    ].join(','),
    hourly: HOURLY_FIELDS.join(','),
    daily: 'sunrise,sunset',
    timezone: 'auto',
    forecast_days: '2',
    temperature_unit: 'celsius',
    wind_speed_unit: 'kmh',
    precipitation_unit: 'mm'
  });
  return `${FORECAST_URL}?${params.toString()}`;
}

async function fetchJson(url, { signal, timeoutMs = 15000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const abortFromOutside = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', abortFromOutside, { once: true });
  }
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
      cache: 'no-store'
    });
    if (!response.ok) {
      throw new Error(`接口返回 HTTP ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    if (error?.name === 'AbortError') {
      const timeoutError = new Error('请求超时');
      timeoutError.name = 'TimeoutError';
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', abortFromOutside);
  }
}

const STORAGE_KEY = 'yifang-weather-cache-v1';
const STORAGE_LIMIT = 8;

function reviveSnapshot(record) {
  if (!record?.snapshot?.place) return null;
  const snapshot = record.snapshot;
  const observed = new Date(snapshot.observedAtUtc);
  if (Number.isNaN(observed.getTime())) return null;
  return {
    ...snapshot,
    observedAtUtc: observed,
    fetchedAt: Number(record.fetchedAt) || Number(snapshot.fetchedAt) || Date.now(),
    stale: true
  };
}

function serializeSnapshot(snapshot) {
  const { raw, hourly, ...rest } = snapshot;
  return {
    ...rest,
    observedAtUtc: snapshot.observedAtUtc instanceof Date
      ? snapshot.observedAtUtc.toISOString()
      : snapshot.observedAtUtc
  };
}

export class WeatherService {
  constructor() {
    this.cache = new Map();
    this.geocodeCache = new Map();
    this._restoreCache();
  }

  _restoreCache() {
    try {
      const stored = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) || '[]');
      if (!Array.isArray(stored)) return;
      stored.slice(0, STORAGE_LIMIT).forEach((record) => {
        const snapshot = reviveSnapshot(record);
        if (!snapshot) return;
        this.cache.set(placeKey(snapshot.place), {
          snapshot,
          fetchedAt: snapshot.fetchedAt
        });
      });
    } catch {
      // Private mode or unavailable storage simply disables offline caching.
    }
  }

  _persistCache() {
    try {
      const records = [...this.cache.values()]
        .sort((a, b) => b.fetchedAt - a.fetchedAt)
        .slice(0, STORAGE_LIMIT)
        .map(({ snapshot, fetchedAt }) => ({
          fetchedAt,
          snapshot: serializeSnapshot(snapshot)
        }));
      globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch {
      // Quota or privacy restrictions must never break live weather.
    }
  }

  getCached(place) {
    return this.cache.get(placeKey(place));
  }

  async loadWeather(place, { force = false, signal } = {}) {
    const key = placeKey(place);
    const cached = this.cache.get(key);
    const age = cached ? Date.now() - cached.fetchedAt : Infinity;

    if (!force && cached && age < WEATHER_CACHE_MS) {
      return {
        snapshot: { ...cached.snapshot, stale: false },
        fromCache: true,
        cacheAgeMs: age,
        error: null
      };
    }

    try {
      const raw = await fetchJson(buildForecastUrl(place), { signal });
      const snapshot = normalizeWeather(raw, place, Date.now());
      snapshot.raw = raw;
      this.cache.set(key, {
        snapshot,
        fetchedAt: snapshot.fetchedAt
      });
      this._persistCache();
      return {
        snapshot,
        fromCache: false,
        cacheAgeMs: 0,
        error: null
      };
    } catch (error) {
      if (cached) {
        return {
          snapshot: { ...cached.snapshot, stale: true },
          fromCache: true,
          cacheAgeMs: age,
          error
        };
      }
      throw error;
    }
  }

  async searchCities(query, { signal } = {}) {
    const normalized = String(query || '').trim();
    if (!normalized) return [];
    const key = normalized.toLocaleLowerCase('zh-CN');
    if (this.geocodeCache.has(key)) {
      return this.geocodeCache.get(key);
    }

    if (location.hostname.endsWith('.github.io')) {
      const quick = QUICK_CITIES.filter(city => city.name === normalized);
      if (quick.length) return quick;
    } else {
      const { searchLocalCities } = await import('./city-search.js');
      const local = searchLocalCities(normalized);
      if (local.length) return local;
    }

    const params = new URLSearchParams({
      name: normalized,
      count: '8',
      language: 'zh',
      format: 'json'
    });
    const data = await fetchJson(`${GEOCODING_URL}?${params.toString()}`, { signal, timeoutMs: 12000 });
    const results = Array.isArray(data?.results) ? data.results : [];
    const mapped = results
      .filter((item) => Number.isFinite(Number(item.latitude)) && Number.isFinite(Number(item.longitude)))
      .map((item) => ({
        id: item.id,
        name: item.name,
        admin1: item.admin1 || '',
        admin2: item.admin2 || '',
        country: item.country || '',
        countryCode: item.country_code || '',
        latitude: Number(item.latitude),
        longitude: Number(item.longitude),
        elevation: item.elevation,
        timezone: item.timezone || 'auto',
        population: item.population,
        source: 'geocoding'
      }));
    if (mapped.length) this.geocodeCache.set(key, mapped);
    return mapped;
  }
}

export function timezoneOffsetSeconds(timeZone, date = new Date()) {
  if (!timeZone || timeZone === 'auto') {
    return -date.getTimezoneOffset() * 60;
  }
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    const parts = formatter.formatToParts(date);
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const asUtc = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour === '24' ? 0 : values.hour),
      Number(values.minute),
      Number(values.second)
    );
    return Math.round((asUtc - date.getTime()) / 1000);
  } catch {
    return -date.getTimezoneOffset() * 60;
  }
}
