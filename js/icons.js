const svg = (body, viewBox = '0 0 48 48') =>
  `<svg viewBox="${viewBox}" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;

const sunCore = `
  <circle cx="24" cy="23" r="7.2" stroke="currentColor" stroke-width="1.55"/>
  <path d="M24 7.5v4.2M24 34.3v4.2M8.5 23h4.2M35.3 23h4.2M13.2 12.2l3 3M31.8 30.8l3 3M34.8 12.2l-3 3M16.2 30.8l-3 3" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" opacity=".82"/>
`;

const cloud = (x = 0, y = 0, scale = 1) => `
  <g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M13.3 32.5h21.1a6.1 6.1 0 0 0 .9-12.1 9.5 9.5 0 0 0-18.1-1.9 6.9 6.9 0 0 0-3.9 14Z" fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
  </g>
`;

export const weatherIcons = {
  clear: svg(sunCore),
  partly: svg(`
    <g opacity=".95">
      <circle cx="19" cy="18" r="6.2" stroke="currentColor" stroke-width="1.5"/>
      <path d="M19 5v3.3M6 18h3.1M30.9 18H34M9.8 8.8l2.3 2.3M26 24.9l2.2 2.2M28.2 8.8 26 11.1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity=".7"/>
    </g>
    ${cloud(4, 8, 0.94)}
  `),
  cloudy: svg(`${cloud(-0.5, 7, 0.98)}<path d="M10.5 39.5h22" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" opacity=".2"/>`),
  drizzle: svg(`${cloud(-0.5, 4, 0.97)}
    <path d="m17 37.8-1.4 3.1M25 37.8l-1.4 3.1M33 37.8l-1.4 3.1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity=".7"/>`),
  rain: svg(`${cloud(-0.5, 3, 0.97)}
    <path d="m16.5 37-2 5M24.5 37l-2 5M32.5 37l-2 5" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" opacity=".82"/>`),
  heavyRain: svg(`${cloud(-0.5, 1, 0.97)}
    <path d="m14.5 35.5-2.7 6.4M22 35.5l-2.7 6.4M29.5 35.5l-2.7 6.4M37 35.5l-2.7 6.4" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"/>`),
  snow: svg(`${cloud(-0.5, 3, 0.97)}
    <path d="M16.5 40h.01M24 43h.01M31.5 40h.01" stroke="currentColor" stroke-width="3.3" stroke-linecap="round"/>
    <path d="m24 36.8.01 7M20.9 38.8l6.2 3.4M20.9 42.2l6.2-3.4" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" opacity=".7"/>`),
  fog: svg(`${cloud(-0.5, 1, 0.97)}
    <path d="M11 36.5h23M15 41h19" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" opacity=".65"/>`),
  storm: svg(`${cloud(-0.5, 1, 0.97)}
    <path d="m25.3 34-5 7h5l-2 5 7.2-8h-5.6l2.8-4h-2.4Z" fill="currentColor" fill-opacity=".15" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>`),
  clearNight: svg(`
    <path d="M31.8 27.6a10.4 10.4 0 0 1-13.2-13.2 10.6 10.6 0 1 0 13.2 13.2Z" fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M33.8 10.2v3.1M32.2 11.8h3.2M15.5 31.2l.01 2.2M14.4 32.3h2.2" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" opacity=".76"/>
    <circle cx="13.4" cy="15.2" r="1.1" fill="currentColor" opacity=".5"/>
  `),
  partlyNight: svg(`
    <path d="M27 20.3a7.3 7.3 0 0 1-9.2-9.2 7.4 7.4 0 1 0 9.2 9.2Z" fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"/>
    <path d="M26.8 8.2v2.5M25.5 9.5h2.6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity=".7"/>
    ${cloud(5, 8, 0.92)}
  `)
};

export const demoIcons = {
  noon: weatherIcons.clear,
  evening: svg(`
    <path d="M32 22a8 8 0 1 1-9.5-11.7A9.2 9.2 0 1 0 32 22Z" fill="currentColor" fill-opacity=".1" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M8 36.5h31" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" opacity=".5"/>
    <path d="M11 32h9M26 32h10" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".25"/>
  `),
  overcast: weatherIcons.cloudy,
  lightRain: weatherIcons.rain,
  heavyRain: weatherIcons.heavyRain
};
