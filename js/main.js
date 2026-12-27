import { weatherIcons } from './icons.js';
import {
  DEFAULT_PLACE,
  QUICK_CITIES,
  WEATHER_REFRESH_MS,
  WeatherService,
  deriveSceneWeather,
  formatLocalDate,
  formatObservedTime,
  formatPlaceRegion,
  formatRainAmount,
  formatSnowAmount,
  formatTimezoneOffset,
  formatWind,
  placeKey,
  timezoneOffsetSeconds
} from './weather.js';
import { DEMO_PRESETS, createDemoSnapshot, getDemoPreset } from './demo.js';
import { formatSolarTime } from './solar.js';

const dom = {
  scene: document.getElementById('scene'),
  appUI: document.getElementById('appUI'),
  headerCity: document.getElementById('headerCity'),
  headerRegion: document.getElementById('headerRegion'),
  cityButton: document.getElementById('cityButton'),
  seasonButton: document.getElementById('seasonButton'),
  seasonDialog: document.getElementById('seasonDialog'),
  seasonBackdrop: document.getElementById('seasonBackdrop'),
  locateButton: document.getElementById('locateButton'),
  demoButton: document.getElementById('demoButton'),
  demoBanner: document.getElementById('demoBanner'),
  demoBannerName: document.getElementById('demoBannerName'),
  returnLiveButton: document.getElementById('returnLiveButton'),
  weatherPanel: document.getElementById('weatherPanel'),
  statusPill: document.getElementById('statusPill'),
  statusText: document.getElementById('statusText'),
  localTime: document.getElementById('localTime'),
  infoButton: document.getElementById('infoButton'),
  placeName: document.getElementById('placeName'),
  placeRegion: document.getElementById('placeRegion'),
  temperature: document.getElementById('temperature'),
  conditionIcon: document.getElementById('conditionIcon'),
  conditionLabel: document.getElementById('conditionLabel'),
  conditionSub: document.getElementById('conditionSub'),
  metricFeels: document.getElementById('metricFeels'),
  metricWind: document.getElementById('metricWind'),
  metricWindLabel: document.getElementById('metricWindLabel'),
  metricRain: document.getElementById('metricRain'),
  metricRainLabel: document.getElementById('metricRainLabel'),
  metricCloud: document.getElementById('metricCloud'),
  sourceName: document.getElementById('sourceName'),
  dataTime: document.getElementById('dataTime'),
  sunLine: document.getElementById('sunLine'),
  sunSource: document.getElementById('sunSource'),
  sunTimes: document.getElementById('sunTimes'),
  sunriseTime: document.getElementById('sunriseTime'),
  sunsetTime: document.getElementById('sunsetTime'),
  staleNote: document.getElementById('staleNote'),
  favoriteCurrentButton: document.getElementById('favoriteCurrentButton'),
  favoriteCycleButton: document.getElementById('favoriteCycleButton'),
  forecastTimeline: document.getElementById('forecastTimeline'),
  timelineBadge: document.getElementById('timelineBadge'),
  timelinePlayButton: document.getElementById('timelinePlayButton'),
  timelineNowButton: document.getElementById('timelineNowButton'),
  timelineRange: document.getElementById('timelineRange'),
  timelineTicks: document.getElementById('timelineTicks'),
  timelineClock: document.getElementById('timelineClock'),
  timelineDate: document.getElementById('timelineDate'),
  timelineIcon: document.getElementById('timelineIcon'),
  timelineWeather: document.getElementById('timelineWeather'),
  captionWeather: document.getElementById('captionWeather'),
  captionQuality: document.getElementById('captionQuality'),
  loadingVeil: document.getElementById('loadingVeil'),
  loadingTitle: document.getElementById('loadingTitle'),
  loadingSub: document.getElementById('loadingSub'),
  errorVeil: document.getElementById('errorVeil'),
  errorTitle: document.getElementById('errorTitle'),
  errorText: document.getElementById('errorText'),
  retryButton: document.getElementById('retryButton'),
  errorDemoButton: document.getElementById('errorDemoButton'),
  searchBackdrop: document.getElementById('searchBackdrop'),
  searchDialog: document.getElementById('searchDialog'),
  searchClose: document.getElementById('searchClose'),
  searchForm: document.getElementById('searchForm'),
  searchInput: document.getElementById('searchInput'),
  searchResults: document.getElementById('searchResults'),
  quickCities: document.getElementById('quickCities'),
  demoBackdrop: document.getElementById('demoBackdrop'),
  demoDialog: document.getElementById('demoDialog'),
  demoClose: document.getElementById('demoClose'),
  demoGrid: document.getElementById('demoGrid'),
  demoReturnInline: document.getElementById('demoReturnInline'),
  infoBackdrop: document.getElementById('infoBackdrop'),
  infoDialog: document.getElementById('infoDialog'),
  infoClose: document.getElementById('infoClose'),
  toastStack: document.getElementById('toastStack')
};

const service = new WeatherService();
const params = new URLSearchParams(window.location.search);
const startDemoId = params.get('demo');
const startImmersive = params.get('hud') === '0';
const startQuality = params.get('quality');
const companionMode = params.get('companion') === '1';
const LOCATION_REFRESH_MS = 5 * 60 * 1000;

const state = {
  place: DEFAULT_PLACE,
  snapshot: null,
  sceneParams: null,
  livePlace: DEFAULT_PLACE,
  liveSnapshot: null,
  followLocation: false,
  locationStatus: '',
  lastLocationCheck: 0,
  demoId: null,
  favorites: [],
  timelineHours: [],
  timelineOffset: 0,
  timelinePlaying: false,
  timelineTimer: null,
  busy: false,
  requestId: 0,
  searchRequestId: 0,
  searchController: null,
  searchTimer: null,
  lastLiveAttempt: 0,
  startupError: null
};

let scene = null;
let clockTimer = null;
let refreshTimer = null;
let lastFocusedElement = null;

const FAVORITES_KEY = 'yifang-favorite-cities-v1';
const MAX_FAVORITES = 8;
state.favorites = readFavorites();

function favoritePlace(place) {
  if (!place || !Number.isFinite(Number(place.latitude)) || !Number.isFinite(Number(place.longitude))) {
    return null;
  }
  return {
    id: place.id || `favorite-${Number(place.latitude).toFixed(4)}-${Number(place.longitude).toFixed(4)}`,
    name: place.name || '未命名地点',
    admin1: place.admin1 || '',
    admin2: place.admin2 || '',
    country: place.country || '',
    countryCode: place.countryCode || '',
    latitude: Number(place.latitude),
    longitude: Number(place.longitude),
    timezone: place.timezone || 'auto',
    timezoneAbbr: place.timezoneAbbr || '',
    utcOffsetSeconds: Number(place.utcOffsetSeconds) || 0,
    source: 'favorite'
  };
}

function readFavorites() {
  try {
    const stored = JSON.parse(globalThis.localStorage?.getItem(FAVORITES_KEY) || '[]');
    if (!Array.isArray(stored)) return [];
    const result = [];
    const seen = new Set();
    for (const item of stored) {
      const place = favoritePlace(item);
      if (!place) continue;
      const key = placeKey(place);
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(place);
      if (result.length >= MAX_FAVORITES) break;
    }
    return result;
  } catch {
    return [];
  }
}

function saveFavorites() {
  try {
    globalThis.localStorage?.setItem(FAVORITES_KEY, JSON.stringify(state.favorites));
  } catch {
    // Private mode or full storage should not block the rest of the app.
  }
}

