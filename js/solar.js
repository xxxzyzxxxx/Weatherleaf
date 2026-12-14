const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * Convert an API local timestamp ("2026-11-17T16:45", no offset suffix)
 * plus utc_offset_seconds into an absolute UTC Date.
 */
export function localIsoToUtc(localIso, utcOffsetSeconds) {
  const normalized = String(localIso || '').trim();
  const match = normalized.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!match) {
    return new Date();
  }
  const [, year, month, day, hour, minute, second = '0'] = match;
  return new Date(
    Date.UTC(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(minute),
      Number(second)
    ) - (Number(utcOffsetSeconds) || 0) * 1000
  );
}

/**
 * Approximate solar position using the NOAA fractional-year equations.
 * Accuracy is comfortably within a few tenths of a degree for a visual toy.
 * Azimuth is measured clockwise from true north (N=0, E=90, S=180, W=270).
 */
export function computeSunPosition(latitude, longitude, dateUtc) {
  const date = dateUtc instanceof Date && !Number.isNaN(dateUtc.getTime())
    ? dateUtc
    : new Date();

  const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 1);
  const dayOfYear = Math.floor((date.getTime() - startOfYear) / 86400000) + 1;
  const utcHours =
    date.getUTCHours() +
    date.getUTCMinutes() / 60 +
    date.getUTCSeconds() / 3600;
  const utcMinutes = utcHours * 60;

  const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1 + (utcHours - 12) / 24);
  const equationOfTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  const declination =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const lat = Number(latitude) * DEG;
  const lon = Number(longitude);
  const trueSolarMinutes = utcMinutes + equationOfTime + 4 * lon;
  const hourAngle = (trueSolarMinutes / 4 - 180) * DEG;

  const sinAltitude =
    Math.sin(lat) * Math.sin(declination) +
    Math.cos(lat) * Math.cos(declination) * Math.cos(hourAngle);
  const altitude = Math.asin(clamp(sinAltitude, -1, 1));

  let cosAzimuth =
    (Math.sin(declination) - Math.sin(altitude) * Math.sin(lat)) /
    Math.max(0.000001, Math.cos(altitude) * Math.cos(lat));
  cosAzimuth = clamp(cosAzimuth, -1, 1);
  let azimuth = Math.acos(cosAzimuth);
  if (Math.sin(hourAngle) > 0) {
    azimuth = 2 * Math.PI - azimuth;
  }

  const altitudeDeg = altitude * RAD;
  const azimuthDeg = ((azimuth * RAD) % 360 + 360) % 360;

  // Three.js local frame: +X = east, +Y = up, -Z = north.
  const horizontal = Math.cos(altitude);
  const direction = {
    x: horizontal * Math.sin(azimuth),
    y: Math.sin(altitude),
    z: -horizontal * Math.cos(azimuth)
  };

  const daylight = smoothstep(-7, 5, altitudeDeg);
  const golden = 1 - smoothstep(2, 28, altitudeDeg);

  return {
    altitudeDeg,
    azimuthDeg,
    direction,
    daylight,
    golden,
    solarNoonProximity: smoothstep(15, 60, altitudeDeg)
  };
}

export function smoothstep(edge0, edge1, value) {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function compassDirection(azimuthDeg) {
  const directions = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
  const index = Math.round((((azimuthDeg % 360) + 360) % 360) / 45) % 8;
  return directions[index];
}

export function formatSolarTime(altitudeDeg, azimuthDeg) {
  if (altitudeDeg < 0) {
    return '太阳在地平线下';
  }
  const altitude = Math.max(0, Math.round(altitudeDeg));
  return `太阳 ${compassDirection(azimuthDeg)} · 高度 ${altitude}°`;
}
