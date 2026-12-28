(() => {
  'use strict';

  /* =========================================================
     基础配置
     ========================================================= */

  const TYPES = ['舞台剧', '音乐剧', '话剧', '舞剧', '舞蹈剧场', '音乐会', '演唱会', '其他'];
  const TYPE_CONFIG = {
    '舞台剧': { tone: 'rose', motif: 'd-macaron' },
    '音乐剧': { tone: 'pink', motif: 'd-cupcake' },
    '话剧': { tone: 'butter', motif: 'd-cake' },
    '舞剧': { tone: 'mint', motif: 'd-icecream' },
    '舞蹈剧场': { tone: 'pink', motif: 'd-candy' },
    '音乐会': { tone: 'mint', motif: 'd-lollipop' },
    '演唱会': { tone: 'butter', motif: 'd-cherry' },
    '其他': { tone: 'rose', motif: 'd-cupcake' }
  };
  const STATUS_CONFIG = {
    watched: { label: '已观演', badge: 'status-pink', tone: 'pink' },
    upcoming: { label: '待观演', badge: 'status-mint', tone: 'mint' },
    wishlist: { label: '想看', badge: 'status-butter', tone: 'butter' }
  };
  const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];
  const DEFAULT_SETTINGS = { showAdvance: 60, ticketAdvance: 15 };
  const ADVANCE_OPTIONS = [
    { value: 0, label: '准时' },
    { value: 10, label: '提前 10 分钟' },
    { value: 15, label: '提前 15 分钟' },
    { value: 30, label: '提前 30 分钟' },
    { value: 60, label: '提前 1 小时' },
    { value: 120, label: '提前 2 小时' },
    { value: 1440, label: '提前 1 天' },
    { value: 2880, label: '提前 2 天' }
  ];
  const ADVANCE_VALUES = new Set(ADVANCE_OPTIONS.map((item) => item.value));
  const VIEW_TITLES = {
    calendar: '观剧日历',
    library: '我的剧目',
    reminders: '日程提醒',
    settings: '数据与设置'
  };
  const VIEW_ICONS = {
    calendar: { motif: 'd-cake', tone: 'title-pink' },
    library: { motif: 'd-icecream', tone: 'title-mint' },
    reminders: { motif: 'd-candy', tone: 'title-butter' },
    settings: { motif: 'd-cupcake', tone: 'title-rose' }
  };
  const DB_NAME = 'saeran-theater';
  const DB_VERSION = 1;
  const LS_KEY = 'saeran-theater-state-v1';
  const FIRED_KEY = 'saeran-theater-fired-v1';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const els = {
    viewRoot: $('#viewRoot'),
    sidebarFoot: $('#sidebarFoot'),
    toastRoot: $('#toastRoot'),
    showDialog: $('#showDialog'),
    detailDialog: $('#detailDialog'),
    confirmDialog: $('#confirmDialog'),
    lightboxDialog: $('#lightboxDialog'),
    showForm: $('#showForm'),
    showDialogTitle: $('#showDialogTitle'),
    formError: $('#formError'),
    titleInput: $('#titleInput'),
    typeInput: $('#typeInput'),
    statusInputs: $$('input[name="status"]'),
    showGroup: $('#showGroup'),
    ticketGroup: $('#ticketGroup'),
    ratingGroup: $('#ratingGroup'),
    showReminder: $('#showReminder'),
    ticketReminder: $('#ticketReminder'),
    showDateInput: $('#showDateInput'),
    showTimeInput: $('#showTimeInput'),
    ticketDateInput: $('#ticketDateInput'),
    ticketTimeInput: $('#ticketTimeInput'),
    venueInput: $('#venueInput'),
    floorInput: $('#floorInput'),
    seatInput: $('#seatInput'),
    venueList: $('#venueList'),
    ratingInput: $('#ratingInput'),
    ratingValue: $('#ratingValue'),
    ratingMax: $('#ratingMax'),
    posterInput: $('#posterInput'),
    posterPreview: $('#posterPreview'),
    posterUploader: $('#posterUploader'),
    posterPickLabel: $('#posterPickLabel'),
    posterClear: $('#posterClear'),
    photoInput: $('#photoInput'),
    photoGrid: $('#photoGrid'),
    photoCount: $('#photoCount'),
    addPhotoBtn: $('.add-photo-btn'),
    detailCard: $('#detailCard'),
    confirmTitle: $('#confirmTitle'),
    confirmMessage: $('#confirmMessage'),
    confirmOk: $('#confirmOk'),
    confirmIcon: $('#confirmIcon'),
    lightboxImage: $('#lightboxImage'),
    backupInput: $('#backupInput')
  };

  const state = {
    shows: [],
    settings: { ...DEFAULT_SETTINGS },
    seeded: false
  };

  const ui = {
    view: 'calendar',
    calendarMonth: startOfMonth(new Date()),
    selectedDate: todayISO(),
    libraryFilter: 'all',
    libraryType: 'all',
    librarySearch: '',
    detailId: null
  };

  let database = null;
  let storageBackend = 'memory';
  let memoryStore = null;
  let formDraft = null;
  let remoteFired = {};
  let searchTimer = null;
  let searchComposing = false;
  let reminderTimer = null;

  /* =========================================================
     通用工具
     ========================================================= */

  function pad(value) {
    return String(value).padStart(2, '0');
  }

  function toISO(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function todayISO() {
    return toISO(new Date());
  }

  function fromISO(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
    if (!match) return null;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    if (Number.isNaN(date.getTime())) return null;
    return toISO(date) === value ? date : null;
  }

  function validISO(value) {
    return Boolean(fromISO(value));
  }

  function validTime(value) {
    return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ''));
  }

  function addDays(value, amount) {
    const date = fromISO(value);
    if (!date) return value;
    date.setDate(date.getDate() + amount);
    return toISO(date);
  }

  function startOfMonth(date) {
    return new Date(date.getFullYear(), date.getMonth(), 1);
  }

  function sameMonth(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
  }

  function monthTitle(date) {
    return `${date.getFullYear()}年${date.getMonth() + 1}月`;
  }

  function formatMonthDay(value) {
    const date = fromISO(value);
    return date ? `${date.getMonth() + 1}月${date.getDate()}日` : '';
  }

  function formatWeekday(value) {
    const date = fromISO(value);
    if (!date) return '';
    return `周${WEEKDAYS[(date.getDay() + 6) % 7]}`;
  }

  function formatDateLong(value) {
    const date = fromISO(value);
    if (!date) return '';
    return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${formatWeekday(value)}`;
  }

  function formatShortDate(value) {
    const date = fromISO(value);
    if (!date) return '';
    return `${pad(date.getMonth() + 1)}.${pad(date.getDate())}`;
  }

  function formatTimeLabel(value) {
    return validTime(value) ? value : '时间待定';
  }

  function combineDateTime(dateValue, timeValue) {
    const date = fromISO(dateValue);
    if (!date) return null;
    const [hour, minute] = validTime(timeValue) ? timeValue.split(':').map(Number) : [0, 0];
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, minute, 0, 0);
  }

  function dayDiff(fromValue, toValue) {
    const from = fromISO(fromValue);
    const to = fromISO(toValue);
    if (!from || !to) return 0;
    const fromUtc = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
    const toUtc = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
    return Math.round((toUtc - fromUtc) / 86400000);
  }

  function relativeDay(value) {
    const diff = dayDiff(todayISO(), value);
    if (diff === 0) return '今天';
    if (diff === 1) return '明天';
    if (diff === 2) return '后天';
    if (diff > 2) return `${diff} 天后`;
    if (diff === -1) return '昨天';
    return `${Math.abs(diff)} 天前`;
  }

  function absoluteTimeLabel(date) {
    return `${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeImage(value) {
    if (typeof value !== 'string') return '';
    const text = value.trim();
    if (!text) return '';
    if (text.startsWith('data:image/')) return text;
    if (text.startsWith('assets/')) return text;
    return '';
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function roundHalf(value) {
    return Math.round(value * 2) / 2;
  }

  function displayRating(value) {
    const number = Number(value) || 0;
    return Number.isInteger(number) ? `${number}.0` : number.toFixed(1);
  }

  function icon(name, className = '') {
    return `<svg class="icon ${className}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  }

  function dessert(name, className = '') {
    return `<svg class="dessert ${className}" aria-hidden="true"><use href="#${name}"></use></svg>`;
  }

  function advanceLabel(minutes) {
    const value = Number(minutes) || 0;
    if (value === 0) return '准时';
    if (value < 60) return `提前 ${value} 分钟`;
    if (value < 1440) {
      const hours = value / 60;
      return `提前 ${Number.isInteger(hours) ? hours : hours.toFixed(1)} 小时`;
    }
    const days = value / 1440;
    return `提前 ${Number.isInteger(days) ? days : days.toFixed(1)} 天`;
  }

  function makeId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `show-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  }

  function typeConfig(type) {
    return TYPE_CONFIG[type] || TYPE_CONFIG['其他'];
  }

  function statusConfig(status) {
    return STATUS_CONFIG[status] || STATUS_CONFIG.upcoming;
  }

  function findShow(id) {
    return state.shows.find((show) => show.id === id) || null;
  }

  function demoCount() {
    return state.shows.filter((show) => show.demo).length;
  }

  /* =========================================================
     数据整理
     ========================================================= */

  function normalizeShow(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const title = String(raw.title || '').trim().slice(0, 80);
    if (!title) return null;

    const type = TYPES.includes(raw.type) ? raw.type : '其他';
    const status = STATUS_CONFIG[raw.status] ? raw.status : 'upcoming';
    const showDate = validISO(raw.showDate) ? raw.showDate : '';
    const showTime = showDate && validTime(raw.showTime) ? raw.showTime : (showDate ? '19:30' : '');
    const ticketDate = validISO(raw.ticketDate) ? raw.ticketDate : '';
    const ticketTime = ticketDate && validTime(raw.ticketTime) ? raw.ticketTime : (ticketDate ? '12:00' : '');
    const ratingSource = Number(raw.rating);
    const rating = Number.isFinite(ratingSource) ? clamp(roundHalf(ratingSource), 0, 10) : 0;
    const photos = Array.isArray(raw.photos)
      ? raw.photos.map(safeImage).filter(Boolean).slice(0, 4)
      : [];
    const id = typeof raw.id === 'string' && /^[A-Za-z0-9_-]{3,120}$/.test(raw.id)
      ? raw.id
      : makeId();
    const createdAt = typeof raw.createdAt === 'string' && raw.createdAt
      ? raw.createdAt
      : new Date().toISOString();
    const updatedAt = typeof raw.updatedAt === 'string' && raw.updatedAt
      ? raw.updatedAt
      : createdAt;

    return {
      id,
      title,
      type,
      status,
      poster: safeImage(raw.poster),
      photos,
      showDate,
      showTime: status === 'wishlist' && !showDate ? '' : showTime,
      ticketDate,
      ticketTime,
      venue: String(raw.venue || '').trim().slice(0, 80),
      floor: String(raw.floor || '').trim().slice(0, 30),
      seat: String(raw.seat || '').trim().slice(0, 50),
      rating: status === 'watched' ? rating : 0,
      showReminder: Boolean(showDate) && status !== 'watched' && raw.showReminder !== false,
      ticketReminder: Boolean(ticketDate) && status !== 'watched' && raw.ticketReminder !== false,
      demo: Boolean(raw.demo),
      createdAt,
      updatedAt
    };
  }

  function normalizeSettings(raw) {
    const showAdvance = Number(raw && raw.showAdvance);
    const ticketAdvance = Number(raw && raw.ticketAdvance);
    return {
      showAdvance: ADVANCE_VALUES.has(showAdvance) ? showAdvance : DEFAULT_SETTINGS.showAdvance,
      ticketAdvance: ADVANCE_VALUES.has(ticketAdvance) ? ticketAdvance : DEFAULT_SETTINGS.ticketAdvance
    };
  }

  function normalizeAllShows(list) {
    const result = [];
    const ids = new Set();
    (Array.isArray(list) ? list : []).forEach((raw) => {
      const show = normalizeShow(raw);
      if (!show || ids.has(show.id)) return;
      ids.add(show.id);
      result.push(show);
    });
    return result;
  }

  function buildDemoShows() {
    const today = todayISO();
    const now = new Date().toISOString();
    return [
      normalizeShow({
        id: 'demo-mint',
        title: '薄荷糖奇遇',
        type: '音乐剧',
        status: 'watched',
        poster: 'assets/demo/poster-mint.svg',
        photos: ['assets/demo/photo-mint.svg', 'assets/demo/photo-mint-2.svg'],
        showDate: addDays(today, -8),
        showTime: '19:30',
        venue: '星糖大剧院',
        floor: '一层',
        seat: '池座 7排 12号',
        rating: 9.5,
        showReminder: false,
        ticketReminder: false,
        demo: true,
        createdAt: now,
        updatedAt: now
      }),
      normalizeShow({
        id: 'demo-strawberry',
        title: '草莓奶油号',
        type: '话剧',
        status: 'watched',
        poster: 'assets/demo/poster-strawberry.svg',
        photos: ['assets/demo/photo-strawberry.svg'],
        showDate: addDays(today, -16),
        showTime: '19:30',
        venue: '云朵小剧场',
        floor: '三层',
        seat: 'B 区 3排 8号',
        rating: 8.5,
        showReminder: false,
        ticketReminder: false,
        demo: true,
        createdAt: now,
        updatedAt: now
      }),
      normalizeShow({
        id: 'demo-moon',
        title: '月桂糖霜',
        type: '舞剧',
        status: 'upcoming',
        poster: 'assets/demo/poster-moon.svg',
        photos: [],
        showDate: addDays(today, 4),
        showTime: '19:30',
        ticketDate: addDays(today, 1),
        ticketTime: '12:00',
        venue: '月光歌剧院',
        floor: '二层',
        seat: '楼座 2排 5号',
        showReminder: true,
        ticketReminder: true,
        demo: true,
        createdAt: now,
        updatedAt: now
      }),
      normalizeShow({
        id: 'demo-pop',
        title: '跳跳糖',
        type: '舞蹈剧场',
        status: 'upcoming',
        poster: 'assets/demo/poster-pop.svg',
        photos: [],
        showDate: addDays(today, 9),
        showTime: '14:30',
        ticketDate: addDays(today, 2),
        ticketTime: '10:00',
        venue: '薄荷黑匣子',
        floor: '一层',
        seat: '自由席',
        showReminder: true,
        ticketReminder: true,
        demo: true,
        createdAt: now,
        updatedAt: now
      }),
      normalizeShow({
        id: 'demo-cloud',
        title: '奶油云朵音乐会',
        type: '音乐会',
        status: 'wishlist',
        poster: 'assets/demo/poster-cloud.svg',
        photos: [],
        showDate: '',
        ticketDate: addDays(today, 5),
        ticketTime: '11:00',
        venue: '日落音乐厅',
        showReminder: false,
        ticketReminder: true,
        demo: true,
        createdAt: now,
        updatedAt: now
      })
    ].filter(Boolean);
  }

  /* =========================================================
     本地存储：IndexedDB 优先，localStorage 兜底
     ========================================================= */

  function localAvailable() {
    try {
      const key = '__saeran_storage_test__';
      window.localStorage.setItem(key, '1');
      window.localStorage.removeItem(key);
      return true;
    } catch (error) {
      return false;
    }
  }

  function openDatabase() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('shows')) {
          db.createObjectStore('shows', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('IndexedDB open failed'));
      request.onblocked = () => reject(new Error('IndexedDB blocked'));
    });
  }

  function idbGetAll(storeName) {
    return new Promise((resolve, reject) => {
      const tx = database.transaction(storeName, 'readonly');
      const request = tx.objectStore(storeName).getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error || new Error('IndexedDB read failed'));
      tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
    });
  }

  function idbPut(storeName, value) {
    return new Promise((resolve, reject) => {
      const tx = database.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed'));
      tx.onabort = () => reject(tx.error || new Error('IndexedDB write aborted'));
    });
  }

  function idbDelete(storeName, key) {
    return new Promise((resolve, reject) => {
      const tx = database.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('IndexedDB delete failed'));
      tx.onabort = () => reject(tx.error || new Error('IndexedDB delete aborted'));
    });
  }

  function idbReplaceAll(shows, settings, seeded) {
    return new Promise((resolve, reject) => {
      const tx = database.transaction(['shows', 'meta'], 'readwrite');
      const showsStore = tx.objectStore('shows');
      const metaStore = tx.objectStore('meta');
      showsStore.clear();
      shows.forEach((show) => showsStore.put(show));
      metaStore.put({ key: 'settings', value: settings });
      metaStore.put({ key: 'seeded', value: Boolean(seeded) });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('IndexedDB replace failed'));
      tx.onabort = () => reject(tx.error || new Error('IndexedDB replace aborted'));
    });
  }

  function localSnapshot(shows, settings, seeded) {
    return JSON.stringify({
      app: 'saeran-theater',
      version: 1,
      shows,
      settings,
      seeded: Boolean(seeded)
    });
  }

  async function storageReplaceAll(shows, settings, seeded) {
    if (storageBackend === 'idb' && database) {
      await idbReplaceAll(shows, settings, seeded);
      return;
    }
    const snapshot = localSnapshot(shows, settings, seeded);
    if (storageBackend === 'local') {
      window.localStorage.setItem(LS_KEY, snapshot);
    } else {
      memoryStore = { shows, settings, seeded: Boolean(seeded) };
    }
  }

  async function storagePutShow(show, nextShows) {
    if (storageBackend === 'idb' && database) {
      await idbPut('shows', show);
      return;
    }
    if (storageBackend === 'local') {
      window.localStorage.setItem(LS_KEY, localSnapshot(nextShows, state.settings, state.seeded));
    } else {
      memoryStore = { shows: nextShows, settings: state.settings, seeded: state.seeded };
    }
  }

  async function storageDeleteShow(id, nextShows) {
    if (storageBackend === 'idb' && database) {
      await idbDelete('shows', id);
      return;
    }
    if (storageBackend === 'local') {
      window.localStorage.setItem(LS_KEY, localSnapshot(nextShows, state.settings, state.seeded));
    } else {
      memoryStore = { shows: nextShows, settings: state.settings, seeded: state.seeded };
    }
  }

  async function storageSaveSettings(settings) {
    if (storageBackend === 'idb' && database) {
      await idbPut('meta', { key: 'settings', value: settings });
      return;
    }
    if (storageBackend === 'local') {
      window.localStorage.setItem(LS_KEY, localSnapshot(state.shows, settings, state.seeded));
    } else {
      memoryStore = { shows: state.shows, settings, seeded: state.seeded };
    }
  }

  async function initStorage() {
    let loadedFromIdb = false;
    let localOk = false;

    if ('indexedDB' in window) {
      try {
        database = await openDatabase();
        storageBackend = 'idb';
        const storedShows = await idbGetAll('shows');
        const metaRows = await idbGetAll('meta');
        const meta = {};
        metaRows.forEach((row) => {
          if (row && typeof row.key === 'string') meta[row.key] = row.value;
        });
        state.shows = normalizeAllShows(storedShows);
        state.settings = normalizeSettings(meta.settings);
        state.seeded = meta.seeded === true;
        loadedFromIdb = true;
      } catch (error) {
        console.warn('IndexedDB 不可用，尝试本地兜底', error);
        database = null;
        storageBackend = 'memory';
      }
    }

    if (!loadedFromIdb) {
      localOk = localAvailable();
      storageBackend = localOk ? 'local' : 'memory';
      if (localOk) {
        try {
          const raw = window.localStorage.getItem(LS_KEY);
          if (raw) {
            const saved = JSON.parse(raw);
            state.shows = normalizeAllShows(saved && saved.shows);
            state.settings = normalizeSettings(saved && saved.settings);
            state.seeded = Boolean(saved && saved.seeded);
          }
        } catch (error) {
          console.warn('本地数据读取失败', error);
          state.shows = [];
          state.settings = { ...DEFAULT_SETTINGS };
          state.seeded = false;
        }
      }
    }

    if (!state.seeded) {
      const demos = buildDemoShows();
      state.shows = demos;
      state.settings = { ...DEFAULT_SETTINGS };
      state.seeded = true;
      try {
        await storageReplaceAll(state.shows, state.settings, true);
      } catch (error) {
        console.warn('示例数据保存失败', error);
      }
    }
  }

  /* =========================================================
     提醒事件与通知
     ========================================================= */

  function getReminderEvents() {
    const events = [];
    state.shows.forEach((show) => {
      const status = statusConfig(show.status);
      if (show.status === 'watched') return;

      if (show.showDate && show.showReminder) {
        const time = validTime(show.showTime) ? show.showTime : '19:30';
        const target = combineDateTime(show.showDate, time);
        if (target) {
          const advance = state.settings.showAdvance;
          events.push({
            key: `${show.id}:show:${show.showDate}T${time}`,
            kind: 'show',
            show,
            date: show.showDate,
            time,
            target,
            advance,
            trigger: new Date(target.getTime() - advance * 60000),
            label: '观演提醒'
          });
        }
      }

      if (show.ticketDate && show.ticketReminder) {
        const time = validTime(show.ticketTime) ? show.ticketTime : '12:00';
        const target = combineDateTime(show.ticketDate, time);
        if (target) {
          const advance = state.settings.ticketAdvance;
          events.push({
            key: `${show.id}:ticket:${show.ticketDate}T${time}`,
            kind: 'ticket',
            show,
            date: show.ticketDate,
            time,
            target,
            advance,
            trigger: new Date(target.getTime() - advance * 60000),
            label: '开票提醒'
          });
        }
      }
    });
    events.sort((a, b) => a.target - b.target);
    return events;
  }

  function upcomingReminderEvents() {
    const now = Date.now();
    return getReminderEvents().filter((event) => event.target.getTime() >= now);
  }

  function notificationPermission() {
    if (!('Notification' in window)) return 'unsupported';
    return window.Notification.permission;
  }

  function notificationControl() {
    const permission = notificationPermission();
    if (permission === 'unsupported') {
      return `<span class="status-pill status-off">${icon('bell')}<span>不支持通知</span></span>`;
    }
    if (permission === 'granted') {
      return `<span class="status-pill status-on">${icon('check')}<span>通知已开启</span></span>`;
    }
    if (permission === 'denied') {
      return `<span class="status-pill status-off">${icon('bell')}<span>通知被拒绝</span></span>`;
    }
    return `<button class="soft-btn notify-btn" type="button" data-action="enable-notifications">${icon('bell')}<span>开启通知</span></button>`;
  }

  function readFiredReminders() {
    try {
      const raw = window.localStorage.getItem(FIRED_KEY);
      if (raw) return JSON.parse(raw);
    } catch (error) {
      // localStorage may be blocked on file://
    }
    return { ...remoteFired };
  }

  function writeFiredReminders(value) {
    remoteFired = value;
    try {
      window.localStorage.setItem(FIRED_KEY, JSON.stringify(value));
    } catch (error) {
      // Keep the in-memory copy when localStorage is unavailable.
    }
  }

  function clearFiredReminders() {
    remoteFired = {};
    try {
      window.localStorage.removeItem(FIRED_KEY);
    } catch (error) {
      // Ignore blocked storage.
    }
  }

  function reminderToastText(event) {
    return `${event.label} · 《${event.show.title}》 · ${relativeDay(event.date)} ${event.time}${event.show.venue ? ` · ${event.show.venue}` : ''}`;
  }

  async function sendSystemNotification(event) {
    if (notificationPermission() !== 'granted') return;
    const title = event.label;
    const body = `《${event.show.title}》 · ${relativeDay(event.date)} ${event.time}`;
    const options = {
      body,
      icon: new URL('assets/icon-192.png', window.location.href).href,
      badge: new URL('assets/icon-192.png', window.location.href).href,
      tag: event.key,
      renotify: false,
      data: { url: window.location.href }
    };

    if ('serviceWorker' in navigator) {
      try {
        const registration = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise((resolve) => setTimeout(() => resolve(null), 800))
        ]);
        if (registration && typeof registration.showNotification === 'function') {
          await registration.showNotification(title, options);
          return;
        }
      } catch (error) {
        // Fall through to the Notification constructor.
      }
    }

    try {
      const notification = new window.Notification(title, options);
      notification.onclick = () => {
        window.focus();
        notification.close();
      };
    } catch (error) {
      // Some mobile browsers only allow notifications through a service worker.
    }
  }

  function deliverReminder(event) {
    showToast(reminderToastText(event), { iconName: 'bell', duration: 6500 });
    sendSystemNotification(event);
  }

  function checkReminders() {
    const events = getReminderEvents();
    const now = Date.now();
    const activeKeys = new Set(events.map((event) => event.key));
    const fired = readFiredReminders();
    let changed = false;

    Object.keys(fired).forEach((key) => {
      if (!activeKeys.has(key)) {
        delete fired[key];
        changed = true;
      }
    });

    events.forEach((event) => {
      if (fired[event.key]) return;
      const triggerAt = event.trigger.getTime();
      const targetAt = event.target.getTime();
      if (now >= triggerAt && now <= targetAt + 5 * 60000) {
        deliverReminder(event);
        fired[event.key] = now;
        changed = true;
      }
    });

    if (changed) writeFiredReminders(fired);
  }

  function startReminderLoop() {
    if (reminderTimer) window.clearInterval(reminderTimer);
    reminderTimer = window.setInterval(checkReminders, 30000);
    window.setTimeout(checkReminders, 1500);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) checkReminders();
    });
  }

  async function enableNotifications() {
    const permission = notificationPermission();
    if (permission === 'unsupported') {
      showToast('当前浏览器不支持通知', { iconName: 'bell' });
      return;
    }
    if (permission === 'denied') {
      showToast('请在浏览器设置中允许通知', { iconName: 'bell' });
      renderApp();
      return;
    }
    if (permission === 'granted') {
      showToast('通知已开启', { iconName: 'bell' });
      checkReminders();
      renderApp();
      return;
    }
    try {
      const result = await window.Notification.requestPermission();
      if (result === 'granted') {
        showToast('通知已开启', { iconName: 'bell' });
        checkReminders();
      } else {
        showToast('通知未开启', { iconName: 'bell' });
      }
    } catch (error) {
      showToast('通知开启失败', { iconName: 'bell' });
    }
    renderApp();
  }

  /* =========================================================
     页面骨架
     ========================================================= */

  function currentViewFromHash() {
    const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0];
    return VIEW_TITLES[raw] ? raw : 'calendar';
  }

  function pageHead({ title, count = '', actions = '' }) {
    const viewKey = Object.keys(VIEW_TITLES).find((key) => VIEW_TITLES[key] === title) || 'calendar';
    const config = VIEW_ICONS[viewKey] || VIEW_ICONS.calendar;
    return `
      <div class="page-head">
        <div class="page-title-wrap">
          <span class="page-title-icon ${config.tone}">${dessert(config.motif)}</span>
          <h1 class="page-title">${escapeHtml(title)}</h1>
          ${count ? `<span class="title-count">${escapeHtml(count)}</span>` : ''}
        </div>
        ${actions ? `<div class="page-actions">${actions}</div>` : ''}
      </div>
    `;
  }

  function addButton(date = '') {
    return `<button class="primary-btn page-add-btn" type="button" data-action="add-show"${date ? ` data-date="${escapeHtml(date)}"` : ''}>${icon('plus')}<span>新增剧目</span></button>`;
  }

  function updateNavHighlights() {
    $$('[data-nav]').forEach((item) => {
      const active = item.dataset.nav === ui.view;
      item.classList.toggle('is-active', active);
      if (active) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
  }

  function updateNavCounts() {
    const counts = {
      library: state.shows.length,
      reminders: upcomingReminderEvents().length
    };
    $$('[data-nav-count]').forEach((badge) => {
      const count = counts[badge.dataset.navCount] || 0;
      badge.textContent = count > 99 ? '99+' : String(count);
      badge.hidden = count === 0;
    });
  }

  function nextUpcomingShow() {
    const now = Date.now();
    return state.shows
      .filter((show) => show.showDate && show.status !== 'watched')
      .map((show) => ({
        show,
        target: combineDateTime(show.showDate, show.showTime || '19:30')
      }))
      .filter((item) => item.target && item.target.getTime() >= now)
      .sort((a, b) => a.target - b.target)[0]?.show || null;
  }

  function renderSidebarFoot() {
    const show = nextUpcomingShow();
    if (!show) {
      els.sidebarFoot.innerHTML = `<div class="sidebar-doodle" aria-hidden="true">${dessert('d-cake')}</div>`;
      return;
    }
    const date = fromISO(show.showDate);
    const dateText = `${date.getMonth() + 1}月${date.getDate()}日 ${formatWeekday(show.showDate)}${show.showTime ? ` · ${show.showTime}` : ''}`;
    els.sidebarFoot.innerHTML = `
      <div class="next-card">
        ${dessert('d-icecream', 'next-deco')}
        <span class="next-kicker">下一场</span>
        <strong class="next-date">${escapeHtml(dateText)}</strong>
        <button class="next-name" type="button" data-action="open-show" data-id="${escapeHtml(show.id)}">${escapeHtml(show.title)}</button>
      </div>
    `;
  }

  function renderApp({ resetScroll = false } = {}) {
    ui.view = currentViewFromHash();
    updateNavHighlights();
    updateNavCounts();
    renderSidebarFoot();

    if (ui.view === 'calendar') {
      els.viewRoot.innerHTML = renderCalendarView();
    } else if (ui.view === 'library') {
      els.viewRoot.innerHTML = renderLibraryView();
    } else if (ui.view === 'reminders') {
      els.viewRoot.innerHTML = renderRemindersView();
    } else {
      els.viewRoot.innerHTML = renderSettingsView();
    }

    document.title = `${VIEW_TITLES[ui.view]} · 和Saeran走进剧场`;
    updateNavHighlights();
    if (resetScroll) window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /* =========================================================
     封面与标签
     ========================================================= */

  function coverMarkup(show, extraClass = '') {
    const config = typeConfig(show.type);
    const image = show.poster
      ? `<img src="${escapeHtml(show.poster)}" alt="" loading="lazy" decoding="async">`
      : '';
    return `<span class="cover ${extraClass} tone-${config.tone}"><span class="cover-fallback">${dessert(config.motif)}</span>${image}</span>`;
  }

  function statusBadge(show, chip = false) {
    const config = statusConfig(show.status);
    return `<span class="${chip ? 'status-chip' : 'badge badge-status'} ${config.badge}">${config.label}</span>`;
  }

  function typeBadge(show) {
    return `<span class="badge badge-type">${escapeHtml(show.type)}</span>`;
  }

  function ratingText(show) {
    return show.rating > 0 ? displayRating(show.rating) : '未评分';
  }

  /* =========================================================
     日历
     ========================================================= */

  function getMonthDays(monthDate) {
    const first = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
    const total = Math.ceil((offset + daysInMonth) / 7) * 7;
    const start = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1 - offset);
    return Array.from({ length: total }, (_, index) => {
      return new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
    });
  }

  function showsOnDate(dateValue) {
    return state.shows
      .filter((show) => show.showDate === dateValue)
      .sort((a, b) => {
        const timeCompare = (a.showTime || '').localeCompare(b.showTime || '');
        if (timeCompare !== 0) return timeCompare;
        return a.title.localeCompare(b.title, 'zh-CN');
      });
  }

  function dayEventMarkup(show) {
    const locationParts = [show.venue, show.floor, show.seat].filter(Boolean);
    const location = locationParts.join(' · ');
    return `
      <article class="day-event">
        <button class="day-event-main" type="button" data-action="open-show" data-id="${escapeHtml(show.id)}">
          ${coverMarkup(show, 'cover--small')}
          <span class="day-event-body">
            <span class="day-event-top">
              ${statusBadge(show, true)}
              <span class="type-label">${escapeHtml(show.type)}</span>
            </span>
            <strong class="day-event-title">${escapeHtml(show.title)}</strong>
            <span class="meta-line">${icon('clock')}<span>${escapeHtml(formatTimeLabel(show.showTime))}</span></span>
            ${location ? `<span class="meta-line">${icon('pin')}<span>${escapeHtml(location)}</span></span>` : ''}
          </span>
        </button>
      </article>
    `;
  }

  function renderCalendarView() {
    const month = ui.calendarMonth;
    const days = getMonthDays(month);
    const monthShows = state.shows.filter((show) => {
      const date = fromISO(show.showDate);
      return date && sameMonth(date, month);
    });
    const selectedShows = showsOnDate(ui.selectedDate);
    const today = todayISO();

    const cells = days.map((date) => {
      const dateValue = toISO(date);
      const dayShows = showsOnDate(dateValue);
      const inMonth = sameMonth(date, month);
      const selected = dateValue === ui.selectedDate;
      const isToday = dateValue === today;
      const cover = dayShows.length ? coverMarkup(dayShows[0], 'cover--cell') : '';
      const more = dayShows.length > 1 ? `<span class="cell-more">+${dayShows.length - 1}</span>` : '';
      const label = `${formatMonthDay(dateValue)} ${formatWeekday(dateValue)}，${dayShows.length ? `${dayShows.length} 场演出` : '没有演出'}`;
      return `
        <button
          class="day-cell${inMonth ? '' : ' is-other'}${selected ? ' is-selected' : ''}${isToday ? ' is-today' : ''}${dayShows.length ? ' has-show' : ''}"
          type="button"
          data-action="select-date"
          data-date="${dateValue}"
          aria-pressed="${selected ? 'true' : 'false'}"
          aria-label="${escapeHtml(label)}"
        >
          <span class="cell-spacer" aria-hidden="true"></span>
          ${cover}
          <span class="day-num">${date.getDate()}</span>
          ${more}
        </button>
      `;
    }).join('');

    const weekdays = WEEKDAYS.map((day, index) => {
      return `<span class="weekday${index >= 5 ? ' is-weekend' : ''}">${day}</span>`;
    }).join('');

    const events = selectedShows.length
      ? `<div class="day-events">${selectedShows.map(dayEventMarkup).join('')}</div>`
      : `
        <div class="empty-state empty-day">
          ${dessert('d-macaron', 'empty-art')}
          <strong>这一天没有安排</strong>
        </div>
      `;

    return `
      ${pageHead({
        title: '观剧日历',
        count: `本月 ${monthShows.length} 场`,
        actions: addButton(ui.selectedDate)
      })}
      <div class="calendar-layout">
        <section class="panel calendar-panel" aria-label="月历">
          <div class="calendar-head">
            <div class="month-switch">
              <button class="icon-btn subtle" type="button" data-action="month-prev" aria-label="上个月">${icon('chevron-left')}</button>
              <h2 class="month-title">${escapeHtml(monthTitle(month))}</h2>
              <button class="icon-btn subtle" type="button" data-action="month-next" aria-label="下个月">${icon('chevron-right')}</button>
            </div>
            <div class="month-tools">
              <button class="today-btn" type="button" data-action="today">今天</button>
            </div>
          </div>
          <div class="weekdays">${weekdays}</div>
          <div class="calendar-grid${monthShows.length ? ' has-shows' : ''}">${cells}</div>
        </section>

        <aside class="panel day-panel" aria-label="选中日期">
          <div class="day-head">
            <div>
              <span class="day-overline">${escapeHtml(relativeDay(ui.selectedDate))}</span>
              <h2 class="day-title">${escapeHtml(formatMonthDay(ui.selectedDate))} <small>${escapeHtml(formatWeekday(ui.selectedDate))}</small></h2>
            </div>
            <button class="icon-btn" type="button" data-action="add-show" data-date="${escapeHtml(ui.selectedDate)}" aria-label="在这一天新增剧目">${icon('plus')}</button>
          </div>
          ${events}
          <span class="day-doodle" aria-hidden="true">${dessert('d-icecream')}</span>
        </aside>
      </div>
    `;
  }

  function selectDate(dateValue) {
    if (!validISO(dateValue)) return;
    ui.selectedDate = dateValue;
    const date = fromISO(dateValue);
    if (!sameMonth(date, ui.calendarMonth)) ui.calendarMonth = startOfMonth(date);
    renderApp();
  }

  function changeMonth(direction) {
    const next = new Date(ui.calendarMonth.getFullYear(), ui.calendarMonth.getMonth() + direction, 1);
    ui.calendarMonth = next;
    const now = new Date();
    ui.selectedDate = sameMonth(next, now) ? todayISO() : toISO(next);
    renderApp();
  }

  function goToday() {
    const now = new Date();
    ui.calendarMonth = startOfMonth(now);
    ui.selectedDate = todayISO();
    renderApp();
  }

  /* =========================================================
     我的剧目
     ========================================================= */

  function filterLibraryShows() {
    const query = ui.librarySearch.trim().toLowerCase();
    let list = state.shows.slice();
    if (ui.libraryFilter !== 'all') {
      list = list.filter((show) => show.status === ui.libraryFilter);
    }
    if (ui.libraryType !== 'all') {
      list = list.filter((show) => show.type === ui.libraryType);
    }
    if (query) {
      list = list.filter((show) => {
        return [show.title, show.type, show.venue, show.floor, show.seat, statusConfig(show.status).label]
          .some((item) => String(item || '').toLowerCase().includes(query));
      });
    }

    return list.sort((a, b) => {
      const aDate = a.showDate || '';
      const bDate = b.showDate || '';
      if (aDate && bDate) {
        const compare = aDate.localeCompare(bDate) || (a.showTime || '').localeCompare(b.showTime || '');
        return ui.libraryFilter === 'upcoming' ? compare : -compare;
      }
      if (aDate) return -1;
      if (bDate) return 1;
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
  }

  function cardMarkup(show) {
    const meta = [];
    meta.push(show.showDate ? formatMonthDay(show.showDate) : '日期待定');
    if (show.venue) meta.push(show.venue);
    const rating = show.status === 'watched' && show.rating > 0
      ? `<span class="rating-pill">${icon('star')}<span>${displayRating(show.rating)}</span></span>`
      : '';
    return `
      <button class="show-card" type="button" data-action="open-show" data-id="${escapeHtml(show.id)}">
        <span class="show-card-cover">
          ${coverMarkup(show, 'cover--card')}
          ${typeBadge(show)}
          ${statusBadge(show)}
          ${rating}
        </span>
        <span class="card-body">
          <span class="card-title">${escapeHtml(show.title)}</span>
          <span class="card-meta">
            <span>${escapeHtml(meta[0])}</span>
            ${meta[1] ? `<span class="meta-dot">·</span><span>${escapeHtml(meta[1])}</span>` : ''}
            ${show.demo ? '<span class="demo-chip">示例</span>' : ''}
          </span>
        </span>
      </button>
    `;
  }

  function renderLibraryView() {
    const counts = {
      all: state.shows.length,
      watched: state.shows.filter((show) => show.status === 'watched').length,
      upcoming: state.shows.filter((show) => show.status === 'upcoming').length,
      wishlist: state.shows.filter((show) => show.status === 'wishlist').length
    };
    const filterTabs = [
      ['all', '全部'],
      ['watched', '已观演'],
      ['upcoming', '待观演'],
      ['wishlist', '想看']
    ].map(([value, label]) => {
      return `<button class="filter-tab${ui.libraryFilter === value ? ' is-active' : ''}" type="button" data-action="library-filter" data-filter="${value}" aria-pressed="${ui.libraryFilter === value ? 'true' : 'false'}"><span>${label}</span><span class="tab-count">${counts[value]}</span></button>`;
    }).join('');

    const typeOptions = ['all', ...TYPES].map((type) => {
      const label = type === 'all' ? '全部类型' : type;
      return `<option value="${escapeHtml(type)}"${ui.libraryType === type ? ' selected' : ''}>${escapeHtml(label)}</option>`;
    }).join('');

    const list = filterLibraryShows();
    const hasAny = state.shows.length > 0;
    const filtered = ui.libraryFilter !== 'all' || ui.libraryType !== 'all' || Boolean(ui.librarySearch.trim());
    let gridContent = list.map(cardMarkup).join('');

    if (!list.length) {
      if (!hasAny) {
        gridContent = `
          <div class="empty-state empty-library">
            ${dessert('d-icecream', 'empty-art')}
            <strong>还没有剧目</strong>
            <p>点击“新增剧目”记录第一部演出。</p>
            <button class="primary-btn" type="button" data-action="add-show">${icon('plus')}<span>新增剧目</span></button>
          </div>
        `;
      } else {
        gridContent = `
          <div class="empty-state empty-library">
            ${dessert('d-macaron', 'empty-art')}
            <strong>没有找到剧目</strong>
            <p>换一个关键词或筛选条件试试。</p>
            ${filtered ? `<button class="soft-btn" type="button" data-action="clear-library-filters">清除筛选</button>` : ''}
          </div>
        `;
      }
    }

    return `
      ${pageHead({
        title: '我的剧目',
        count: `共 ${state.shows.length} 部`,
        actions: addButton()
      })}
      <div class="library-toolbar">
        <div class="filter-tabs" role="group" aria-label="按状态筛选">${filterTabs}</div>
        <label class="search-box">
          ${icon('search')}
          <span class="visually-hidden">搜索剧目</span>
          <input id="librarySearch" type="search" autocomplete="off" placeholder="搜索剧目、剧场或类型" value="${escapeHtml(ui.librarySearch)}">
        </label>
        <div class="select-wrap type-filter">
          <select id="libraryType" aria-label="按类型筛选">${typeOptions}</select>
          ${icon('chevron-down', 'select-chevron')}
        </div>
      </div>
      <div class="show-grid" id="libraryGrid">${gridContent}</div>
    `;
  }

  function clearLibraryFilters() {
    ui.libraryFilter = 'all';
    ui.libraryType = 'all';
    ui.librarySearch = '';
    renderApp();
  }

  /* =========================================================
     日程提醒
     ========================================================= */

  function reminderEventMarkup(event) {
    const date = fromISO(event.date);
    const venue = event.show.venue ? ` · ${event.show.venue}` : '';
    return `
      <button class="reminder-item" type="button" data-action="open-show" data-id="${escapeHtml(event.show.id)}">
        <span class="reminder-date-block${event.kind === 'ticket' ? ' is-ticket' : ''}">
          <span class="reminder-day">${date ? date.getDate() : ''}</span>
          <span class="reminder-month">${date ? `${date.getMonth() + 1}月` : ''}</span>
        </span>
        ${coverMarkup(event.show, 'cover--tiny')}
        <span class="reminder-body">
          <span class="reminder-title">${escapeHtml(event.show.title)}</span>
          <span class="reminder-meta">${escapeHtml(relativeDay(event.date))} ${escapeHtml(event.time)}${event.kind === 'ticket' ? ' 开票' : ''}${escapeHtml(venue)}</span>
        </span>
        ${icon('chevron-right')}
      </button>
    `;
  }

  function reminderPanel(kind, events, label, iconName, iconClass, advance) {
    const content = events.length
      ? `<div class="reminder-list">${events.map(reminderEventMarkup).join('')}</div>`
      : `
        <div class="empty-state empty-reminder">
          ${dessert(kind === 'show' ? 'd-cake' : 'd-candy', 'empty-art')}
          <strong>${kind === 'show' ? '暂无观演日程' : '暂无开票日程'}</strong>
        </div>
      `;
    return `
      <section class="panel reminder-panel" aria-label="${escapeHtml(label)}">
        <div class="reminder-head">
          <div class="reminder-head-title">
            <span class="reminder-icon ${iconClass}">${icon(iconName)}</span>
            <h2>${escapeHtml(label)}</h2>
          </div>
          <span class="advance-pill">${escapeHtml(advanceLabel(advance))}</span>
        </div>
        ${content}
      </section>
    `;
  }

  function renderRemindersView() {
    const events = upcomingReminderEvents();
    const showEvents = events.filter((event) => event.kind === 'show');
    const ticketEvents = events.filter((event) => event.kind === 'ticket');

    return `
      ${pageHead({
        title: '日程提醒',
        count: `${events.length} 条`,
        actions: `
          ${notificationControl()}
          <button class="soft-btn" type="button" data-action="export-ics"${events.length ? '' : ' disabled'}>${icon('calendar-plus')}<span>导出日历</span></button>
          ${addButton()}
        `
      })}
      <div class="reminder-grid">
        ${reminderPanel('show', showEvents, '观剧日程', 'calendar', '', state.settings.showAdvance)}
        ${reminderPanel('ticket', ticketEvents, '开票日程', 'ticket', 'mint', state.settings.ticketAdvance)}
      </div>
    `;
  }

  /* =========================================================
     数据与设置
     ========================================================= */

  function advanceOptions(selected) {
    return ADVANCE_OPTIONS.map((option) => {
      return `<option value="${option.value}"${option.value === selected ? ' selected' : ''}>${escapeHtml(option.label)}</option>`;
    }).join('');
  }

  function renderSettingsView() {
    const imageCount = state.shows.reduce((total, show) => total + (show.poster ? 1 : 0) + show.photos.length, 0);
    const demos = demoCount();
    const permission = notificationPermission();
    const hint = permission === 'denied'
      ? '请在浏览器站点设置中允许通知。'
      : '应用打开时会弹出提醒；应用关闭后，可将“导出日历”导入系统日历。';

    return `
      ${pageHead({ title: '数据与设置' })}
      <div class="settings-grid">
        <section class="panel settings-card" aria-label="提醒">
          <div class="card-heading">
            <span class="settings-icon">${icon('bell')}</span>
            <h2>提醒</h2>
          </div>
          <div class="settings-row">
            <label class="settings-label" for="showAdvance">观演提醒</label>
            <div class="select-wrap">
              <select id="showAdvance">${advanceOptions(state.settings.showAdvance)}</select>
              ${icon('chevron-down', 'select-chevron')}
            </div>
          </div>
          <div class="settings-row">
            <label class="settings-label" for="ticketAdvance">开票提醒</label>
            <div class="select-wrap">
              <select id="ticketAdvance">${advanceOptions(state.settings.ticketAdvance)}</select>
              ${icon('chevron-down', 'select-chevron')}
            </div>
          </div>
          <div class="settings-row">
            <span class="settings-label">浏览器通知</span>
            ${notificationControl()}
          </div>
          <p class="settings-hint">${escapeHtml(hint)}</p>
        </section>

        <section class="panel settings-card" aria-label="数据">
          <div class="card-heading">
            <span class="settings-icon mint">${icon('calendar')}</span>
            <h2>数据</h2>
          </div>
          <div class="stat-row">
            <div class="stat-tile">
              <strong>${state.shows.length}</strong>
              <span>剧目</span>
            </div>
            <div class="stat-tile">
              <strong>${imageCount}</strong>
              <span>图片</span>
            </div>
          </div>
          <div class="data-actions">
            <button class="soft-btn" type="button" data-action="export-backup">${icon('download')}<span>导出备份</span></button>
            <button class="soft-btn" type="button" data-action="import-backup">${icon('upload')}<span>导入备份</span></button>
          </div>
          <div class="danger-zone">
            ${demos ? `<button class="ghost-btn" type="button" data-action="remove-demo">${icon('trash')}<span>移除示例</span></button>` : ''}
            <button class="ghost-btn danger-text" type="button" data-action="clear-all">${icon('trash')}<span>清空全部数据</span></button>
          </div>
          <p class="settings-hint">数据保存在当前浏览器本地，建议定期导出备份。</p>
        </section>
      </div>
    `;
  }

  async function saveSettings(patch) {
    const next = normalizeSettings({ ...state.settings, ...patch });
    try {
      await storageSaveSettings(next);
      state.settings = next;
      renderApp();
      showToast('已保存');
    } catch (error) {
      console.error(error);
      showToast('设置保存失败');
    }
  }

  /* =========================================================
     弹窗与轻提示
     ========================================================= */

  function syncBodyModalState() {
    document.body.classList.toggle('modal-open', Boolean(document.querySelector('dialog[open]')));
  }

  function openModal(dialog) {
    if (!dialog.open) dialog.showModal();
    syncBodyModalState();
  }

  function closeModal(dialog) {
    if (dialog.open) dialog.close();
    syncBodyModalState();
  }

  function showToast(message, { iconName = 'check', duration = 2800 } = {}) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `${icon(iconName)}<span></span>`;
    toast.querySelector('span').textContent = message;
    els.toastRoot.appendChild(toast);
    window.requestAnimationFrame(() => toast.classList.add('is-visible'));
    window.setTimeout(() => {
      toast.classList.remove('is-visible');
      window.setTimeout(() => toast.remove(), 240);
    }, duration);
  }

  function askConfirm({ title, message, okLabel = '确认', danger = false, iconName = 'd-cake' }) {
    return new Promise((resolve) => {
      els.confirmTitle.textContent = title;
      els.confirmMessage.textContent = message;
      els.confirmOk.textContent = okLabel;
      els.confirmOk.classList.toggle('is-danger', Boolean(danger));
      els.confirmIcon.innerHTML = dessert(iconName);
      els.confirmDialog.returnValue = '';
      const onClose = () => {
        els.confirmDialog.removeEventListener('close', onClose);
        resolve(els.confirmDialog.returnValue === 'confirm');
      };
      els.confirmDialog.addEventListener('close', onClose);
      openModal(els.confirmDialog);
    });
  }

  /* =========================================================
     剧目详情
     ========================================================= */

  function showHasUpcomingReminder(show) {
    const now = Date.now();
    return getReminderEvents().some((event) => event.show.id === show.id && event.target.getTime() >= now);
  }

  function detailMarkup(show) {
    const status = statusConfig(show.status);
    const hasLocation = Boolean(show.venue || show.floor || show.seat);
    const rating = show.status === 'watched'
      ? `<div class="detail-rating"><span class="rating-label">评分</span><strong>${escapeHtml(ratingText(show))}</strong>${show.rating > 0 ? '<span>/ 10</span>' : ''}</div>`
      : '';
    const showDateValue = show.showDate
      ? `${formatDateLong(show.showDate)}${show.showTime ? ` ${show.showTime}` : ''}`
      : '待定';
    const ticketDateValue = show.ticketDate
      ? `${formatDateLong(show.ticketDate)}${show.ticketTime ? ` ${show.ticketTime}` : ''}`
      : '';
    const gallery = show.photos.length
      ? `
        <section class="detail-gallery">
          <h3>剧照</h3>
          <div class="gallery-grid">
            ${show.photos.map((src, index) => `
              <button class="gallery-btn" type="button" data-action="open-lightbox" data-id="${escapeHtml(show.id)}" data-index="${index}" aria-label="查看剧照 ${index + 1}">
                <img src="${escapeHtml(src)}" alt="${escapeHtml(show.title)} 剧照 ${index + 1}" loading="lazy">
              </button>
            `).join('')}
          </div>
        </section>
      `
      : '';

    return `
      <button class="icon-btn detail-close" type="button" data-close-dialog aria-label="关闭">${icon('close')}</button>
      <div class="detail-scroll">
        <div class="detail-grid">
          <div class="detail-cover-wrap">${coverMarkup(show, 'cover--detail')}</div>
          <div class="detail-info">
            <div class="detail-chips">
              ${typeBadge(show)}
              ${statusBadge(show)}
              ${show.demo ? '<span class="badge badge-demo">示例</span>' : ''}
            </div>
            <h2 class="detail-title" id="detailTitle">${escapeHtml(show.title)}</h2>
            ${rating}
            <div class="detail-list">
              <div class="detail-row">
                <span class="detail-row-icon">${icon('calendar')}</span>
                <span class="detail-row-body">
                  <span class="detail-row-label">观演日期</span>
                  <span class="detail-row-value">${escapeHtml(showDateValue)}</span>
                </span>
              </div>
              ${show.status !== 'watched' && ticketDateValue ? `
                <div class="detail-row">
                  <span class="detail-row-icon">${icon('ticket')}</span>
                  <span class="detail-row-body">
                    <span class="detail-row-label">开票日期</span>
                    <span class="detail-row-value">${escapeHtml(ticketDateValue)}</span>
                  </span>
                </div>
              ` : ''}
            </div>
            ${hasLocation ? `
              <div class="detail-seat-grid">
                <div class="detail-seat-item">
                  <span>剧场</span>
                  <strong>${escapeHtml(show.venue || '—')}</strong>
                </div>
                <div class="detail-seat-item">
                  <span>楼层</span>
                  <strong>${escapeHtml(show.floor || '—')}</strong>
                </div>
                <div class="detail-seat-item">
                  <span>座位号</span>
                  <strong>${escapeHtml(show.seat || '—')}</strong>
                </div>
              </div>
            ` : ''}
            <div class="detail-actions">
              <button class="primary-btn" type="button" data-action="edit-show" data-id="${escapeHtml(show.id)}">${icon('edit')}<span>编辑</span></button>
              ${show.status !== 'watched' ? `<button class="soft-btn" type="button" data-action="mark-watched" data-id="${escapeHtml(show.id)}">${icon('check')}<span>记为已观演</span></button>` : ''}
              ${showHasUpcomingReminder(show) ? `<button class="soft-btn" type="button" data-action="export-show-ics" data-id="${escapeHtml(show.id)}">${icon('calendar-plus')}<span>导出日历</span></button>` : ''}
              <button class="ghost-btn danger-text" type="button" data-action="delete-show" data-id="${escapeHtml(show.id)}">${icon('trash')}<span>删除</span></button>
            </div>
          </div>
        </div>
        ${gallery}
      </div>
    `;
  }

  function openShowDetail(id) {
    const show = findShow(id);
    if (!show) return;
    ui.detailId = id;
    els.detailCard.innerHTML = detailMarkup(show);
    openModal(els.detailDialog);
  }

  function openLightbox(showId, index) {
    const show = findShow(showId);
    if (!show) return;
    const src = show.photos[Number(index)];
    if (!src) return;
    els.lightboxImage.src = src;
    els.lightboxImage.alt = `${show.title} 剧照 ${Number(index) + 1}`;
    openModal(els.lightboxDialog);
  }

  /* =========================================================
     剧目表单
     ========================================================= */

  function populateTypes() {
    els.typeInput.innerHTML = TYPES.map((type) => `<option value="${escapeHtml(type)}">${escapeHtml(type)}</option>`).join('');
  }

  function refreshVenueList() {
    const venues = Array.from(new Set(state.shows.map((show) => show.venue).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'zh-CN'));
    els.venueList.innerHTML = venues.map((venue) => `<option value="${escapeHtml(venue)}"></option>`).join('');
  }

  function selectedStatus() {
    const checked = els.statusInputs.find((input) => input.checked);
    return checked ? checked.value : 'upcoming';
  }

  function selectStatus(status) {
    els.statusInputs.forEach((input) => {
      input.checked = input.value === status;
    });
  }

  function toggleReminderSwitch(kind, autoCheck) {
    const dateInput = kind === 'show' ? els.showDateInput : els.ticketDateInput;
    const checkbox = kind === 'show' ? els.showReminder : els.ticketReminder;
    const wasDisabled = checkbox.disabled;
    const hasDate = Boolean(dateInput.value);
    checkbox.disabled = !hasDate;
    if (!hasDate) {
      checkbox.checked = false;
    } else if (wasDisabled && autoCheck) {
      checkbox.checked = true;
    }
  }

  function syncFormVisibility() {
    const status = selectedStatus();
    const watched = status === 'watched';
    els.ratingGroup.hidden = !watched;
    els.ticketGroup.hidden = watched;
    const showReminderLabel = els.showGroup.querySelector('.switch');
    if (showReminderLabel) showReminderLabel.hidden = watched;
    els.showDateInput.required = status !== 'wishlist';
    toggleReminderSwitch('show', false);
    toggleReminderSwitch('ticket', false);
  }

  function refreshFormArt() {
    if (!formDraft) return;
    const type = els.typeInput.value || '其他';
    const config = typeConfig(type);
    const poster = formDraft.poster;
    els.posterPreview.className = `poster-preview cover tone-${config.tone}`;
    els.posterPreview.innerHTML = `
      <span class="cover-fallback">${dessert(config.motif)}</span>
      ${poster ? `<img src="${escapeHtml(poster)}" alt="">` : ''}
    `;
    els.posterPickLabel.textContent = poster ? '更换海报' : '上传海报';
    els.posterClear.hidden = !poster;

    els.photoGrid.innerHTML = formDraft.photos.map((src, index) => `
      <span class="photo-thumb">
        <img src="${escapeHtml(src)}" alt="剧照 ${index + 1}">
        <button class="photo-remove" type="button" data-action="remove-photo" data-index="${index}" aria-label="移除剧照 ${index + 1}">${icon('close')}</button>
      </span>
    `).join('');
    els.photoCount.textContent = `${formDraft.photos.length} / 4`;
    els.addPhotoBtn.hidden = formDraft.photos.length >= 4;
    els.photoInput.disabled = formDraft.photos.length >= 4;
  }

  function updateRatingLabel() {
    const value = Number(els.ratingInput.value) || 0;
    els.ratingValue.textContent = value > 0 ? displayRating(value) : '未评分';
    els.ratingMax.hidden = value <= 0;
    els.ratingValue.classList.toggle('is-empty', value <= 0);
  }

  function fillForm(show) {
    els.titleInput.value = show ? show.title : '';
    els.typeInput.value = show ? show.type : TYPES[0];
    selectStatus(show ? show.status : 'upcoming');
    els.showDateInput.value = show ? show.showDate : '';
    els.showTimeInput.value = show ? show.showTime : '';
    els.ticketDateInput.value = show ? show.ticketDate : '';
    els.ticketTimeInput.value = show ? show.ticketTime : '';
    els.venueInput.value = show ? show.venue : '';
    els.floorInput.value = show ? show.floor : '';
    els.seatInput.value = show ? show.seat : '';
    els.showReminder.checked = show ? Boolean(show.showReminder) : false;
    els.ticketReminder.checked = show ? Boolean(show.ticketReminder) : false;
    els.showReminder.disabled = !els.showDateInput.value;
    els.ticketReminder.disabled = !els.ticketDateInput.value;
    els.ratingInput.value = show && show.rating > 0 ? String(show.rating) : '0';
    updateRatingLabel();
    els.formError.textContent = '';
  }

  function openShowForm({ id = null, date = null, returnToDetail = false, statusOverride = null } = {}) {
    const existing = id ? findShow(id) : null;
    const freshDate = !existing && date && validISO(date) ? date : '';
    const initialStatus = existing
      ? existing.status
      : (statusOverride || (freshDate && freshDate < todayISO() ? 'watched' : 'upcoming'));

    let show = existing && statusOverride
      ? normalizeShow({ ...existing, status: statusOverride, showReminder: false })
      : existing;

    if (!existing) {
      show = {
        title: '',
        type: TYPES[0],
        status: initialStatus,
        poster: '',
        photos: [],
        showDate: freshDate,
        showTime: freshDate ? '19:30' : '',
        ticketDate: '',
        ticketTime: '',
        venue: '',
        floor: '',
        seat: '',
        rating: 0,
        showReminder: Boolean(freshDate && initialStatus !== 'watched' && statusOverride !== 'watched'),
        ticketReminder: false,
        demo: false
      };
      if (statusOverride === 'watched') {
        show.showDate = freshDate || todayISO();
        show.showTime = '19:30';
        show.status = 'watched';
        show.showReminder = false;
      }
    }

    if (statusOverride === 'watched' && show) {
      show = normalizeShow({
        ...show,
        status: 'watched',
        showDate: show.showDate || todayISO(),
        showTime: show.showDate ? (show.showTime || '19:30') : '19:30',
        showReminder: false
      });
    }

    formDraft = {
      poster: show.poster || '',
      photos: show.photos ? show.photos.slice() : [],
      returnToDetail: Boolean(returnToDetail && id),
      editingId: existing ? existing.id : null
    };

    els.showDialogTitle.textContent = existing ? '编辑剧目' : '新增剧目';
    refreshVenueList();
    fillForm(show);
    refreshFormArt();
    syncFormVisibility();
    els.posterClear.hidden = !formDraft.poster;
    openModal(els.showDialog);
    window.setTimeout(() => {
      if (els.showDialog.open) els.titleInput.focus();
    }, 60);
  }

  function buildShowFromForm() {
    const title = els.titleInput.value.trim();
    const status = selectedStatus();
    const showDate = els.showDateInput.value;
    const showTimeValue = els.showTimeInput.value;
    const ticketDate = els.ticketDateInput.value;
    const ticketTimeValue = els.ticketTimeInput.value;
    const existing = formDraft && formDraft.editingId ? findShow(formDraft.editingId) : null;

    if (!title) return { error: '请填写剧名', field: els.titleInput };
    if (status !== 'wishlist' && !validISO(showDate)) {
      return { error: '请填写观演日期', field: els.showDateInput };
    }
    if (showDate && !validISO(showDate)) {
      return { error: '观演日期无效', field: els.showDateInput };
    }
    if (ticketDate && !validISO(ticketDate)) {
      return { error: '开票日期无效', field: els.ticketDateInput };
    }
    if (showDate && showTimeValue && !validTime(showTimeValue)) {
      return { error: '观演时间无效', field: els.showTimeInput };
    }
    if (ticketDate && ticketTimeValue && !validTime(ticketTimeValue)) {
      return { error: '开票时间无效', field: els.ticketTimeInput };
    }
    if (!formDraft.photos || formDraft.photos.length > 4) {
      return { error: '剧照最多 4 张', field: null };
    }

    const type = TYPES.includes(els.typeInput.value) ? els.typeInput.value : '其他';
    const rating = status === 'watched' ? clamp(roundHalf(Number(els.ratingInput.value) || 0), 0, 10) : 0;
    const now = new Date().toISOString();

    return {
      show: {
        id: existing ? existing.id : makeId(),
        title,
        type,
        status,
        poster: formDraft.poster || '',
        photos: formDraft.photos.slice(0, 4),
        showDate: validISO(showDate) ? showDate : '',
        showTime: showDate ? (validTime(showTimeValue) ? showTimeValue : '19:30') : '',
        ticketDate: validISO(ticketDate) ? ticketDate : '',
        ticketTime: ticketDate ? (validTime(ticketTimeValue) ? ticketTimeValue : '12:00') : '',
        venue: els.venueInput.value.trim().slice(0, 80),
        floor: els.floorInput.value.trim().slice(0, 30),
        seat: els.seatInput.value.trim().slice(0, 50),
        rating,
        showReminder: status !== 'watched' && Boolean(showDate) && els.showReminder.checked,
        ticketReminder: status !== 'watched' && Boolean(ticketDate) && els.ticketReminder.checked,
        demo: false,
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now
      }
    };
  }

  function isEditingShow() {
    return Boolean(formDraft && formDraft.editingId);
  }

  async function handleShowSubmit(event) {
    event.preventDefault();
    const result = buildShowFromForm();
    if (result.error) {
      els.formError.textContent = result.error;
      if (result.field) {
        result.field.focus();
        if (typeof result.field.reportValidity === 'function') {
          // The form uses custom errors and is intentionally novalidate.
        }
      }
      return;
    }

    const show = result.show;
    const existing = formDraft && formDraft.editingId;
    const nextShows = existing
      ? state.shows.map((item) => (item.id === show.id ? show : item))
      : [...state.shows, show];

    try {
      await storagePutShow(show, nextShows);
      state.shows = nextShows;
      const returnToDetail = Boolean(formDraft.returnToDetail);
      const editedId = show.id;
      closeModal(els.showDialog);
      formDraft = null;

      if (show.showDate) {
        ui.calendarMonth = startOfMonth(fromISO(show.showDate));
        ui.selectedDate = show.showDate;
      }

      renderApp();
      showToast(existing ? '已保存' : '已添加');
      if (returnToDetail) {
        window.setTimeout(() => openShowDetail(editedId), 80);
      }
    } catch (error) {
      console.error(error);
      els.formError.textContent = '保存失败：本地存储空间不足';
    }
  }

  /* =========================================================
     图片上传与压缩
     ========================================================= */

  async function decodeImage(file) {
    if (typeof window.createImageBitmap === 'function') {
      try {
        return await window.createImageBitmap(file);
      } catch (error) {
        // Fall back to an HTMLImageElement.
      }
    }
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('image-decode-failed'));
      };
      image.src = url;
    });
  }

  async function compressImage(file, maxSide = 1400, quality = 0.82) {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      throw new Error('not-an-image');
    }
    if (file.size > 30 * 1024 * 1024) {
      throw new Error('image-too-large');
    }
    const image = await decodeImage(file);
    const width = image.width || image.naturalWidth;
    const height = image.height || image.naturalHeight;
    if (!width || !height) throw new Error('image-empty');

    const scale = Math.min(1, maxSide / Math.max(width, height));
    const canvasWidth = Math.max(1, Math.round(width * scale));
    const canvasHeight = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvasWidth, canvasHeight);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvasWidth, canvasHeight);
    if (typeof image.close === 'function') image.close();

    let currentQuality = quality;
    let output = canvas.toDataURL('image/jpeg', currentQuality);
    while (output.length > 1400000 && currentQuality > 0.45) {
      currentQuality = Math.max(0.45, currentQuality - 0.08);
      output = canvas.toDataURL('image/jpeg', currentQuality);
    }
    return output;
  }

  function imageErrorMessage(error) {
    if (error && error.message === 'not-an-image') return '请选择图片文件';
    if (error && error.message === 'image-too-large') return '图片不能超过 30 MB';
    return '图片处理失败';
  }

  async function setPosterFromFile(file) {
    if (!file || !formDraft) return;
    try {
      const data = await compressImage(file, 1200, 0.84);
      if (!formDraft) return;
      formDraft.poster = data;
      refreshFormArt();
    } catch (error) {
      showToast(imageErrorMessage(error), { iconName: 'image' });
    }
  }

  async function addPhotosFromFiles(fileList) {
    if (!formDraft) return;
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const remaining = 4 - formDraft.photos.length;
    if (files.length > remaining) {
      showToast('剧照最多 4 张', { iconName: 'image' });
    }
    for (const file of files.slice(0, Math.max(0, remaining))) {
      try {
        const data = await compressImage(file, 1400, 0.82);
        if (!formDraft) break;
        formDraft.photos.push(data);
        refreshFormArt();
      } catch (error) {
        showToast(imageErrorMessage(error), { iconName: 'image' });
      }
    }
  }

  /* =========================================================
     删除、导入与导出
     ========================================================= */

  async function deleteShow(id) {
    const show = findShow(id);
    if (!show) return;
    const confirmed = await askConfirm({
      title: '删除剧目',
      message: `删除《${show.title}》？`,
      okLabel: '删除',
      danger: true,
      iconName: 'd-candy'
    });
    if (!confirmed) return;
    const nextShows = state.shows.filter((item) => item.id !== id);
    try {
      await storageDeleteShow(id, nextShows);
      state.shows = nextShows;
      if (els.detailDialog.open) closeModal(els.detailDialog);
      if (els.lightboxDialog.open) closeModal(els.lightboxDialog);
      renderApp();
      showToast('已删除');
    } catch (error) {
      console.error(error);
      showToast('删除失败');
    }
  }

  async function removeDemoShows() {
    const demos = state.shows.filter((show) => show.demo).length;
    if (!demos) return;
    const confirmed = await askConfirm({
      title: '移除示例剧目',
      message: '将删除示例剧目，保留你自己添加或修改的内容。',
      okLabel: '移除',
      iconName: 'd-cupcake'
    });
    if (!confirmed) return;
    const nextShows = state.shows.filter((show) => !show.demo);
    try {
      await storageReplaceAll(nextShows, state.settings, true);
      state.shows = nextShows;
      renderApp();
      showToast('已移除示例');
    } catch (error) {
      console.error(error);
      showToast('移除失败');
    }
  }

  async function clearAllData() {
    const confirmed = await askConfirm({
      title: '清空全部数据',
      message: '将删除全部剧目、图片和设置，且无法恢复。',
      okLabel: '清空',
      danger: true,
      iconName: 'd-cake'
    });
    if (!confirmed) return;
    try {
      await storageReplaceAll([], { ...DEFAULT_SETTINGS }, true);
      state.shows = [];
      state.settings = { ...DEFAULT_SETTINGS };
      state.seeded = true;
      clearFiredReminders();
      ui.libraryFilter = 'all';
      ui.libraryType = 'all';
      ui.librarySearch = '';
      const now = new Date();
      ui.calendarMonth = startOfMonth(now);
      ui.selectedDate = todayISO();
      renderApp();
      showToast('已清空');
    } catch (error) {
      console.error(error);
      showToast('清空失败');
    }
  }

  function downloadBlob(filename, blob) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function exportBackup() {
    const payload = {
      app: 'saeran-theater',
      version: 1,
      exportedAt: new Date().toISOString(),
      shows: state.shows,
      settings: state.settings
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    downloadBlob(`saeran-theater-backup-${todayISO()}.json`, blob);
    showToast('备份已导出');
  }

  async function handleBackupFile(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data || !Array.isArray(data.shows)) throw new Error('invalid-backup');
      const shows = normalizeAllShows(data.shows);
      if (data.shows.length > 0 && shows.length === 0) throw new Error('invalid-backup');
      const settings = normalizeSettings(data.settings);
      const confirmed = await askConfirm({
        title: '导入备份',
        message: '将覆盖当前全部剧目和设置，是否继续？',
        okLabel: '导入',
        iconName: 'd-cake'
      });
      if (!confirmed) return;
      await storageReplaceAll(shows, settings, true);
      state.shows = shows;
      state.settings = settings;
      state.seeded = true;
      clearFiredReminders();
      ui.libraryFilter = 'all';
      ui.libraryType = 'all';
      ui.librarySearch = '';
      const now = new Date();
      ui.calendarMonth = startOfMonth(now);
      ui.selectedDate = todayISO();
      renderApp();
      showToast('备份已导入');
    } catch (error) {
      console.error(error);
      showToast('备份文件无法读取', { iconName: 'close' });
    } finally {
      els.backupInput.value = '';
    }
  }

  /* =========================================================
     日历文件 (.ics)
     ========================================================= */

  function icsEscape(value) {
    return String(value == null ? '' : value)
      .replace(/\\/g, '\\\\')
      .replace(/\r?\n/g, '\\n')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,');
  }

  function formatIcsUtc(date) {
    return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
  }

  function foldIcsLine(line) {
    const encoder = new TextEncoder();
    const text = String(line);
    if (encoder.encode(text).length <= 75) return text;
    const parts = [];
    let current = '';
    let bytes = 0;
    for (const character of text) {
      const length = encoder.encode(character).length;
      const limit = parts.length ? 74 : 75;
      if (bytes + length > limit) {
        parts.push(current);
        current = ` ${character}`;
        bytes = 1 + length;
      } else {
        current += character;
        bytes += length;
      }
    }
    if (current) parts.push(current);
    return parts.join('\r\n');
  }

  function buildIcs(events) {
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Saeran Theater//CN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:和Saeran走进剧场'
    ];
    const stamp = formatIcsUtc(new Date());

    events.forEach((event) => {
      const show = event.show;
      const isShow = event.kind === 'show';
      const summary = isShow ? `观演 · 《${show.title}》` : `开票 · 《${show.title}》`;
      const location = [show.venue, show.floor, show.seat].filter(Boolean).join(' · ');
      const start = event.target;
      const end = new Date(start.getTime() + (isShow ? 120 : 30) * 60000);
      const trigger = event.advance > 0 ? `-PT${event.advance}M` : 'PT0M';
      lines.push(
        'BEGIN:VEVENT',
        `UID:${show.id}-${event.kind}-${event.date.replace(/-/g, '')}T${event.time.replace(':', '')}@saeran-theater.local`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${formatIcsUtc(start)}`,
        `DTEND:${formatIcsUtc(end)}`,
        `SUMMARY:${icsEscape(summary)}`
      );
      if (location) lines.push(`LOCATION:${icsEscape(location)}`);
      if (show.type) lines.push(`DESCRIPTION:${icsEscape(show.type)}`);
      lines.push(
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${icsEscape(summary)}`,
        `TRIGGER:${trigger}`,
        'END:VALARM',
        'END:VEVENT'
      );
    });

    lines.push('END:VCALENDAR');
    return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
  }

  function safeFilename(value) {
    const cleaned = String(value || '').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 36);
    return cleaned || '剧目';
  }

  function exportIcsEvents(events, filename) {
    if (!events.length) {
      showToast('暂无可导出的日程', { iconName: 'calendar' });
      return;
    }
    const blob = new Blob([buildIcs(events)], { type: 'text/calendar;charset=utf-8' });
    downloadBlob(filename, blob);
    showToast('日历已导出', { iconName: 'calendar' });
  }

  function exportRemindersIcs() {
    const events = upcomingReminderEvents();
    exportIcsEvents(events, `saeran-theater-reminders-${todayISO()}.ics`);
  }

  function exportShowIcs(id) {
    const show = findShow(id);
    if (!show) return;
    const now = Date.now();
    const events = getReminderEvents().filter((event) => event.show.id === id && event.target.getTime() >= now);
    exportIcsEvents(events, `saeran-theater-${safeFilename(show.title)}-${todayISO()}.ics`);
  }

  /* =========================================================
     事件绑定
     ========================================================= */

  async function handleAction(action, button) {
    const id = button.dataset.id || '';
    switch (action) {
      case 'add-show':
        openShowForm({ date: button.dataset.date || null });
        break;
      case 'open-show':
        openShowDetail(id);
        break;
      case 'edit-show': {
        if (!findShow(id)) break;
        if (els.detailDialog.open) closeModal(els.detailDialog);
        openShowForm({ id, returnToDetail: true });
        break;
      }
      case 'mark-watched': {
        const show = findShow(id);
        if (!show) break;
        if (els.detailDialog.open) closeModal(els.detailDialog);
        openShowForm({ id, returnToDetail: true, statusOverride: 'watched' });
        break;
      }
      case 'delete-show':
        await deleteShow(id);
        break;
      case 'export-show-ics':
        exportShowIcs(id);
        break;
      case 'open-lightbox':
        openLightbox(id, button.dataset.index);
        break;
      case 'remove-photo': {
        if (!formDraft) break;
        const index = Number(button.dataset.index);
        if (Number.isInteger(index)) {
          formDraft.photos.splice(index, 1);
          refreshFormArt();
        }
        break;
      }
      case 'select-date':
        selectDate(button.dataset.date);
        break;
      case 'month-prev':
        changeMonth(-1);
        break;
      case 'month-next':
        changeMonth(1);
        break;
      case 'today':
        goToday();
        break;
      case 'library-filter':
        ui.libraryFilter = button.dataset.filter || 'all';
        renderApp();
        break;
      case 'clear-library-filters':
        clearLibraryFilters();
        break;
      case 'enable-notifications':
        await enableNotifications();
        break;
      case 'export-ics':
        exportRemindersIcs();
        break;
      case 'export-backup':
        exportBackup();
        break;
      case 'import-backup':
        els.backupInput.value = '';
        els.backupInput.click();
        break;
      case 'remove-demo':
        await removeDemoShows();
        break;
      case 'clear-all':
        await clearAllData();
        break;
      default:
        break;
    }
  }

  function handleDocumentClick(event) {
    const closeButton = event.target.closest('[data-close-dialog]');
    if (closeButton) {
      const dialog = closeButton.closest('dialog');
      if (dialog) closeModal(dialog);
      return;
    }
    const actionButton = event.target.closest('[data-action]');
    if (!actionButton) return;
    handleAction(actionButton.dataset.action, actionButton).catch((error) => {
      console.error(error);
      showToast('操作失败', { iconName: 'close' });
    });
  }

  function handleShowInput(event) {
    if (event.target === els.ratingInput) updateRatingLabel();
    if (event.target === els.typeInput) refreshFormArt();
    if (event.target === els.showDateInput) {
      if (els.showDateInput.value && !els.showTimeInput.value) els.showTimeInput.value = '19:30';
      toggleReminderSwitch('show', true);
    }
    if (event.target === els.ticketDateInput) {
      if (els.ticketDateInput.value && !els.ticketTimeInput.value) els.ticketTimeInput.value = '12:00';
      toggleReminderSwitch('ticket', true);
    }
    if (event.target === els.showReminder || event.target === els.ticketReminder) {
      // The user has made an explicit choice.
    }
    if (els.formError.textContent) els.formError.textContent = '';
  }

  function handleShowChange(event) {
    if (event.target.name === 'status') {
      syncFormVisibility();
    }
    if (event.target === els.typeInput) {
      refreshFormArt();
    }
    if (event.target === els.showDateInput) {
      toggleReminderSwitch('show', true);
    }
    if (event.target === els.ticketDateInput) {
      toggleReminderSwitch('ticket', true);
    }
  }

  function handleDocumentError(event) {
    const target = event.target;
    if (target && target.tagName === 'IMG') {
      target.classList.add('is-broken');
    }
  }

  function handleViewInput(event) {
    if (event.target.id !== 'librarySearch') return;
    if (searchComposing || event.isComposing) return;
    ui.librarySearch = event.target.value;
    const caret = event.target.selectionStart;
    if (searchTimer) window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      searchTimer = null;
      const current = document.getElementById('librarySearch');
      if (current) {
        ui.librarySearch = current.value;
        const position = current.selectionStart;
        renderApp();
        const nextInput = document.getElementById('librarySearch');
        if (nextInput) {
          nextInput.focus();
          if (position != null && typeof nextInput.setSelectionRange === 'function') {
            nextInput.setSelectionRange(position, position);
          }
        }
      }
    }, 140);
  }

  function handleViewChange(event) {
    if (event.target.id === 'libraryType') {
      ui.libraryType = event.target.value;
      renderApp();
      return;
    }
    if (event.target.id === 'showAdvance') {
      saveSettings({ showAdvance: Number(event.target.value) });
      return;
    }
    if (event.target.id === 'ticketAdvance') {
      saveSettings({ ticketAdvance: Number(event.target.value) });
    }
  }

  function handleSearchCompositionStart(event) {
    if (event.target.id === 'librarySearch') searchComposing = true;
  }

  function handleSearchCompositionEnd(event) {
    if (event.target.id !== 'librarySearch') return;
    searchComposing = false;
    ui.librarySearch = event.target.value;
    renderApp();
    window.requestAnimationFrame(() => {
      const input = document.getElementById('librarySearch');
      if (input) {
        input.focus();
        const position = input.value.length;
        if (typeof input.setSelectionRange === 'function') input.setSelectionRange(position, position);
      }
    });
  }

  function bindEvents() {
    document.addEventListener('click', handleDocumentClick);
    document.addEventListener('error', handleDocumentError, true);

    els.showForm.addEventListener('submit', handleShowSubmit);
    els.showForm.addEventListener('input', handleShowInput);
    els.showForm.addEventListener('change', handleShowChange);

    els.posterInput.addEventListener('change', async (event) => {
      const file = event.target.files && event.target.files[0];
      event.target.value = '';
      if (file) await setPosterFromFile(file);
    });
    els.photoInput.addEventListener('change', async (event) => {
      const files = event.target.files ? Array.from(event.target.files) : [];
      event.target.value = '';
      await addPhotosFromFiles(files);
    });

    ['dragenter', 'dragover'].forEach((name) => {
      els.posterUploader.addEventListener(name, (event) => {
        event.preventDefault();
        els.posterUploader.classList.add('is-dragging');
      });
    });
    ['dragleave', 'dragend'].forEach((name) => {
      els.posterUploader.addEventListener(name, () => {
        els.posterUploader.classList.remove('is-dragging');
      });
    });
    els.posterUploader.addEventListener('drop', (event) => {
      event.preventDefault();
      els.posterUploader.classList.remove('is-dragging');
      const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
      if (file) setPosterFromFile(file);
    });

    els.viewRoot.addEventListener('input', handleViewInput);
    els.viewRoot.addEventListener('change', handleViewChange);
    els.viewRoot.addEventListener('compositionstart', handleSearchCompositionStart);
    els.viewRoot.addEventListener('compositionend', handleSearchCompositionEnd);

    els.backupInput.addEventListener('change', async (event) => {
      const file = event.target.files && event.target.files[0];
      if (file) await handleBackupFile(file);
    });

    $$('dialog.modal').forEach((dialog) => {
      dialog.addEventListener('close', syncBodyModalState);
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) closeModal(dialog);
      });
    });

    window.addEventListener('hashchange', () => {
      renderApp({ resetScroll: true });
    });
  }

  /* =========================================================
     启动
     ========================================================= */

  async function init() {
    populateTypes();
    bindEvents();
    await initStorage();
    renderApp();
    if (/^https?:$/.test(window.location.protocol)) {
      if (!document.querySelector('link[rel="manifest"]')) {
        const manifest = document.createElement('link');
        manifest.rel = 'manifest';
        manifest.href = 'manifest.webmanifest';
        document.head.appendChild(manifest);
      }
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      }
    }
    startReminderLoop();
  }

  init().catch((error) => {
    console.error(error);
    els.viewRoot.innerHTML = `
      <div class="empty-state" style="min-height:70vh">
        ${dessert('d-cake', 'empty-art')}
        <strong>页面未能加载</strong>
        <p>请刷新页面或重新打开应用。</p>
      </div>
    `;
  });
})();
