import { locations } from './cn-locations.js';

const zones = { CN: 'Asia/Shanghai', TW: 'Asia/Taipei', HK: 'Asia/Hong_Kong', MO: 'Asia/Macau' };
const compact = (text) => text.normalize('NFKC').toLowerCase().replace(/[\s'’·-]/g, '');
const shortName = (name) => name.length > 2
  ? name.replace(/(?:特别行政区|壮族自治区|维吾尔自治区|回族自治区|自治区|自治州|地区|省|市|区|县)$/, '')
  : name;

// Keep the complete name as well. The final character is part of names like 丰县.
const byName = new Map();
const places = [];
for (const [id, name, alias, admin1, admin2, latitude, longitude, countryCode] of locations) {
  const province = shortName(admin1);
  const prefecture = shortName(admin2);
  const isCity = name === prefecture || name === province;
  const place = {
    id: 'cn-' + id, name, admin1, admin2, latitude, longitude, countryCode,
    country: '中国', timezone: zones[countryCode], source: 'city-index'
  };
  places.push(place);
  const prefixes = new Set(['', province, admin1, prefecture, admin2]);
  if (province !== prefecture) {
    for (const p of [province, admin1]) {
      for (const c of [prefecture, admin2]) prefixes.add(p + c);
    }
  }
  const entry = { place, prefixes, isCity };
  for (const key of new Set([name, shortName(name), compact(alias)])) {
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push(entry);
  }
}

// Approximate the prefecture from its nearest city or district centre.
export function nearbyCity({ latitude, longitude }) {
  const longitudeScale = Math.cos(latitude * Math.PI / 180);
  let nearest = null;
  let distance = 65;
  for (const place of places) {
    const km = 111.2 * Math.hypot(latitude - place.latitude, (longitude - place.longitude) * longitudeScale);
    if (km < distance) {
      distance = km;
      nearest = place;
    }
  }
  const name = nearest ? shortName(nearest.admin2) : '当前位置';
  return {
    id: 'auto-' + latitude + '-' + longitude, name, latitude, longitude, source: 'auto-city',
    admin1: nearest?.admin1 || '', admin2: nearest?.admin2 || '',
    country: nearest?.country || '', countryCode: nearest?.countryCode || '',
    timezone: nearest?.timezone || 'auto'
  };
}

export function searchLocalCities(query) {
  const text = compact(query).replace(/^中国(?=.{2})/, '');
  const matches = new Map();
  for (const variant of new Set([text, shortName(text)])) {
    for (let i = 0; i < variant.length; i++) {
      const entries = byName.get(variant.slice(i));
      if (!entries) continue;
      for (const { place, prefixes, isCity } of entries) {
        if (!prefixes.has(variant.slice(0, i)) || matches.has(place.id)) continue;
        const cityFirst = !/[区县]$/.test(text);
        const score = (text === place.name ? 8 : 0) + (cityFirst === isCity ? 4 : 0)
          + (place.admin2 === '杭州市' ? 2 : 0) + (place.admin1 === '浙江省' ? 1 : 0);
        matches.set(place.id, { place, score });
      }
    }
  }
  return [...matches.values()].sort((a, b) => b.score - a.score).map(({ place }) => place);
}