function isCurrentFavorite() {
  const place = state.snapshot?.place;
  if (!place) return false;
  const key = placeKey(place);
  return state.favorites.some((favorite) => placeKey(favorite) === key);
}

function updateFavoriteButton() {
  const active = isCurrentFavorite();
  dom.favoriteCurrentButton.classList.toggle('is-active', active);
  dom.favoriteCurrentButton.setAttribute('aria-pressed', String(active));
  dom.favoriteCurrentButton.setAttribute('aria-label', active ? '取消收藏当前城市' : '收藏当前城市');
  dom.favoriteCurrentButton.title = active ? '取消收藏当前城市' : '收藏当前城市';
  dom.favoriteCycleButton.hidden = state.favorites.length < 2;
}

function addFavorite(place) {
  const favorite = favoritePlace(place);
  if (!favorite) return false;
  const key = placeKey(favorite);
  if (state.favorites.some((item) => placeKey(item) === key)) return false;
  if (state.favorites.length >= MAX_FAVORITES) {
    showToast(`最多收藏 ${MAX_FAVORITES} 个城市。`, { error: true });
    return false;
  }
  state.favorites.push(favorite);
  saveFavorites();
  updateFavoriteButton();
  showToast(`已收藏 ${favorite.name}`);
  return true;
}

function removeFavorite(key, { silent = false } = {}) {
  const removed = state.favorites.find((item) => placeKey(item) === key);
  state.favorites = state.favorites.filter((item) => placeKey(item) !== key);
  saveFavorites();
  updateFavoriteButton();
  if (!silent && removed) showToast(`已取消收藏 ${removed.name}`);
}

function cycleFavoriteCity() {
  if (state.favorites.length < 2) return;
  const currentKey = state.snapshot?.place ? placeKey(state.snapshot.place) : '';
  const index = state.favorites.findIndex((item) => placeKey(item) === currentKey);
  const next = state.favorites[(index + 1) % state.favorites.length];
  if (!next) return;
  closeDialogs();
  switchCity(next);
}

function toggleCurrentFavorite() {
  const place = state.snapshot?.place;
  if (!place) return;
  if (isCurrentFavorite()) {
    removeFavorite(placeKey(place));
  } else {
    addFavorite(place);
  }
}

function formatLocalClock(date, timeZone) {
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(date);
  } catch {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }
}

function friendlyError(error) {
  const raw = String(error?.message || error || '').trim();
  if (error?.name === 'TimeoutError' || /超时|timeout/i.test(raw)) return '请求超时';
  if (/failed to fetch|networkerror|network request failed|load failed|err_/i.test(raw)) {
    return '网络连接失败';
  }
  if (!raw) return '网络请求失败';
  return raw;
}

function isStale(snapshot) {
  return Boolean(snapshot?.stale) || (snapshot && Date.now() - snapshot.fetchedAt > 28 * 60 * 1000);
}

function updateClock() {
  if (!state.snapshot) return;
  if (state.snapshot.demo) {
    dom.localTime.textContent = `演示 ${formatObservedTime(state.snapshot)}`;
    return;
  }
  if (state.snapshot.forecast) {
    dom.localTime.textContent = `预报 ${formatObservedTime(state.snapshot)}`;
    return;
  }
  const timezone = state.snapshot.place?.timezone;
  dom.localTime.textContent = `当地 ${formatLocalClock(new Date(), timezone)}`;
}

function buildTimelineHours(baseSnapshot) {
  if (!baseSnapshot) return [];
  const hourly = Array.isArray(baseSnapshot.hourly) ? baseSnapshot.hourly : [];
  const currentStamp = String(baseSnapshot.observedAtLocal || '').slice(0, 13);
  let start = 0;
  if (currentStamp) {
    const nextIndex = hourly.findIndex(
      (hour) => String(hour.observedAtLocal || '').slice(0, 13) > currentStamp
    );
    if (nextIndex >= 0) start = nextIndex;
  }
  return [baseSnapshot, ...hourly.slice(start, start + 24)].slice(0, 25);
}

function timelineDayLabel(snapshot) {
  const baseDate = state.timelineHours[0]?.observedAtLocal?.slice(0, 10);
  const date = snapshot?.observedAtLocal?.slice(0, 10);
  if (!baseDate || !date) return formatLocalDate(snapshot);
  const difference = Math.round(
    (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${baseDate}T00:00:00Z`)) / 86400000
  );
  if (difference === 0) return `今天 · ${formatLocalDate(snapshot)}`;
  if (difference === 1) return `明天 · ${formatLocalDate(snapshot)}`;
  if (difference === 2) return `后天 · ${formatLocalDate(snapshot)}`;
  return formatLocalDate(snapshot);
}

function timelineTimeLabel(snapshot, index) {
  if (index === 0) return '现在';
  return formatObservedTime(snapshot);
}

function stopTimelinePlayback() {
  if (state.timelineTimer) {
    clearInterval(state.timelineTimer);
    state.timelineTimer = null;
  }
  state.timelinePlaying = false;
  dom.timelinePlayButton.classList.remove('is-playing');
  dom.timelinePlayButton.setAttribute('aria-label', '播放 24 小时预报');
}

function updateTimelineUI() {
  const hours = state.timelineHours || [];
  const available = hours.length > 1 && !state.demoId && !state.snapshot?.demo;
  dom.forecastTimeline.hidden = !available;
  document.body.classList.toggle('has-timeline', available);

  if (!available) {
    if (state.timelineTimer) stopTimelinePlayback();
    return;
  }

  const max = hours.length - 1;
  const offset = Math.max(0, Math.min(state.timelineOffset, max));
  state.timelineOffset = offset;
  const snapshot = hours[offset];
  const condition = snapshot.condition || { label: '天气未知', icon: 'cloudy' };
  const forecast = offset > 0;
  let iconName = condition.icon;
  if (state.sceneParams?.nightness > 0.72) {
    if (iconName === 'clear') iconName = 'clearNight';
    if (iconName === 'partly') iconName = 'partlyNight';
  }

  dom.timelineBadge.textContent = forecast ? '预报' : '现在';
  dom.timelineBadge.classList.toggle('is-forecast', forecast);
  dom.timelineClock.textContent = timelineTimeLabel(snapshot, offset);
  dom.timelineDate.textContent = timelineDayLabel(snapshot);
  dom.timelineIcon.innerHTML = weatherIcons[iconName] || weatherIcons.cloudy;
  dom.timelineWeather.textContent = `${condition.label} · ${Math.round(snapshot.temperatureC)}°`;

  dom.timelineRange.max = String(max);
  dom.timelineRange.value = String(offset);
  dom.timelineRange.style.setProperty('--timeline-progress', `${max ? (offset / max) * 100 : 0}%`);
  dom.timelineRange.setAttribute(
    'aria-valuetext',
    `${timelineDayLabel(snapshot)} ${timelineTimeLabel(snapshot, offset)}，${condition.label}，${Math.round(snapshot.temperatureC)} 度`
  );
  dom.timelineNowButton.disabled = offset === 0;
  dom.timelinePlayButton.classList.toggle('is-playing', state.timelinePlaying);
  dom.timelinePlayButton.setAttribute(
    'aria-label',
    state.timelinePlaying ? '暂停 24 小时预报' : '播放 24 小时预报'
  );
  dom.timelinePlayButton.title = state.timelinePlaying ? '暂停 24 小时预报' : '播放 24 小时预报';

  const tickIndices = [0, Math.round(max / 4), Math.round(max / 2), Math.round((max * 3) / 4), max];
  const uniqueTicks = [...new Set(tickIndices)];
  dom.timelineTicks.innerHTML = uniqueTicks
    .map((index) => `<span>${timelineTimeLabel(hours[index], index)}</span>`)
    .join('');
}

function applyTimelineOffset(index, { instant = false } = {}) {
  if (!state.timelineHours.length) return;
  const max = state.timelineHours.length - 1;
  const offset = Math.max(0, Math.min(Number(index) || 0, max));
  const snapshot = state.timelineHours[offset];
  if (!snapshot) return;
  state.timelineOffset = offset;
  state.snapshot = snapshot;
  state.place = snapshot.place;
  state.sceneParams = deriveSceneWeather(snapshot);
  if (scene) scene.setWeather(state.sceneParams, { instant });
  renderWeather();
  updateTimelineUI();
}

function startTimelinePlayback() {
  if (state.timelineHours.length < 2 || state.demoId) return;
  const max = state.timelineHours.length - 1;
  if (state.timelineOffset >= max) applyTimelineOffset(0);
  stopTimelinePlayback();
  state.timelinePlaying = true;
  dom.timelinePlayButton.classList.add('is-playing');
  dom.timelinePlayButton.setAttribute('aria-label', '暂停 24 小时预报');
  state.timelineTimer = setInterval(() => {
    const next = state.timelineOffset + 1;
    if (next > max) {
      stopTimelinePlayback();
      updateTimelineUI();
      return;
    }
    applyTimelineOffset(next);
  }, 900);
  updateTimelineUI();
}

function toggleTimelinePlayback() {
  if (state.timelinePlaying) {
    stopTimelinePlayback();
    updateTimelineUI();
  } else {
    startTimelinePlayback();
  }
}

function showToast(message, { error = false, duration = 5200 } = {}) {
  const toast = document.createElement('div');
  toast.className = `toast${error ? ' is-error' : ''}`;
  toast.innerHTML = `<span class="toast-dot" aria-hidden="true"></span><span></span>`;
  toast.lastElementChild.textContent = message;
  dom.toastStack.appendChild(toast);
  const timer = setTimeout(() => {
    toast.classList.add('is-leaving');
    setTimeout(() => toast.remove(), 240);
  }, duration);
  toast.addEventListener('mouseenter', () => clearTimeout(timer), { once: true });
}

let companionState = null;

// One line of glanceable weather on the pet's hover bar, plus a nudge when the
// timeline says rain or snow is on its way.
function companionHint() {
  const hours = state.timelineHours;
  const start = hours[0]?.observedAtUtc;
  if (!start) return '';
  for (const hour of hours.slice(1, 7)) {
    const snow = (hour.snowfall || 0) > 0.1;
    if (!snow && (hour.liquidRain || 0) <= 0.2) continue;
    const minutes = Math.round((new Date(hour.observedAtUtc) - new Date(start)) / 60000);
    const what = snow ? '雪' : '雨';
    return minutes <= 15 ? `正在下${what}` : `${minutes} 分钟后有${what}`;
  }
  return '';
}

function updateCompanionPill() {
  if (!companionState) return;
  // A note about the dog stands in for the weather for a few seconds.
  if (dogNotice && Date.now() < dogNotice.until) {
    companionState.label = dogNotice.text;
  } else {
    if (!state.snapshot) return;
    const snapshot = state.snapshot;
    const hint = companionHint();
    const stale = snapshot.stale ? ' · 旧数据' : '';
    const location = state.followLocation && state.locationStatus ? ' · ' + state.locationStatus : '';
    companionState.label = `${snapshot.place.name} ${Math.round(snapshot.temperatureC)}° ${snapshot.condition.label}${stale}${location}${hint ? ` · ${hint}` : ''}`;
  }
  if (dom.companionPillText) dom.companionPillText.textContent = companionState.label;
  window.companion?.report?.({ label: companionState.label });
}

function initCompanion() {
  const bridge = window.companion || null;
  const pill = document.createElement('div');
  pill.className = 'companion-pill';
  pill.id = 'companionPill';
  pill.innerHTML = '<span class="companion-pill-text">读取天气中</span>'
    + '<button class="companion-pill-menu" type="button" aria-label="伴侣菜单">···</button>';
  document.body.appendChild(pill);
  dom.companionPill = pill;
  dom.companionPillText = pill.querySelector('.companion-pill-text');
  dom.companionPillText.after(dom.seasonButton);
  companionState = {
    overScene: false,
    overPill: false,
    dialog: false,
    loading: true,
    dragging: false,
    resizeArmed: false,
    hintShown: false,
    clickThrough: false,
    visible: false,
    label: ''
  };

  const canvas = dom.scene;
  const dragThreshold = 6;
  const resizeInterval = 130;
  const resizeHelp = '点中后滚轮调大小 · 拖动移动 · 右键菜单';
  let leftPress = null;
  let lastResize = -Infinity;

  const setResizeArmed = (armed) => {
    if (armed === companionState.resizeArmed) return;
    companionState.resizeArmed = armed;
    companionState.hint.textContent = armed
      ? '已选中 · 向上放大，向下缩小'
      : resizeHelp;
    companionState.hint.classList.toggle('is-resize-armed', armed);
    if (armed) lastResize = -Infinity;
  };

  // The window only takes the mouse where the courtyard is; the rest of it is
  // click-through so the desktop underneath stays usable.
  const sync = () => {
    const blocked = companionState.overScene || companionState.overPill || companionState.dialog
      || companionState.loading || Boolean(leftPress);
    if (blocked === companionState.clickThrough) {
      companionState.clickThrough = !blocked;
      bridge?.setClickThrough?.(companionState.clickThrough);
      document.body.classList.toggle('is-click-through', companionState.clickThrough);
    }
    const hover = (companionState.overScene || companionState.overPill) && !companionState.dragging;
    if (hover !== companionState.visible) {
      companionState.visible = hover;
      pill.classList.toggle('is-visible', hover);
      if (hover && !companionState.hintShown) {
        companionState.hintShown = true;
        companionState.hint.classList.add('is-visible');
        setTimeout(() => companionState.hint.classList.remove('is-visible'), 7000);
      }
    }
  };
  const track = (event) => {
    const overArt = !companionState.dialog
      && scene.isCompanionHit(event.clientX, event.clientY, window.innerWidth, window.innerHeight);
    if (!overArt) setResizeArmed(false);
    if (companionState.dialog || overArt) {
      companionState.overScene = overArt;
    } else {
      // Keep the bar reachable: while it is showing, the strip above the
      // courtyard stays live so the pointer can travel from the scene to it.
      const shape = scene.getCompanionHitShape(window.innerWidth, window.innerHeight);
      companionState.overScene = companionState.visible
        && event.clientY < shape.y
        && Math.abs(event.clientX - window.innerWidth / 2) < 130;
    }
    sync();
  };
  // The shell lifts click-through on its own when the cursor enters this shape.
  const publishShape = () => {
    window.companion?.reportHitShape?.(scene.getCompanionHitShape(window.innerWidth, window.innerHeight));
  };
  window.addEventListener('resize', publishShape);
  setInterval(publishShape, 500);
  publishShape();
  window.addEventListener('mousemove', track);
  window.addEventListener('pointermove', track);
  window.addEventListener('mouseout', (event) => {
    if (!event.relatedTarget) {
      setResizeArmed(false);
      companionState.overScene = false;
      sync();
    }
  });
  pill.addEventListener('pointerenter', () => {
    companionState.overPill = true;
    sync();
  });
  pill.addEventListener('pointerleave', () => {
    companionState.overPill = false;
    sync();
  });
  pill.querySelector('.companion-pill-menu').addEventListener('click', () => bridge?.openMenu?.());

  // Keep a press stationary until it has cleared the drag threshold.
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || leftPress || companionState.dialog
      || !scene.isCompanionHit(event.clientX, event.clientY, window.innerWidth, window.innerHeight)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    leftPress = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      screenX: event.screenX,
      screenY: event.screenY,
      at: performance.now()
    };
    canvas.setPointerCapture(event.pointerId);
    sync();
  }, true);

  const pressDistance = (event, press) => Math.hypot(event.clientX - press.x, event.clientY - press.y);
  const endPress = (event) => {
    const press = leftPress;
    if (!press || (event.pointerId !== undefined && event.pointerId !== press.id)) return;
    if (event.type === 'pointerup' && event.button !== 0) return;

    const dragging = companionState.dragging;
    leftPress = null;
    companionState.dragging = false;
    if (dragging) {
      bridge?.dragWindow?.('end');
      document.body.classList.remove('is-dragging');
    }
    if (canvas.hasPointerCapture(press.id)) canvas.releasePointerCapture(press.id);
    if (event.type === 'pointerup') {
      track(event);
      if (!dragging && !companionState.dialog && pressDistance(event, press) < dragThreshold
        && scene.isCompanionHit(event.clientX, event.clientY, window.innerWidth, window.innerHeight)) {
        setResizeArmed(true);
        scene.onTap?.({
          x: event.clientX / window.innerWidth * 2 - 1,
          y: 1 - event.clientY / window.innerHeight * 2
        });
      }
    } else {
      sync();
    }
  };

  canvas.addEventListener('pointermove', (event) => {
    if (!leftPress || event.pointerId !== leftPress.id) return;
    if (!(event.buttons & 1)) {
      endPress(event);
      return;
    }
    if (!companionState.dragging) {
      if (pressDistance(event, leftPress) < dragThreshold) return;
      setResizeArmed(false);
      companionState.dragging = true;
      document.body.classList.add('is-dragging');
      bridge?.dragWindow?.('start');
      sync();
    }
    bridge?.dragWindow?.('move', event.screenX - leftPress.screenX, event.screenY - leftPress.screenY);
  });
  canvas.addEventListener('pointerup', endPress);
  canvas.addEventListener('pointercancel', endPress);
  canvas.addEventListener('lostpointercapture', endPress);
  window.addEventListener('blur', (event) => {
    setResizeArmed(false);
    endPress(event);
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!companionState.resizeArmed || companionState.dialog || leftPress || event.ctrlKey || event.metaKey
      || !scene.isCompanionHit(event.clientX, event.clientY, window.innerWidth, window.innerHeight)) return;

    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    const now = performance.now();
    if (now - lastResize < resizeInterval) return;

    bridge?.resizeStep?.(-Math.sign(event.deltaY), event.clientX / window.innerWidth, event.clientY / window.innerHeight);
    lastResize = now;
  }, { capture: true, passive: false });

  // Right-drag orbits the courtyard; a right-click that does not drag opens
  // the menu. The browser's own context menu is never shown.
  let press = null;
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button === 2) press = { x: event.clientX, y: event.clientY };
  }, true);
  canvas.addEventListener('pointerup', (event) => {
    if (event.button !== 2 || !press) return;
    const moved = Math.hypot(event.clientX - press.x, event.clientY - press.y);
    press = null;
    if (moved < 5 && !companionState.dialog) bridge?.openMenu?.();
  }, true);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  // Say how it works the first time the bar appears, then stay quiet.
  const hint = document.createElement('div');
  hint.className = 'companion-hint';
  hint.textContent = resizeHelp;
  document.body.appendChild(hint);
  companionState.hint = hint;

  const watched = [dom.searchDialog, dom.demoDialog, dom.infoDialog, dom.seasonDialog, dom.errorVeil].filter(Boolean);
  const watch = () => {
    companionState.dialog = watched.some((element) => !element.hidden);
    if (companionState.dialog) setResizeArmed(false);
    companionState.loading = !dom.loadingVeil.classList.contains('is-hidden');
    sync();
  };
  const observer = new MutationObserver(watch);
  watched.forEach((element) => observer.observe(element, { attributes: true, attributeFilter: ['hidden'] }));
  observer.observe(dom.loadingVeil, { attributes: true, attributeFilter: ['class'] });
  watch();

  bridge?.onCommand?.((command, payload) => {
    if (command === 'pointer-enter') {
      companionState.overScene = true;
      sync();
    } else if (command === 'follow-location') {
      state.followLocation = payload;
      state.locationStatus = '';
      if (!state.demoId) loadWeather(state.livePlace, { force: payload });
    } else if (command === 'locate') {
      checkLocation();
    } else if (command === 'search') openSearch();
    else if (command === 'reset-camera') scene.resetCamera();
    else if (command === 'quality') scene.setQuality(payload, { forced: true });
    else if (command === 'refresh') loadWeather(state.livePlace, { force: true });
  });
  updateCompanionPill();
}

function renderQuality(info) {
  if (!dom.captionQuality) return;
  dom.captionQuality.textContent = info.label;
  dom.captionQuality.title = `画质 ${info.label}：${info.width}×${info.height}，阴影 ${info.shadowMap}，${info.gpu}`;
}

function setStatusPill(kind, label) {
  dom.statusPill.className = 'status-pill';
  if (kind === 'demo') dom.statusPill.classList.add('is-demo');
  if (kind === 'forecast') dom.statusPill.classList.add('is-forecast');
  if (kind === 'stale') dom.statusPill.classList.add('is-stale');
  dom.statusText.textContent = label;
}

function renderWeather() {
  const snapshot = state.snapshot;
  const derived = state.sceneParams;
  if (!snapshot || !derived) return;

  const place = snapshot.place;
  const stale = isStale(snapshot);
  const demo = Boolean(snapshot.demo);
  const forecast = Boolean(snapshot.forecast);
  const condition = snapshot.condition || { label: '天气未知', icon: 'cloudy' };

  dom.headerCity.textContent = place.name;
  dom.headerRegion.textContent = formatPlaceRegion(place);
  dom.placeName.textContent = place.name;
  dom.placeRegion.textContent = `${formatPlaceRegion(place)}${snapshot.timezoneAbbr ? ` · ${snapshot.timezoneAbbr}` : ''}`;
  dom.temperature.textContent = String(Math.round(snapshot.temperatureC));
  let iconName = condition.icon;
  if (derived.nightness > 0.72) {
    if (iconName === 'clear') iconName = 'clearNight';
    if (iconName === 'partly') iconName = 'partlyNight';
  }
  dom.conditionIcon.innerHTML = weatherIcons[iconName] || weatherIcons.cloudy;
  dom.conditionLabel.textContent = condition.label;
  const isSnow = condition.family === 'snow' || snapshot.snowfall > 0.01;
  dom.conditionSub.textContent = demo
    ? snapshot.demoDescription || '演示用设定值'
    : isSnow
      ? `${forecast ? '预报' : '当前'}降雪 ${formatSnowAmount(snapshot.snowfall)} · 湿度 ${Math.round(snapshot.humidity)}%`
      : forecast
        ? `${snapshot.liquidRain > 0.02 ? `预报降雨 ${formatRainAmount(snapshot.liquidRain)}` : '预报无降雨'} · 湿度 ${Math.round(snapshot.humidity)}%`
        : `${snapshot.liquidRain > 0.02 ? `当前降雨 ${formatRainAmount(snapshot.liquidRain)}` : '当前无降雨'} · 湿度 ${Math.round(snapshot.humidity)}%`;
  dom.metricFeels.textContent = `${Math.round(snapshot.apparentC)}°`;
  dom.metricWind.textContent = formatWind(snapshot).replace('风 ', ' ').replace(' km/h', '');
  dom.metricWind.title = formatWind(snapshot);
  dom.metricRain.textContent = isSnow ? formatSnowAmount(snapshot.snowfall) : formatRainAmount(snapshot.liquidRain);
  dom.metricRainLabel.textContent = isSnow ? (forecast ? '预报降雪' : '降雪') : (forecast ? '预报降雨' : '当前降雨');
  dom.metricCloud.textContent = `${Math.round(snapshot.cloudCover)}%`;

  if (demo) {
    setStatusPill('demo', '演示');
  } else if (forecast) {
    setStatusPill('forecast', '预报');
  } else if (stale) {
    setStatusPill('stale', '旧数据');
  } else {
    setStatusPill('live', '实时');
  }

  const observed = formatObservedTime(snapshot);
  const date = formatLocalDate(snapshot);
  dom.sourceName.textContent = demo
    ? '演示预设 · 非实时'
    : forecast
      ? 'Open-Meteo · 预报'
      : 'Open-Meteo';
  dom.dataTime.textContent = demo
    ? `演示设定 ${observed} · ${date}`
    : `${forecast ? '预报' : stale ? '上次数据' : '数据'} ${observed} · ${date}`;

  const radiationLabel = snapshot.radiationWm2 === null || snapshot.radiationWm2 === undefined
    ? '短波 —'
    : `短波 ${Math.round(snapshot.radiationWm2)} W/m²`;
  dom.sunLine.textContent = `${formatSolarTime(derived.sunAltitudeDeg, derived.sunAzimuthDeg)} · ${radiationLabel}`;
  const hasSunTimes = Boolean(snapshot.sunriseLocal && snapshot.sunsetLocal && !demo);
  dom.sunTimes.hidden = !hasSunTimes;
  if (hasSunTimes) {
    dom.sunriseTime.textContent = snapshot.sunriseLocal;
    dom.sunsetTime.textContent = snapshot.sunsetLocal;
  }
  dom.sunSource.className = 'sun-source';
  if (demo) {
    dom.sunSource.textContent = '演示设定';
  } else if (derived.sunSource === 'estimated') {
    dom.sunSource.textContent = '日照估算';
    dom.sunSource.classList.add('is-estimated');
  } else {
    dom.sunSource.textContent = '短波辐射';
  }

  dom.staleNote.hidden = !stale || demo || forecast;
  if (stale && !demo && !forecast) {
    const cachedClock = formatLocalClock(new Date(snapshot.fetchedAt), snapshot.place.timezone);
    dom.staleNote.textContent = `网络更新未成功，显示上次保存的数据（观测 ${observed}，保存于 ${cachedClock}）。`;
  }

  dom.demoBanner.hidden = !demo;
  if (demo) {
    dom.demoBannerName.textContent = snapshot.demoLabel || getDemoPreset(snapshot.demoId).label;
  }

  document.body.classList.toggle('is-dark-scene', derived.nightness > 0.55 || derived.daylight < 0.35);

  const lightWord = derived.directSun > 0.67
    ? '直射光充足'
    : derived.directSun > 0.26
      ? '云隙透光'
      : '漫射天光';
  const rainWord = derived.rain > 0.02
    ? derived.rainLevel === 'heavy'
      ? '雨滴密集'
      : derived.rainLevel === 'moderate'
        ? '雨点成阵'
        : '雨点稀疏'
    : null;
  const snowWord = derived.snowVisual > 0.02
    ? (derived.snowLevel === 'heavy' ? '积雪明显' : '飘雪')
    : null;
  dom.captionWeather.textContent = [
    demo ? '视觉预设' : forecast ? '预报' : condition.label,
    snowWord || rainWord || lightWord
  ].filter(Boolean).join(' · ');

  document.title = `${place.name}${forecast ? ' 预报' : ''} ${Math.round(snapshot.temperatureC)}°C · Weatherleaf`;
  updateFavoriteButton();
  updateClock();
  refreshDogDay();
  updateCompanionPill();
}

// "Today" where the courtyard is, so that the dog's one meal a day follows the
// place being shown rather than the computer's clock.
function localDayKey(timeZone) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function refreshDogDay() {
  scene?.dog?.setDay(localDayKey(state.snapshot?.place.timezone));
}

// A short line about the dog: on the widget's bar, or as a toast on the page.
let dogNotice = null;
let dogNoticeTimer = 0;
function notifyDog(message) {
  if (companionMode) {
    dogNotice = { text: message, until: Date.now() + 4500 };
    updateCompanionPill();
    clearTimeout(dogNoticeTimer);
    dogNoticeTimer = setTimeout(updateCompanionPill, 4700);
  } else {
    showToast(message);
  }
}

// Tapping the dog pats it; tapping its bowl serves the day's meal.
function initDog() {
  const dog = scene?.dog;
  const yard = scene?.api;
  if (!dog && !yard) return;
  const art = point => yard.artPoint((point.x+1)*innerWidth/2,(1-point.y)*innerHeight/2);
  const pointFor = (event) => ({
    x: (event.clientX / window.innerWidth) * 2 - 1,
    y: -(event.clientY / window.innerHeight) * 2 + 1
  });
  scene.onTap = (point) => {
    const hit = dog?.pick(point, scene.camera);
    if (!hit && yard) return yard.tapFixture(art(point));
    if (hit === 'dog') dog.pet();
    else if (hit === 'bowl' && dog.requestFeed() === 'already') notifyDog('今天已经喂过啦');
  };
  dom.scene.addEventListener('pointermove', (event) => {
    if (event.buttons) return;
    const point=pointFor(event);
    dom.scene.classList.toggle('is-over-dog', Boolean(dog?.pick(point,scene.camera) || (yard && yard.fixtureAt(art(point)))));
  });
  if (!dog) return;
  dog.onFed = ({ days }) => notifyDog(days > 1 ? `小狗吃饱了 · 相伴第 ${days} 天` : '小狗吃饱了');
  refreshDogDay();
  setInterval(refreshDogDay, 60000);
}

function applySnapshot(snapshot, { instant = false, preserveTimeline = true } = {}) {
  if (snapshot.demo) {
    stopTimelinePlayback();
    state.timelineHours = [];
    state.timelineOffset = 0;
    state.snapshot = snapshot;
    state.place = snapshot.place;
    state.sceneParams = deriveSceneWeather(snapshot);
    if (scene) scene.setWeather(state.sceneParams, { instant });
    hideLoading();
    hideError();
    renderWeather();
    updateTimelineUI();
    return;
  }

  const previousPlace = state.livePlace;
  const samePlace = Boolean(
    previousPlace?.latitude !== undefined &&
    snapshot.place?.latitude !== undefined &&
    placeKey(previousPlace) === placeKey(snapshot.place)
  );
  const previousOffset = state.timelineOffset;

  state.demoId = null;
  state.liveSnapshot = snapshot;
  state.livePlace = snapshot.place;
  rememberViewPlace(snapshot.place);
  state.timelineHours = buildTimelineHours(snapshot);
  if (!preserveTimeline || !samePlace) {
    state.timelineOffset = 0;
  } else {
    state.timelineOffset = Math.max(
      0,
      Math.min(previousOffset, Math.max(0, state.timelineHours.length - 1))
    );
  }

  const selected = state.timelineHours[state.timelineOffset] || snapshot;
  state.snapshot = selected;
  state.place = selected.place;
  state.sceneParams = deriveSceneWeather(selected);
  if (scene) scene.setWeather(state.sceneParams, { instant });
  hideLoading();
  hideError();
  renderWeather();
  updateTimelineUI();
}

function showLoading(title = '正在读取天空', sub = '连接 Open-Meteo 实时天气') {
  dom.loadingTitle.textContent = title;
  dom.loadingSub.textContent = sub;
  dom.loadingVeil.classList.remove('is-hidden');
}

function hideLoading() {
  dom.loadingVeil.classList.add('is-hidden');
}

function showError(message) {
  hideLoading();
  dom.errorVeil.hidden = false;
  dom.errorText.textContent = message || '请检查网络连接后重试。你仍然可以打开演示模式查看完整效果。';
}

function hideError() {
  dom.errorVeil.hidden = true;
}

function setBusy(busy, targetPlace = null) {
  state.busy = busy;
  dom.weatherPanel.classList.toggle('is-refreshing', busy);
  if (busy) {
    dom.statusPill.className = 'status-pill';
    dom.statusText.textContent = '读取中';
    if (targetPlace) {
      dom.conditionSub.textContent = `正在读取${targetPlace.name}的天气…`;
    }
  } else if (state.snapshot) {
    renderWeather();
  } else {
    dom.statusText.textContent = '等待重试';
    dom.conditionSub.textContent = '连接失败，请重试';
  }
}

async function locateCity() {
  state.lastLocationCheck = Date.now();
  try {
    const position = await window.companion.getPosition();
    if (!position) return null;
    const { nearbyCity } = await import('./city-search.js');
    return nearbyCity(position);
  } catch {
    return null;
  }
}

function checkLocation() {
  if (!state.followLocation || state.demoId || state.busy) return;
  loadWeather(state.livePlace, { silent: true, locationOnly: true });
}

async function loadWeather(place, { initial = false, force = false, silent = false, locationOnly = false } = {}) {
  const requestId = ++state.requestId;
  if (state.followLocation) {
    if (initial) showLoading('正在定位所在城市', '正在读取 Windows 位置');
    state.locationStatus = '定位中';
    updateCompanionPill();
    const located = await locateCity();
    if (requestId !== state.requestId) return;
    state.locationStatus = located ? '自动' : '定位不可用';
    if (located) place = located;
    if (locationOnly && state.liveSnapshot && placeKey(place) === placeKey(state.livePlace)
      && !state.liveSnapshot.stale && Date.now() - state.lastLiveAttempt < WEATHER_REFRESH_MS) {
      updateCompanionPill();
      return;
    }
  }
  state.lastLiveAttempt = Date.now();
  if (state.livePlace && placeKey(state.livePlace) !== placeKey(place)) {
    stopTimelinePlayback();
    state.timelineHours = [];
    state.timelineOffset = 0;
    updateTimelineUI();
  }
  if (initial && !state.snapshot) {
    showLoading(`正在获取${place.name}天气`, '连接 Open-Meteo 实时天气');
  }
  if (!silent) setBusy(true, place);

  try {
    const result = await service.loadWeather(place, { force });
    if (requestId !== state.requestId) return;
    applySnapshot(result.snapshot, { instant: initial });
    if (result.error) {
      showToast(
        `${place.name}天气更新失败，显示 ${formatObservedTime(result.snapshot)} 的旧数据。`,
        { error: true }
      );
    }
    state.startupError = null;
  } catch (error) {
    if (requestId !== state.requestId) return;
    if (state.followLocation && state.locationStatus === '自动') {
      state.locationStatus = '天气更新失败';
      updateCompanionPill();
      if (!state.snapshot) {
        const previous = service.getCached(state.livePlace);
        if (previous) {
          applySnapshot({ ...previous.snapshot, stale: true }, { instant: true });
          return;
        }
      }
    }
    state.startupError = error;
    const reason = friendlyError(error);
    if (!state.snapshot && location.hostname.endsWith('.github.io') && !companionMode) {
      activateDemo('noon', { instant: true, silent: true });
      showToast('天气服务暂不可用，已切换至演示模式。', {error:true, duration:6000});
    } else if (!state.snapshot) {
      showError(`无法获取天气数据：${reason}。请检查网络连接后重试。`);
    } else {
      showToast(
        `无法获取${place.name}的天气（${reason}）。仍显示${state.snapshot.place.name} ${formatObservedTime(state.snapshot)} 的数据。`,
        { error: true, duration: 6500 }
      );
    }
  } finally {
    if (requestId === state.requestId) {
      if (!silent) setBusy(false);
    }
  }
}

function activateDemo(id, { instant = false, silent = false } = {}) {
  state.requestId++;
  const preset = getDemoPreset(id);
  const basePlace = state.snapshot?.place || state.livePlace || DEFAULT_PLACE;
  const demoSnapshot = createDemoSnapshot(preset.id, basePlace);
  stopTimelinePlayback();
  state.timelineHours = [];
  state.timelineOffset = 0;
  state.demoId = preset.id;
  state.snapshot = demoSnapshot;
  state.place = demoSnapshot.place;
  state.sceneParams = deriveSceneWeather(demoSnapshot);
  if (scene) scene.setWeather(state.sceneParams, { instant });
  hideLoading();
  hideError();
  closeDialogs();
  renderWeather();
  updateTimelineUI();
  setBusy(false);
  if (!silent) {
    showToast(`已进入演示模式：${preset.label}。这不是实时天气。`, { duration: 3800 });
  }
}

async function returnToLive() {
  if (!state.demoId && state.liveSnapshot) {
    renderWeather();
    return;
  }
  state.demoId = null;
  closeDialogs();
  const live = state.liveSnapshot;
  if (live) {
    applySnapshot(
      { ...live, demo: false, stale: isStale(live) },
      { instant: false, preserveTimeline: false }
    );
    if (Date.now() - live.fetchedAt > 2 * 60 * 1000) {
      loadWeather(state.livePlace, { force: true, silent: true });
    }
    showToast('已返回实时天气');
    return;
  }
  await loadWeather(state.livePlace, { force: true });
}

function setSearchResultsHTML(html) {
  dom.searchResults.innerHTML = html;
}

function renderQuickCities() {
  dom.quickCities.innerHTML = '';
  QUICK_CITIES.forEach((city) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quick-city';
    button.textContent = city.name;
    button.addEventListener('click', () => {
      closeDialogs();
      switchCity(city);
    });
    dom.quickCities.appendChild(button);
  });
}

function renderDemoCards() {
  dom.demoGrid.innerHTML = '';
  DEMO_PRESETS.forEach((preset) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `demo-card${state.demoId === preset.id ? ' is-active' : ''}`;
    button.dataset.demoId = preset.id;
    button.innerHTML = `
      <span class="demo-card-icon">${weatherIcons[preset.icon === 'noon' || preset.icon === 'evening' ? 'clear' : preset.icon === 'lightRain' ? 'rain' : preset.icon === 'overcast' ? 'cloudy' : preset.icon] || weatherIcons.cloudy}</span>
      <strong>${preset.label}</strong>
      <span>${preset.description}</span>
    `;
    button.addEventListener('click', () => {
      activateDemo(preset.id);
    });
    dom.demoGrid.appendChild(button);
  });
}

function switchCity(place) {
  if (state.followLocation) {
    state.followLocation = false;
    state.locationStatus = '';
    window.companion.useManualCity();
    updateCompanionPill();
  }
  loadWeather(place, { force: false });
}

function cancelSearch() {
  clearTimeout(state.searchTimer);
  state.searchRequestId++;
  state.searchController?.abort();
  state.searchController = null;
}

async function runSearch(query) {
  cancelSearch();
  const trimmed = query.trim();
  if (!trimmed) {
    setSearchResultsHTML('<div class="search-empty">输入城市名，寻找另一片天空。</div>');
    return;
  }
  const requestId = state.searchRequestId;
  state.searchController = new AbortController();
  setSearchResultsHTML('<div class="search-loading">正在查找同名地点…</div>');

  try {
    const results = await service.searchCities(trimmed, { signal: state.searchController.signal });
    if (requestId !== state.searchRequestId) return;
    if (!results.length) {
      setSearchResultsHTML(`<div class="search-empty">没有找到「${escapeHtml(trimmed)}」。<br>试试更完整的城市名或英文名。</div>`);
      return;
    }
    dom.searchResults.innerHTML = '';
    results.forEach((place) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'result-item';
      const offset = formatTimezoneOffset(timezoneOffsetSeconds(place.timezone, new Date()));
      const region = [...new Set([place.admin1, place.admin2].filter(Boolean))].join(' · ') || '—';
      button.innerHTML = `
        <span class="result-pin">${escapeHtml((place.countryCode || place.name || '?').slice(0, 2))}</span>
        <span class="result-copy">
          <span class="result-title"><strong>${escapeHtml(place.name)}</strong><span>${escapeHtml(region)}</span></span>
          <span class="result-meta">
            <span>${escapeHtml(place.country || '地区未知')}</span>
            <span>${escapeHtml(offset)}</span>
            <span>${Number(place.latitude).toFixed(2)}°, ${Number(place.longitude).toFixed(2)}°</span>
          </span>
        </span>
        <span class="result-arrow" aria-hidden="true">›</span>
      `;
      button.addEventListener('click', () => {
        closeDialogs();
        switchCity(place);
      });
      dom.searchResults.appendChild(button);
    });
  } catch (error) {
    if (requestId !== state.searchRequestId) return;
    setSearchResultsHTML(`<div class="search-empty">搜索失败：${escapeHtml(friendlyError(error))}。<br>请稍后再试。</div>`);
  }
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function closeDialogs() {
  cancelSearch();
  dom.seasonDialog.hidden = true;
  dom.seasonBackdrop.hidden = true;
  dom.searchDialog.hidden = true;
  dom.searchBackdrop.hidden = true;
  dom.demoDialog.hidden = true;
  dom.demoBackdrop.hidden = true;
  dom.infoDialog.hidden = true;
  dom.infoBackdrop.hidden = true;
  if (lastFocusedElement?.focus) lastFocusedElement.focus({ preventScroll: true });
}

function initSeasons() {
  const { seasonButton, seasonDialog, seasonBackdrop } = dom;
  const skyButton = document.createElement('button');
  skyButton.id = 'skyPreview';
  skyButton.className = 'pixel-button';
  skyButton.type = 'button';
  skyButton.title = '预览晴昼、晚霞、极光和银河，23 秒后回到当前天气';
  skyButton.textContent = '✦ 天空';
  skyButton.addEventListener('click', () => scene.api.previewSky());
  scene.page.addEventListener('skypreview', () => {
    const active = scene.api.isPreviewingSky();
    skyButton.textContent = active ? '结束预览' : '✦ 天空';
    skyButton.setAttribute('aria-pressed', String(active));
  });
  seasonButton.after(skyButton);
  const grid = document.getElementById('seasonGrid');
  const encounters = document.createElement('select');
  encounters.id = 'dreamPreview';
  encounters.setAttribute('aria-label', '奇遇预览');
  encounters.add(new Option('✦ 奇遇预览 · 选择场景', ''));
  const groups = new Map();
  for (const {id,title,group} of scene.api.dreamList()) {
    if (!groups.has(group)) {
      const section = document.createElement('optgroup');
      section.label = group;
      encounters.appendChild(section);
      groups.set(group,section);
    }
    groups.get(group).appendChild(new Option(title,id));
  }
  encounters.addEventListener('change', () => {
    if (!encounters.value) return;
    scene.api.previewDream(encounters.value);
    encounters.value = '';
    closeDialogs();
  });
  grid.after(encounters);
  scene.api.seasonInfo().names.forEach((name, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.dataset.season = index;
    grid.appendChild(button);
  });
  const refresh = () => {
    const { name, override } = scene.api.seasonInfo();
    seasonButton.textContent = name + ' ▾';
    seasonButton.title = '切换季节 · ' + (override === null ? '跟随日期' : '手动预览');
    seasonButton.setAttribute('aria-label', seasonButton.title + ' · ' + name);
    seasonDialog.querySelectorAll('[data-season]').forEach(button => {
      button.setAttribute('aria-pressed', button.dataset.season === String(override ?? 'auto'));
      button.classList.toggle('current-stage', button.textContent === name);
    });
  };
  scene.page.addEventListener('seasonchange', refresh);
  seasonButton.hidden = false;
  refresh();
  seasonButton.addEventListener('click', () => {
    closeDialogs();
    lastFocusedElement = seasonButton;
    seasonBackdrop.hidden = false;
    seasonDialog.hidden = false;
    seasonDialog.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
  });
  seasonDialog.addEventListener('click', event => {
    const selection = event.target.closest('[data-season]')?.dataset.season;
    if (selection === undefined) return;
    scene.api.setSeason(selection === 'auto' ? null : Number(selection));
    refresh();
    closeDialogs();
  });
  document.getElementById('seasonClose').addEventListener('click', closeDialogs);
  seasonBackdrop.addEventListener('click', closeDialogs);
}

function openSearch() {
  closeDialogs();
  lastFocusedElement = document.activeElement;
  dom.searchDialog.hidden = false;
  dom.searchBackdrop.hidden = false;
  dom.searchResults.innerHTML = '<div class="search-empty">输入城市名，寻找另一片天空。</div>';
  dom.searchInput.value = '';
  renderQuickCities();
  requestAnimationFrame(() => dom.searchInput.focus());
}

function openDemo() {
  closeDialogs();
  lastFocusedElement = document.activeElement;
  renderDemoCards();
  dom.demoDialog.hidden = false;
  dom.demoBackdrop.hidden = false;
}

function openInfo() {
  closeDialogs();
  lastFocusedElement = document.activeElement;
  dom.infoDialog.hidden = false;
  dom.infoBackdrop.hidden = false;
}

function requestLocation() {
  if (!navigator.geolocation) {
    showToast('当前浏览器不支持定位，仍可搜索城市。', { error: true });
    return;
  }
  if (dom.locateButton.classList.contains('is-locating')) return;
  dom.locateButton.classList.add('is-locating');
  showToast('正在请求定位权限…', { duration: 2400 });

  navigator.geolocation.getCurrentPosition(
    (position) => {
      dom.locateButton.classList.remove('is-locating');
      const { latitude, longitude } = position.coords;
      const place = {
        id: 'browser-location',
        name: '我的位置',
        admin1: '',
        country: '',
        countryCode: '',
        latitude,
        longitude,
        timezone: 'auto',
        timezoneAbbr: '',
        utcOffsetSeconds: -new Date().getTimezoneOffset() * 60,
        source: 'geolocation'
      };
      loadWeather(place, { force: true });
    },
    (error) => {
      dom.locateButton.classList.remove('is-locating');
      const message = error.code === 1
        ? '未获得定位权限。你仍然可以搜索城市。'
        : '定位失败，请稍后重试或直接搜索城市。';
      showToast(message, { error: true, duration: 5200 });
    },
    { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 }
  );
}

function bindEvents() {
  dom.cityButton.addEventListener('click', openSearch);
  dom.searchClose.addEventListener('click', closeDialogs);
  dom.searchBackdrop.addEventListener('click', closeDialogs);
  dom.demoButton.addEventListener('click', openDemo);
  dom.demoClose.addEventListener('click', closeDialogs);
  dom.demoBackdrop.addEventListener('click', closeDialogs);
  dom.infoButton.addEventListener('click', openInfo);
  dom.infoClose.addEventListener('click', closeDialogs);
  dom.infoBackdrop.addEventListener('click', closeDialogs);
  dom.returnLiveButton.addEventListener('click', returnToLive);
  dom.demoReturnInline.addEventListener('click', returnToLive);
  dom.retryButton.addEventListener('click', () => {
    hideError();
    showLoading('正在重新获取天空', '再次连接 Open-Meteo 实时天气');
    loadWeather(state.place || DEFAULT_PLACE, { force: true });
  });
  dom.errorDemoButton.addEventListener('click', () => {
    hideError();
    activateDemo('noon', { instant: true });
  });
  dom.locateButton.addEventListener('click', requestLocation);
  dom.favoriteCurrentButton.addEventListener('click', toggleCurrentFavorite);
  dom.favoriteCycleButton.addEventListener('click', cycleFavoriteCity);
  dom.timelinePlayButton.addEventListener('click', toggleTimelinePlayback);
  dom.timelineNowButton.addEventListener('click', () => {
    stopTimelinePlayback();
    applyTimelineOffset(0);
  });
  dom.timelineRange.addEventListener('input', (event) => {
    stopTimelinePlayback();
    applyTimelineOffset(Number(event.target.value));
  });

  dom.searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    runSearch(dom.searchInput.value);
  });

  dom.searchInput.addEventListener('input', (event) => {
    cancelSearch();
    if (event.isComposing) return;
    const query = dom.searchInput.value.trim();
    if (!query) {
      setSearchResultsHTML('<div class="search-empty">输入城市名，寻找另一片天空。</div>');
      return;
    }
    setSearchResultsHTML('<div class="search-loading">正在查找同名地点…</div>');
    state.searchTimer = setTimeout(() => runSearch(query), 380);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeDialogs();
    }
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    if (event.key.toLowerCase() === 'h' && !event.metaKey && !event.ctrlKey && !event.altKey) {
      document.body.classList.toggle('is-immersive');
    }
    if (event.key.toLowerCase() === 'q' && !event.metaKey && !event.ctrlKey && !event.altKey) {
      const info = scene.cycleQuality();
      showToast(`画质：${info.label} · ${info.width}×${info.height}`, { duration: 2400 });
    }
  });

  const refreshOnReturn = () => {
    if (document.hidden || state.demoId || state.busy) return;
    if (state.followLocation) {
      if (Date.now() - state.lastLocationCheck >= LOCATION_REFRESH_MS) checkLocation();
    } else if (Date.now() - state.lastLiveAttempt > 5 * 60 * 1000) {
      loadWeather(state.livePlace, { force: true, silent: true });
    }
  };
  document.addEventListener('visibilitychange', refreshOnReturn);
  window.addEventListener('focus', refreshOnReturn);
  window.addEventListener('online', checkLocation);
}

function startTimers() {
  clockTimer = setInterval(updateClock, 1000);
  refreshTimer = setInterval(() => {
    if (state.demoId || document.hidden || state.busy) return;
    if (state.followLocation && Date.now() - state.lastLocationCheck >= LOCATION_REFRESH_MS) {
      checkLocation();
    } else if (Date.now() - state.lastLiveAttempt >= WEATHER_REFRESH_MS) {
      loadWeather(state.livePlace, { force: true, silent: true });
    }
  }, 60 * 1000);
}

const VIEW_PLACE_KEY = 'yifang-view-place-v1';
function rememberViewPlace(place) {
  try {
    sessionStorage.setItem(VIEW_PLACE_KEY, JSON.stringify(place));
    if (place.source !== 'geolocation') {
      localStorage.setItem(VIEW_PLACE_KEY, JSON.stringify(place));
    }
  } catch {}
}
function previousViewPlace() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(VIEW_PLACE_KEY) || localStorage.getItem(VIEW_PLACE_KEY));
    if (!stored?.name || !Number.isFinite(stored.latitude) || Math.abs(stored.latitude) > 90
      || !Number.isFinite(stored.longitude) || Math.abs(stored.longitude) > 180) return DEFAULT_PLACE;
    return stored;
  } catch {
    return DEFAULT_PLACE;
  }
}

async function init() {
  const startupPlace = previousViewPlace();
  state.place = state.livePlace = startupPlace;
  dom.headerCity.textContent = dom.placeName.textContent = startupPlace.name;
  dom.headerRegion.textContent = dom.placeRegion.textContent = formatPlaceRegion(startupPlace);
  dom.loadingTitle.textContent = `正在唤醒小院`;
  try {
    if (companionMode) document.body.classList.add('is-companion');
    const options = { companion: companionMode, dog: params.get('dog') !== '0' };
    const { WideScene } = await import('./wide-scene.js');
    scene = await WideScene.create(dom.scene, options);
    document.body.classList.add('is-wide-scene');
    scene.onQualityChange = renderQuality;
    if (startQuality) scene.setQuality(startQuality, { forced: true });
    renderQuality(scene.quality.info());
    if (companionMode) {
      state.followLocation = Boolean(await window.companion?.followsLocation?.());
      initCompanion();
    }
    initSeasons();
    initDog();
  } catch (error) {
    showError(`WebGL 场景启动失败：${error.message}。请使用最新版 Chrome 或 Edge，并确认硬件加速已开启。`);
    return;
  }

  // A quiet sunny placeholder sits behind the loading veil until real data arrives.
  const placeholder = deriveSceneWeather(createDemoSnapshot('noon', startupPlace));
  scene.setInitialWeather(placeholder);

  bindEvents();
  renderQuickCities();
  renderDemoCards();
  updateFavoriteButton();
  updateTimelineUI();
  startTimers();

  if (startImmersive) {
    document.body.classList.add('is-immersive');
  }
  if (startDemoId && DEMO_PRESETS.some((preset) => preset.id === startDemoId)) {
    activateDemo(startDemoId, { instant: true, silent: true });
  } else {
    await loadWeather(startupPlace, { initial: true, force: true });
  }

  // Keep the scene crisp under the initial fade-out.
  requestAnimationFrame(() => dom.loadingVeil.classList.add('is-hidden'));
}

window.__weatherCourtyard = {
  state,
  demoPresets: DEMO_PRESETS,
  activateDemo,
  returnToLive,
  resetCamera: () => scene?.resetCamera(),
  refresh: () => loadWeather(state.livePlace, { force: true }),
  setQuality: (id) => scene?.setQuality(id, { forced: true }),
  getQuality: () => scene?.quality.info(),
  companion: () => companionState,
  dog: () => scene?.dog?.info(),
  setTimelineOffset: (index) => applyTimelineOffset(Number(index), { instant: true }),
  getTimeline: () => ({
    hours: state.timelineHours,
    offset: state.timelineOffset,
    playing: state.timelinePlaying
  }),
  getScene: () => scene
};

init().catch((error) => {
  showError(`页面初始化失败：${error.message}`);
  console.error(error);
});
