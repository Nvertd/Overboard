import { MIN_PLAYERS, MAX_PLAYERS, SUITS, CAPTAINS, suit, value, scoreOf, options, saved, canDraw, canStash } from './game.js';
import { suitArt, WAVES } from './art.js';
import { TRAITS, PRESETS, levelOf } from './traits.js';
import { connect, playersHere, trace, VERSION } from './net.js';
import { t, fill, LANGUAGES, language, setLanguage } from './strings.js';
import { entryName, logFile, githubLink } from './debuglog.js';
import { CHANGES } from './changes.js';
import { randomName } from './names.js';
import { GAMES_URL, REPORT_REPO, LOG_BRANCH } from './config.js';
import { cleanName, NAME_MAX, BUST_MS, BONUS_GAP_MS } from './room.js';
import { keepBarShrunk, barShowing } from './addressbar.js';
import qrcode from './vendor/qrcode.js';

const BUILD = document.querySelector('meta[name=build]')?.content || 'unknown'; // changes with every update
const $app = document.getElementById('app');
const store = {
  get(k) { try { return localStorage.getItem('overboard:' + k) ?? ''; } catch { return ''; } },
  set(k, v) { try { localStorage.setItem('overboard:' + k, v); } catch {} },
};

// el('button.btn', { onclick }, child, ...) builds DOM. Text is never parsed as HTML.
function el(spec, props = {}, ...kids) {
  const [tag, ...cls] = spec.split('.');
  const e = document.createElement(tag || 'div');
  if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (v == null) continue;
    if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter(k => k != null && k !== false));
  return e;
}

const TOAST_MS = 2400;
const toasts = []; // shown one after another, so none is lost
function toast(text) {
  if (toasts.includes(text) || toasts.length > 5) return;
  toasts.push(text);
  if (toasts.length === 1) nextToast();
}
function nextToast() {
  const e = document.getElementById('toast');
  if (!toasts.length) return;
  e.textContent = toasts[0];
  e.classList.add('show');
  setTimeout(() => {
    e.classList.remove('show');
    setTimeout(() => { toasts.shift(); nextToast(); }, 500);
  }, TOAST_MS);
}

// ---- Icons and marks -------------------------------------------------------
const icon = path => {
  const s = el('span.icon', { ariaHidden: 'true' });
  s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
  return s;
};
const BOOK = '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.300c-.7.4-1 .9-1 1.700M12 17v.01"/>';
const COPY = '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/>';
const SIGNAL = '<path d="M2.5 9a14 14 0 0 1 19 0M6 12.8a9 9 0 0 1 12 0M9.3 16.4a4.2 4.2 0 0 1 5.4 0M12 20v.01"/>';
const CROSS = '<path d="M6 6l12 12M18 6L6 18"/>';
const PEOPLE = '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.5A6.5 6.5 0 0 1 21.5 20"/>';
const HOUSE = '<path d="M3.500 11.500 12 4l8.500 7.500M6 9.500V20h12V9.500M10 20v-5.500h4V20"/>';
const DICE = '<rect x="4" y="4" width="16" height="16" rx="3.500"/><path d="M9 9v.01M15 9v.01M12 12v.01M9 15v.01M15 15v.01"/>';
const HISTORY = '<path d="M3.500 12a8.500 8.500 0 1 0 2.800-6.300L3.500 8.200M3.500 3.500v4.700h4.700M12 7.500V12l3 2"/>';
const ADD_BOT = '<path d="M12 8V4.500M9.500 13v1M14.500 13v1M2.500 12v3M21.500 12v3"/><rect x="5.500" y="8" width="13" height="11" rx="2.500"/>';
const SLIDERS = '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>';
const STOP = '<circle cx="12" cy="12" r="9"/><rect x="9" y="9" width="6" height="6" rx=".5"/>';
const PEN = '<path d="M4 20l1-4.5L16.5 4 20 7.5 8.5 19z"/>', CROWN = '<path d="M4 18h16M4.5 14.5 3 6.5l5 3.5 4-6 4 6 5-3.5-1.5 8z"/>';
const EXIT = '<path d="M14 4H6v16h8M11 12h10M17.5 8.5 21 12l-3.5 3.5"/>', BUG = '<path d="M8 9a4 4 0 0 1 8 0v6a4 4 0 0 1-8 0zM4 8l4 2M20 8l-4 2M3.5 13H8M16 13h4.5M4 19l4-2M20 19l-4-2"/>';
// Words on wide screens, icons on phones.
const tool = (path, label, onclick, cls = '') => el('button.link.tool' + cls, { onclick, title: label, ariaLabel: label }, icon(path), el('span.word', {}, label));
const SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>', MOON = '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.500z"/>';

// A hand that swipes up, leaving a trail.
const SWIPE = '<svg viewBox="0 0 96 120"><path class="trail" pathLength="1" d="M42 92V22"/><path class="tipend" d="M30 32 42 20l12 12"/><g class="hand"><path d="M36 78V50a6 6 0 0 1 12 0v18l17 4.500a8 8 0 0 1 5.800 9.300L67.500 97a10 10 0 0 1-9.800 8H45a12 12 0 0 1-9.600-4.800L24.500 86a5.500 5.500 0 0 1 8.200-7.300z"/></g></svg>';
const ROBOT = '<svg viewBox="0 0 24 24"><path d="M11 3h2v4h5a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h5z"/><path class="cut" d="M9 12v1.500M15 12v1.500M9.500 17h5"/></svg>';

// Full screen, where the browser allows it. iPhones do not; there, swipeTip helps instead. Opened
// from the Home Screen there are no browser bars, so no button either.
const FULL = '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>', UNFULL = '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>';
const root = document.documentElement, installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const canFill = (document.fullscreenEnabled || document.webkitFullscreenEnabled) && !/iPhone|iPod/.test(navigator.userAgent);
const isFull = () => !!(document.fullscreenElement ?? document.webkitFullscreenElement);
function paintFull(b) {
  b.replaceChildren(icon(isFull() ? UNFULL : FULL));
  b.title = b.ariaLabel = t(isFull() ? 'exitFull' : 'fullScreen');
}
for (const type of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(type, () => document.querySelectorAll('.fullbtn').forEach(paintFull));
function fullButton() {
  if (installed || !canFill) return null;
  const b = el('button.link.iconbtn.fullbtn', { type: 'button', onclick: () => {
    const go = isFull() ? (document.exitFullscreen ?? document.webkitExitFullscreen).call(document) : (root.requestFullscreen ?? root.webkitRequestFullscreen).call(root);
    go?.catch?.(() => {}); // the browser said no
  } });
  paintFull(b);
  return b;
}
const GLOBE = '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5.5 5.5 5.5 12.5 0 18M12 3c-5.5 5.5-5.5 12.5 0 18"/>';
// Opens a short list of languages. Choosing one redraws the page in place.
function languageButton() {
  const box = el('.language');
  const close = () => { box.querySelector('.menu')?.remove(); b.ariaExpanded = 'false'; removeEventListener('pointerdown', outside, true); removeEventListener('keydown', escape); };
  const outside = e => { if (!box.contains(e.target)) close(); };
  const escape = e => { if (e.key === 'Escape') { close(); b.focus(); } };
  const b = el('button.link.iconbtn', { type: 'button', title: t('language'), ariaLabel: t('language'), ariaHasPopup: 'true', ariaExpanded: 'false', onclick: () => {
    if (box.querySelector('.menu')) return close();
    box.append(el('.menu', {}, Object.entries(LANGUAGES).map(([tag, name]) => el('button', { type: 'button', lang: tag, ariaPressed: String(tag === language()), onclick: () => {
      close();
      setLanguage(tag);
      if (!state) return home();
      table?.stop();
      table = null;
      render();
    } }, name))));
    b.ariaExpanded = 'true';
    addEventListener('pointerdown', outside, true);
    addEventListener('keydown', escape);
  } }, icon(GLOBE));
  box.append(b);
  return box;
}
function themeButton() {
  const b = el('button.link.iconbtn', { type: 'button', onclick: () => {
    if (root.dataset.theme === 'light') delete root.dataset.theme; else root.dataset.theme = 'light';
    store.set('theme', root.dataset.theme ?? 'dark');
    paint();
  } });
  const paint = () => {
    const light = root.dataset.theme === 'light';
    b.replaceChildren(icon(light ? MOON : SUN));
    b.title = b.ariaLabel = t(light ? 'toDark' : 'toLight');
    document.querySelector('meta[name=theme-color]').content = light ? '#e9edf3' : '#36393f';
  };
  paint();
  return b;
}

// ---- Profile ---------------------------------------------------------------
const me = { name: cleanName(store.get('name')), avatar: store.get('avatar') };

const BOT = 'bot'; // bots show a robot where people show a picture or a letter
function paintAvatar(node, name, src, seed = 0) {
  const sig = [name, src, seed].join('|');
  node.classList.toggle('isbot', src === BOT);
  if (node.sig === sig) return node;
  node.sig = sig;
  node.style.backgroundImage = src && src !== BOT ? `url("${src}")` : '';
  node.style.backgroundColor = `var(--face${seed})`;
  if (src === BOT) node.innerHTML = ROBOT;
  else node.textContent = src ? '' : [...(name || '?')][0].toUpperCase();
  return node;
}

async function shrinkPicture(file) { // center crop to 128 px so it is quick to share
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const s = Math.min(img.naturalWidth, img.naturalHeight), size = 128;
    const c = el('canvas', { width: size, height: size }), x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, size, size);
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
    return c.toDataURL('image/jpeg', 0.82);
  } finally { URL.revokeObjectURL(url); }
}

function profileFields(draft) {
  const av = el('.avatar');
  const clear = el('button.link.muted', { type: 'button', onclick: () => { draft.avatar = ''; paint(); } }, t('removePicture'));
  const paint = () => { paintAvatar(av, draft.name, draft.avatar); clear.hidden = !draft.avatar; };
  const file = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
    if (!file.files[0]) return;
    try { draft.avatar = await shrinkPicture(file.files[0]); paint(); draft.changed?.(); } catch { toast(t('err_picture')); }
    file.value = '';
  } });
  const name = el('input.field', { value: draft.name, placeholder: t('namePlaceholder'), autocomplete: 'nickname', oninput: e => !e.isComposing && tidy(), oncompositionend: () => tidy() });
  name.setAttribute('aria-describedby', 'name-rule');
  const tidy = () => {
    const ok = cleanName(name.value);
    rule.classList.toggle('hit', ok !== name.value);
    if (ok !== name.value) name.value = ok;
    draft.name = ok;
    paint();
    draft.changed?.();
  };
  const rule = el('small', { id: 'name-rule' }, t('nameRule', { n: NAME_MAX }));
  paint();
  return el('div', {}, el('.me', {},
    el('button.pic', { type: 'button', ariaLabel: t('changePicture'), title: t('changePicture'), onclick: () => file.click() }, av),
    el('label', {}, t('yourName'), el('span.namebox', {}, name,
      el('button.reroll', { type: 'button', title: t('randomName'), ariaLabel: t('randomName'), onclick: () => { name.value = randomName(); tidy(); } }, icon(DICE))), rule), file), clear);
}
const saveMe = d => { me.name = d.name.trim(); me.avatar = d.avatar; for (const s of ['', mySlot]) { store.set('name' + s, me.name); store.set('avatar' + s, me.avatar); } };
const profile = () => ({ name: me.name, avatar: me.avatar });

function dialog(...kids) {
  const d = el('dialog', { onclose: () => d.remove(), onclick: e => { if (e.target === d) d.close(); } }, el('div', {}, kids.map(k => typeof k === 'function' ? k(() => d.close()) : k)));
  d.tabIndex = -1;
  document.body.append(d);
  d.showModal();
  d.focus({ preventScroll: true }); // otherwise the browser jumps to the first button, often at the bottom
  d.scrollTop = 0;
  return d;
}
// The build number, wherever it shows, with the change log beside it.
const buildLine = (text = `build ${BUILD}`) => el('.build', {}, el('small.muted', {}, text),
  el('button.logbtn', { type: 'button', title: t('changeLog'), ariaLabel: t('changeLog'), onclick: e => { e.currentTarget.closest('dialog')?.close(); changeLog(); } }, icon(HISTORY)));
function changeLog() {
  const day = new Intl.DateTimeFormat(language(), { year: 'numeric', month: language() === 'en' ? 'short' : 'numeric', day: 'numeric', timeZone: 'UTC' });
  let shown;
  dialog(el('h2', {}, t('changeLog')), el('ol.changes', { tabIndex: 0, ariaLabel: t('changeLog') }, CHANGES.flatMap(c => c.items.map((x, i) => {
    const same = shown === (shown = x.build); // a build is named once, on its first entry
    return el('li', {}, el('.when', {}, !i && el('time', { dateTime: c.date }, day.format(new Date(c.date))), !same && el('small', {}, x.build)), el('span', {}, x[language()]));
  }))),
    close => el('.row', {}, el('button.btn.primary', { onclick: close }, t('close'))));
}
function editProfile() {
  const draft = { ...me };
  dialog(el('h2', {}, t('profile')), profileFields(draft), close => el('.row', {},
    el('button.btn.primary', { onclick: () => { saveMe(draft); net?.send({ t: 'profile', ...profile() }); close(); } }, t('save')),
    el('button.btn', { onclick: close }, t('cancel'))));
}
function credit() {
  const [before, rest] = t('madeBy', { maker: '\u0000', claude: '\u0001' }).split('\u0000'), [mid, end] = rest.split('\u0001');
  return el('p.credit', {}, before, el('strong', {}, 'Nvertd'), mid, el('a', { href: 'https://claude.ai', target: '_blank', rel: 'noopener' }, 'Claude'), end);
}
function howTo() {
  dialog(el('h2', {}, t('howTo')), el('dl', {}, t('rules').map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, b)))),
    el('h2', {}, t('powers')), el('ul.powers', {}, SUITS.map(k => { const [name, text] = t('suit')[k], art = el('span.captain.' + k); art.innerHTML = suitArt(k); return el('li', {}, art, el('span', {}, el('b', {}, name), ' ', text)); })), credit(),
    close => el('.row', {}, el('button.btn.primary', { onclick: close }, t('close'))));
}

// ---- Identity: survives reloads, but separate tabs are separate players -----
let mySlot = 'x';
async function myKey() {
  const make = slot => {
    let k = store.get('key' + slot);
    if (!k) store.set('key' + slot, k = crypto.randomUUID());
    return k;
  };
  const claim = slot => { mySlot = slot; return make(slot); };
  if (!navigator.locks) return claim(0);
  let hint = '';
  try { hint = sessionStorage.getItem('overboard:slot'); } catch {}
  for (const slot of [...new Set([hint || 0, 0, 1, 2, 3, 4, 5, 6, 7].map(Number))]) {
    const got = await new Promise(done => {
      navigator.locks.request('overboard-slot-' + slot, { ifAvailable: true }, lock => {
        done(!!lock);
        if (lock) return new Promise(() => {}); // held until this tab closes
      });
    });
    if (got) { try { sessionStorage.setItem('overboard:slot', slot); } catch {} return claim(slot); }
  }
  return crypto.randomUUID();
}
const keyReady = myKey();

// ---- Session ---------------------------------------------------------------
let net, state, avatars = {}, code = '', table;
const codeFromLink = () => (location.hash.slice(1).toUpperCase().match(/^[A-Z0-9]{5}$/) ?? [''])[0];
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');

async function enter(room, create, debug) {
  if (!me.name) saveMe({ ...me, name: randomName() });
  code = room;
  Object.assign(trace, { lines: [], stage: 0, tries: 0, began: Date.now(), onChange: null });
  connecting();
  const key = await keyReady;
  if (code !== room) return;
  net?.close();
  net = connect({ code, key, create, debug, profile, onMessage, onStatus: s => { if (s === 'lost' && state) toast(t('reconnecting')); } });
}
// ---- Connection status and report ------------------------------------------
const inApp = () => (navigator.userAgent.match(/\b(Line|FBAN|FBAV|Instagram|MicroMessenger|Discord|Telegram)\b/i) ?? [])[1] ?? (/; wv\)/.test(navigator.userAgent) ? 'app webview' : 'none');
const reportText = () => [
  `Overboard connection report`,
  `version ${VERSION}, build ${BUILD}, ${new Date().toISOString()}`,
  `room ${code}, ${state ? 'joined' : 'not joined, reached step ' + trace.stage + ' of 2'}, attempts ${trace.tries}`,
  `online ${navigator.onLine}, network ${navigator.connection?.type ?? navigator.connection?.effectiveType ?? 'unknown'}, in-app browser ${inApp()}`,
  navigator.userAgent, '', ...trace.lines].join('\n');
async function copyReport() {
  try { await navigator.clipboard.writeText(reportText()); toast(t('reportCopied')); } catch { prompt(t('copyReport'), reportText()); }
}
// Opens a new GitHub issue with the report filled in. The link is built when it is
// pressed, so it always holds the latest lines.
function issueUrl() {
  const role = !state ? 'joining' : state.you === state.host ? 'host' : 'player';
  const title = `Connection report: ${role}, room ${code}${state ? '' : `, stuck after step ${trace.stage} of 2`}`;
  const all = reportText().split('\n'), head = all.slice(0, 6);
  let log = all.slice(6);
  const build = () => `https://github.com/${REPORT_REPO}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent('```\n' + [...head, ...log].join('\n') + '\n```\n')}`;
  while (build().length > 7500 && log.length > 1) log = ['(older lines left out)', ...log.slice(log[0].startsWith('(older') ? 2 : 1)]; // GitHub refuses longer addresses
  return build();
}
const sendButton = cls => {
  const a = el('a.btn' + cls, { href: '#', target: '_blank', rel: 'noopener' }, t('sendReport'));
  const fresh = () => { a.href = issueUrl(); };
  a.addEventListener('click', fresh);
  a.addEventListener('auxclick', fresh);
  return a;
};
function connInfo() {
  dialog(el('h2', {}, t('connInfo')), el('p', {}, t('connIntro')), el('pre.log', { tabIndex: 0 }, reportText()), el('p.muted', {}, t('reportNote')),
    close => el('.row', {}, sendButton('.primary'), el('button.btn', { onclick: copyReport }, t('copyReport')), el('button.btn', { onclick: close }, t('close'))));
}
function connecting() {
  const began = Date.now(), steps = ['stepServer', 'stepJoin'].map(k => el('li', {}, t(k)));
  const why = el('p.why', { role: 'status' }), tries = el('p.muted'), log = el('pre.log', { tabIndex: 0 });
  const more = el('details', {}, el('summary', {}, t('details')), log);
  const copy = el('button.btn', { onclick: copyReport }, t('copyReport')), send = sendButton('.primary'), privacy = el('small.muted', {}, t('reportNote'));
  screen(el('.home', {}, el('div.homebox', {}, el('h2', {}, t('connecting')), el('ol.steps', {}, steps), why, tries, more,
    el('.row', {}, send, copy, el('button.btn', { onclick: () => quit() }, t('cancel'))), privacy, buildLine(`v${VERSION} \u00b7 ${BUILD}`))));
  let best = 0; // the furthest any attempt got says most about the cause
  const paint = () => {
    if (!log.isConnected) { clearInterval(tick); trace.onChange = null; return; }
    best = Math.max(best, trace.stage);
    steps.forEach((s, i) => { s.className = i < trace.stage ? 'done' : i === trace.stage ? 'now' : ''; });
    const slow = Date.now() - began > 8000 || trace.tries > 1;
    for (const e of [why, tries, more, copy, send, privacy]) e.hidden = !slow;
    if (!slow) return;
    why.textContent = t('slow') + ' ' + t(best ? 'whyRoom' : 'whyServer');
    tries.textContent = t('attempt', { n: Math.max(1, trace.tries) });
    if (log.textContent !== trace.lines.join('\n')) log.textContent = trace.lines.join('\n');
  };
  const tick = setInterval(paint, 1000);
  trace.onChange = () => queueMicrotask(paint);
  paint();
}
function onMessage(msg) {
  if (msg.t === 'error') {
    if (msg.code === 'taken') return enter(newCode(), true, wantDebug);
    if (['missing', 'removed'].includes(msg.code) && store.get('last' + mySlot) === code) store.set('last' + mySlot, '');
    return quit(t('err_' + msg.code));
  }
  if (msg.t === 'notice') return toast(t('notice_' + msg.code, { name: msg.name }));
  if (msg.t === 'log') return showLogs(msg.entries);
  if (msg.t === 'avatars') avatars = msg.avatars;
  if (msg.t === 'state') {
    if (!state) { history.replaceState(null, '', '#' + code); store.set('room' + mySlot, code); store.set('last' + mySlot, code); if (msg.debug) net.send({ t: 'note', text: device() }); }
    catchUp(msg);
    state = msg;
    store.set('lastAt' + mySlot, Date.now());
  }
  if (state) render();
}
// The way back to a room lasts this long after leaving it.
const BACK_MS = 10 * 60 * 1000;
addEventListener('pagehide', () => { if (state) store.set('lastAt' + mySlot, Date.now()); });
const alone = () => !state.players.some(p => p.online && !p.bot && p.id !== state.you);
function quit(error) {
  if (state) {
    store.set('lastAt' + mySlot, Date.now());
    if (alone()) store.set('last' + mySlot, ''); // nobody is left to go back to
    if (!error) net?.send({ t: 'leave' }); // so the room knows it wasn't a lost connection
  }
  net?.close();
  table?.stop();
  net = state = table = null;
  avatars = {};
  code = '';
  store.set('room' + mySlot, '');
  history.replaceState(null, '', location.pathname + location.search);
  home(error);
}
// Everything about this game in one place. Ending and leaving still ask first.
// It closes by itself when the border has drained.
const SETTINGS_MS = 3250;
const settingsButton = () => el('button.link.iconbtn', { type: 'button', title: t('settings'), ariaLabel: t('settings'), onclick: settings }, icon(SLIDERS));
function settings() {
  const option = (path, label, run, cls = '') => close => el('button.btn.option' + cls, { type: 'button', onclick: () => { close(); run(); } }, icon(path), label);
  const d = dialog(el('h2', {}, t('settings')), close => el('.options', {},
    option(SIGNAL, t('connInfo'), connInfo)(close),
    state.you === state.host && state.game && state.game.phase !== 'over' && option(STOP, t('endGame'), endGame)(close),
    option(EXIT, t('leave'), leave, '.danger')(close)), buildLine(),
    close => el('.row', {}, el('button.btn.primary', { onclick: close }, t('close'))));
  d.classList.add('settings');
  const ring = el('span.countdown', { ariaHidden: 'true' });
  ring.innerHTML = '<svg><rect pathLength="1"/></svg>';
  ring.style.setProperty('--ms', SETTINGS_MS + 'ms');
  d.append(ring);
  const timer = setTimeout(() => d.close(), SETTINGS_MS);
  d.addEventListener('close', () => clearTimeout(timer));
}
function endGame() {
  dialog(el('h2', {}, t('endSure')), el('p', {}, t('endText')), close => el('.row', {},
    el('button.btn.primary.first', { onclick: close }, t('keepPlaying')), el('button.btn.danger', { onclick: () => { close(); net?.send({ t: 'lobby' }); } }, t('endGame'))))
    .querySelector('.first').focus({ preventScroll: true }); // Enter keeps playing
}
function leave() {
  dialog(el('h2', {}, t('leaveSure')), el('p', {}, t(alone() ? 'leaveLast' : 'leaveText')), close => el('.row', {},
    el('button.btn.primary.first', { onclick: close }, t('stay')), el('button.btn.danger', { onclick: () => { close(); quit(); } }, t('leave'))))
    .querySelector('.first').focus({ preventScroll: true }); // Enter stays
}
async function copyCode() {
  try { await navigator.clipboard.writeText(code); toast(t('codeCopied')); } catch { prompt(t('copyCode'), code); }
}
async function copyLink() {
  try { await navigator.clipboard.writeText(location.href); toast(t('copied')); } catch { prompt(t('copyLink'), location.href); }
}

// ---- Debug mode ------------------------------------------------------------
let wantDebug = false;
const device = () => `device ${innerWidth}x${innerHeight} ${navigator.userAgent}`;
const report = text => { if (state?.debug) net?.send({ t: 'note', text: 'error ' + text }); };
addEventListener('error', e => report(`${e.message} ${(e.filename || '').split('/').pop()}:${e.lineno}`));
addEventListener('unhandledrejection', e => report(String(e.reason)));

function debugSetting() {
  const info = el('p.info', { id: 'debug-info', hidden: true }, t('debugInfo'));
  const more = el('button.infobtn', { type: 'button', title: t('debugWhat'), ariaLabel: t('debugWhat'), ariaExpanded: 'false', onclick: () => {
    info.hidden = !info.hidden;
    more.ariaExpanded = String(!info.hidden);
  } }, 'i');
  more.setAttribute('aria-controls', 'debug-info');
  const box = el('input', { type: 'checkbox', checked: wantDebug, onchange: () => { wantDebug = box.checked; } });
  box.setAttribute('role', 'switch');
  return el('.setting', {}, el('.settingrow', {}, el('label', {}, box, el('span', {}, t('debug'))), more), info);
}
// The debug page: every entry, newest first. Those chosen are saved or downloaded as one file.
function showLogs(entries) {
  if (!entries?.length) return;
  const list = entries.toReversed(), chosen = new Set([list[0]]);
  const boxes = list.map(e => el('input', { type: 'checkbox', checked: chosen.has(e), onchange: ev => { if (ev.target.checked) chosen.add(e); else chosen.delete(e); paint(); } }));
  const all = el('input', { type: 'checkbox', onchange: () => { list.forEach((e, i) => { boxes[i].checked = all.checked; if (all.checked) chosen.add(e); else chosen.delete(e); }); paint(); } });
  const save = el('a.btn.primary', { target: '_blank', rel: 'noopener' }), get = el('a.btn', {}, t('logDownload')), long = el('p.muted', { hidden: true }, t('logLong'));
  const paint = () => {
    const picked = list.filter(e => chosen.has(e));
    all.checked = picked.length === list.length;
    all.indeterminate = picked.length > 0 && !all.checked;
    URL.revokeObjectURL(get.href);
    for (const a of [save, get]) { a.removeAttribute('href'); a.ariaDisabled = String(!picked.length); }
    long.hidden = true;
    save.textContent = t('logSave');
    if (!picked.length) return;
    const file = logFile(picked, { title: 'Overboard', code, backend: 'cloudflare', build: BUILD, connections: trace.lines });
    const github = githubLink(file, REPORT_REPO, LOG_BRANCH);
    save.href = github.href;
    save.textContent = t(github.fits ? 'logSave' : 'logUpload');
    long.hidden = github.fits;
    get.href = URL.createObjectURL(new Blob([file.text], { type: 'text/plain' }));
    get.download = file.name;
  };
  paint();
  dialog(el('h2', {}, t('getLog')), el('p.muted', {}, t('logIntro')),
    el('.logs', {}, el('.logpick', {}, list.length > 1 && el('label.all', {}, all, t('logAll')), el('.loglist', {}, list.map((e, i) => el('label', {}, boxes[i], entryName(e))))),
      el('.logview', {}, el('small.muted', {}, t('logLatest', { name: entryName(list[0]) })), el('pre.log', { tabIndex: 0 }, list[0].lines.join('\n')))),
    long, close => el('.row', {}, save, get, el('button.btn', { onclick: close }, t('close')))).classList.add('debugpage');
}
const debugTools = () => !state.debug ? null : state.you === state.host
  ? tool(BUG, t('getLog'), () => net.send({ t: 'log' }), '.debugtag')
  : el('span.debugtag', { title: t('debugInfo') }, t('debugOn'));

// White on the dark theme, black on the light one, with a quiet border around it.
function qr() {
  const q = qrcode(0, 'M');
  q.addData(location.href);
  q.make();
  const n = q.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  const box = el('.qr', { role: 'img', ariaLabel: t('qrLabel', { code }) });
  box.innerHTML = `<svg viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges"><path d="${d}"/></svg>`;
  return box;
}

const screen = node => { table?.stop(); table = null; document.querySelector('dialog.settings')?.close(); $app.replaceChildren(node); keepBarShrunk(node.matches('.game')); };

// ---- Home ------------------------------------------------------------------
// Takes the button away once its time is up or everyone has left the room.
function watchBack(button, room, until, gone) {
  let empty = 0;
  const check = async () => {
    if (!button.isConnected) return;
    const here = Date.now() < until && !document.hidden ? await playersHere(room) : null; // null: could not tell
    if (!button.isConnected) return;
    empty = here === 0 ? empty + 1 : 0;
    // Asked twice, because players who only lost their connection are back within seconds.
    if (Date.now() >= until || empty > 1) {
      if (store.get('last' + mySlot) === room) store.set('last' + mySlot, '');
      button.remove();
      return gone();
    }
    setTimeout(check, Math.min(empty ? 3000 : 5000, Math.max(0, until - Date.now())));
  };
  check();
}
function home(error) {
  const invited = codeFromLink(), until = Number(store.get('lastAt' + mySlot)) + BACK_MS;
  if (Date.now() >= until) store.set('last' + mySlot, '');
  const last = store.get('last' + mySlot);
  const back = last && !invited && el('button.btn.primary', { onclick: () => enter(last, false) }, t('backTo', { code: last }));
  const create = el('button.btn' + (back ? '' : '.primary'), { onclick: () => enter(newCode(), true, wantDebug) }, t('createRoom'));
  const err = el('p.error', { role: 'alert', hidden: !error }, error || '');
  const draft = { ...me, changed: () => saveMe(draft) };
  const field = el('input.field', { maxLength: 5, placeholder: t('roomCode'), ariaLabel: t('roomCode'), autocomplete: 'off', spellcheck: false });
  const join = e => {
    e.preventDefault();
    const c = field.value.trim().toUpperCase();
    if (/^[A-Z0-9]{5}$/.test(c)) return enter(c, false);
    err.textContent = t('err_code');
    err.hidden = false;
  };
  screen(el('.home', {}, el('.corner.left', {}, el('a.link.iconbtn', { href: GAMES_URL, title: t('allGames'), ariaLabel: t('allGames') }, icon(HOUSE))), el('.corner', {}, fullButton(), languageButton(), themeButton()), el('div.homebox.split', {},
    el('.brand', {}, afloat(), el('h1', {}, t('title')), credit(), el('p', {}, t('tagline'))),
    el('.setup', {}, profileFields(draft), err,
    el('.actions', {},
      back,
      invited
        ? el('button.btn.primary', { onclick: () => enter(invited, false) }, t('joinRoom', { code: invited }))
        : [create, debugSetting(),
           el('form.joinrow', { onsubmit: join }, field, el('button.btn', {}, t('join')))],
      el('button.btn', { onclick: howTo }, t('howTo'))), buildLine()))));
  if (back) watchBack(back, last, until, () => create.classList.add('primary'));
}

// The three cards of the home page, afloat. They lean toward the mouse or finger. A tap sends one
// overboard and draws another, and two of a suit take everything down, as in the game.
const SINK_MS = 650, RISE_MS = 520;
function afloat() {
  const slots = [3, 59, 51].map((c, i) => {
    const lean = el('.lean', {}, cardEl(c));
    return { c, lean, node: el('.floater', { style: `--i:${i}` }, lean) };
  });
  const sea = el('.swell'), fan = el('.fan', { ariaHidden: 'true' }, slots.map(s => s.node), sea);
  sea.innerHTML = `<svg viewBox="0 0 264 24"><path d="M-24 8${'q6 -7 12 0t12 0'.repeat(13)}V30H-24z"/></svg>`;
  let busy = false;
  const wait = ms => new Promise(r => setTimeout(r, still() ? 0 : ms));
  const move = (node, frames, ms, delay = 0) => { if (!still()) node.animate(frames, { duration: ms, delay, easing: 'cubic-bezier(.4, 0, .5, 1)', fill: 'backwards' }); };
  const sink = async (s, delay = 0) => {
    const turn = Math.random() < .5 ? -1 : 1;
    if (!still()) s.lean.animate([{ transform: 'none' }, { transform: `translateY(-9%) rotate(${turn * 5}deg)`, offset: .25 }, { transform: `translateY(125%) rotate(${turn * -16}deg)` }], { duration: SINK_MS, delay, easing: 'cubic-bezier(.45, 0, .7, .6)', fill: 'forwards' });
    await wait(delay + SINK_MS * .62);
    splash(s);
    await wait(SINK_MS * .38);
  };
  const splash = s => {
    if (still()) return;
    for (let i = 0; i < 7; i++) {
      const drop = el('i.drop'), x = (i - 3) * 9 + Math.random() * 8 - 4, up = 26 + Math.random() * 26;
      drop.style.left = s.node.offsetLeft + s.node.offsetWidth / 2 + 'px';
      fan.append(drop);
      drop.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${x}px, ${-up}px)`, opacity: 1, offset: .45, easing: 'ease-in' }, { transform: `translate(${x * 1.6}px, 8px)`, opacity: .4 }], { duration: 560, easing: 'ease-out' }).finished.then(() => drop.remove(), () => drop.remove());
    }
  };
  const draw = (s, c, delay = 0) => {
    s.c = c;
    s.lean.replaceChildren(cardEl(c));
    s.lean.getAnimations().forEach(a => a.cancel());
    move(s.lean, [{ transform: 'translateY(-34%) rotateY(95deg)', opacity: 0 }, { opacity: 1, offset: .3 }, { transform: 'none', opacity: 1 }], RISE_MS, delay);
  };
  const any = not => { let c; do c = Math.floor(Math.random() * 60); while (not.includes(c)); return c; };
  const play = async s => {
    if (busy) return;
    busy = true;
    await sink(s);
    draw(s, any([s.c]));
    const twins = slots.filter(x => slots.some(y => y !== x && suit(y.c) === suit(x.c)));
    if (twins.length) {
      await wait(RISE_MS);
      twins.forEach(x => x.lean.firstChild.classList.add('twin'));
      await wait(500);
      await Promise.all(slots.map((x, i) => sink(x, i * 110)));
      const hand = [];
      slots.forEach((x, i) => { let c; do c = any([]); while (hand.some(h => suit(h) === suit(c))); hand.push(c); draw(x, c, i * 110); });
      await wait(220);
    }
    await wait(RISE_MS);
    busy = false;
  };
  const lean = e => slots.forEach(s => {
    const r = s.node.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5, on = Math.abs(x) < .55 && Math.abs(y) < .6;
    s.node.classList.toggle('near', on);
    s.node.style.setProperty('--ry', `${Math.max(-1, Math.min(1, x)) * (on ? 26 : 9)}deg`);
    s.node.style.setProperty('--rx', `${on ? y * -22 : 0}deg`);
  });
  const rest = () => slots.forEach(s => { s.node.classList.remove('near'); s.node.style.removeProperty('--rx'); s.node.style.removeProperty('--ry'); });
  fan.addEventListener('pointermove', lean);
  fan.addEventListener('pointerdown', lean);
  for (const type of ['pointerleave', 'pointercancel']) fan.addEventListener(type, rest);
  fan.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') rest(); });
  fan.addEventListener('contextmenu', e => e.preventDefault());
  slots.forEach((s, i) => { s.node.addEventListener('click', () => play(s)); draw(s, s.c, 150 + i * 130); });
  return fan;
}

// ---- Lobby -----------------------------------------------------------------
const nameOf = id => state.players.find(p => p.id === id)?.name ?? '';
// Every player has a color of their own, by seat: --p0 to --p5 for text, --face0 to --face5 behind white letters.
const seedOf = id => Math.max(0, (state.game?.seats ?? state.players).findIndex(p => p.id === id)) % MAX_PLAYERS;
const tint = (node, id) => { node.style.color = `var(--p${seedOf(id)})`; return node; };
const pictureOf = id => (state.players.find(p => p.id === id)?.bot ? BOT : avatars[id]);
const face = id => paintAvatar(el('.avatar'), nameOf(id), pictureOf(id), seedOf(id));

// The host chooses who starts; everyone else only sees the current choice.
function firstPicker(host) {
  const label = id => id === null ? [icon(DICE), t('random')] : [face(id), tint(el('span.who', {}, nameOf(id)), id)];
  const pick = state.pick ?? null;
  if (!host) return el('.first-shown', {}, el('span.muted', {}, t('goesFirst')), el('span.choice', {}, label(pick)));
  const option = id => el('button', { type: 'button', ariaPressed: String(pick === id), onclick: () => net.send({ t: 'first', id }) }, label(id));
  return el('.first-pick', {}, el('p.muted', {}, t('goesFirst')), el('.segment', { role: 'group', ariaLabel: t('goesFirst') }, option(null), state.players.filter(p => p.online).map(p => option(p.id))));
}

// Whether everyone gets a captain.
function captainSwitch(host) {
  const { captains } = state, info = el('small.muted', {}, t('captainsInfo'));
  if (!host) return el('.first-pick', {}, el('.first-shown', {}, el('span.muted', {}, t('captains')), el('span.choice', {}, t(captains ? 'on' : 'off'))), captains && info);
  const box = el('input', { id: 'captains', type: 'checkbox', checked: captains, onchange: () => net.send({ t: 'captains', on: box.checked }) });
  box.setAttribute('role', 'switch');
  return el('.setting.captainset', {}, el('.settingrow', {}, el('label', {}, box, el('span', {}, t('captains')))), info);
}

// How well the bots play. The levels are presets of the traits under Advanced, and any other mix
// reads "Custom". The host sets them; the others only see the level.
let advanced = false; // whether the traits are showing
let dragging = false; // the page is not rebuilt under a slider that is being moved
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => {
  if (dragging) setTimeout(() => { dragging = false; if (state) render(); });
});
// The host's own changes show at once. Until the server has caught up with the latest one, its
// older answers must not move the sliders back.
let ahead = null; // { traits, until }
function changeTraits(traits, msg) {
  state.traits = traits;
  ahead = { traits, until: Date.now() + 2000 };
  net.send(msg);
}
function catchUp(msg) {
  if (!ahead) return;
  if (Date.now() > ahead.until || Object.keys(TRAITS).every(k => msg.traits[k] === ahead.traits[k])) ahead = null;
  else msg.traits = ahead.traits;
}
function slide(id, [min, max, step], label, change) {
  const output = el('output'), input = el('input', { id: 'slide-' + id, type: 'range', min, max, step, ariaLabel: label, onpointerdown: () => { dragging = true; }, oninput: () => change(Number(input.value)) });
  const set = (value, text) => {
    if (Number(input.value) !== value) input.value = value;
    output.textContent = text;
    input.style.setProperty('--at', (value - min) / (max - min)); // colors the track up to the handle
  };
  return { input, set, head: el('.levelname', {}, el('span', {}, label), output) };
}
function levelPicker(host) {
  const name = n => (n ? t('levelOf', { n }) : t('custom'));
  if (!host) return el('.first-shown', {}, el('span.muted', {}, t('botLevel')), el('span.choice', {}, name(levelOf(state.traits))));
  const choose = level => { changeTraits({ ...state.traits, ...PRESETS[level] }, { t: 'level', level }); show(); };
  const main = slide('level', [1, 5, 1], t('botLevel'), choose);
  main.input.onclick = () => { if (!levelOf(state.traits)) choose(Number(main.input.value)); }; // the same level again brings its preset back
  const rows = Object.keys(TRAITS).map(key => {
    const [label, hint] = t('trait')[key], s = slide(key, TRAITS[key], label, value => { changeTraits({ ...state.traits, [key]: value }, { t: 'trait', key, value }); show(); });
    const text = n => (TRAITS[key][1] === 100 ? t('percent', { n }) : String(n));
    return { box: el('.level', {}, s.head, s.input, el('small.muted', {}, hint)), show: () => s.set(state.traits[key], text(state.traits[key])) };
  });
  const show = () => {
    const level = levelOf(state.traits);
    main.set(level ?? nearest(), name(level));
    main.input.classList.toggle('custom', !level);
    rows.forEach(r => r.show());
  };
  show();
  const more = el('details.advanced', { open: advanced, ontoggle: () => { advanced = more.open; } }, el('summary', {}, t('advanced')), el('.traits', {}, rows.map(r => r.box)));
  return el('.bots', {}, el('.level', {}, main.head, main.input, el('.notches', { ariaHidden: 'true' }, [1, 2, 3, 4, 5].map(() => el('i')))), more);
}
// Where the level's handle rests for a mix of its own: the preset with the closest traits.
function nearest() {
  const far = l => Object.entries(PRESETS[l]).reduce((a, [k, v]) => a + Math.abs(v - state.traits[k]) / (TRAITS[k][1] - TRAITS[k][0]), 0);
  return Number(Object.keys(PRESETS).reduce((a, b) => (far(b) < far(a) ? b : a)));
}

function lobby() {
  const held = document.activeElement?.id; // the page is drawn again, so keep the keyboard where it was
  const host = state.you === state.host, online = state.players.filter(p => p.online).length;
  const act = (path, label, onclick) => el('button.act', { type: 'button', title: label, ariaLabel: label, onclick }, icon(path));
  const rows = state.players.map(p => el('li' + (p.online ? '' : '.gone'), {}, face(p.id), tint(el('span.who', {}, p.name), p.id),
    p.id === state.host && el('span.crown', { title: t('host'), role: 'img', ariaLabel: t('host') }, icon(CROWN)),
    !p.online && el('small.muted', {}, t('offline')),
    p.id === state.you ? act(PEN, t('editProfile'), editProfile)
      : host && act(CROSS, t('removePlayer', { name: p.name }), () => net.send({ t: 'kick', id: p.id }))));
  while (rows.length < MAX_PLAYERS) rows.push(host ? el('li.empty', {}, el('button.addbot', { type: 'button', onclick: () => net.send({ t: 'bot' }) }, icon(ADD_BOT), el('span.who', {}, t('addBot')))) : el('li.empty', {}, el('.avatar'), el('span.who', {}, t('openSeat'))));
  const exit = el('button.link.iconbtn', { type: 'button', title: t('leave'), ariaLabel: t('leave'), onclick: leave }, icon(EXIT));
  screen(el('.home.lobby', {}, el('.corner.left', {}, exit), el('.corner', {}, debugTools(),
    el('button.btn.howto', { type: 'button', onclick: howTo }, t('howTo')),
    settingsButton(), fullButton(), languageButton(), themeButton()), el('div.homebox', {},
    el('.share', {},
      el('button.qrbtn', { type: 'button', title: t('copyLink'), ariaLabel: t('copyLink'), onclick: copyLink }, qr(), el('small.muted', {}, t('clickCopy'))),
      el('.coderow', {}, el('h1', {}, code), el('button.iconbtn', { type: 'button', title: t('copyCode'), ariaLabel: t('copyCode'), onclick: copyCode }, icon(COPY)))),
    el('ul.roster', {}, rows),
    state.players.some(p => p.bot) && levelPicker(host),
    captainSwitch(host),
    online >= MIN_PLAYERS && firstPicker(host),
    host && el('button.btn.primary', { disabled: online < MIN_PLAYERS, onclick: () => net.send({ t: 'start' }) }, t('start')),
    online < MIN_PLAYERS ? el('p.muted', {}, t('needPlayers')) : !host && el('p.muted', {}, t('waitHost', { name: nameOf(state.host) })))));
  if (held?.startsWith('slide-') || held === 'captains') document.getElementById(held)?.focus({ preventScroll: true });
}

// ---- Table: built once per game, then updated in place so things can animate -
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const act = msg => net?.send({ no: state.game.no, step: state.step, ...msg });
// The rules expect a deck, and the page only knows how many cards it has.
const rulesView = g => ({ ...g, deck: { length: g.deck } });

function buildTable(g) {
  const T = { no: g.no, step: null, people: [], prev: null, busy: false };
  const mineAt = g.seats.findIndex(s => s.id === state.you), n = g.seats.length;
  T.me = mineAt;
  g.seats.forEach((s, i) => {
    const mine = i === mineAt, P = { id: s.id, i, mine, avatar: el('.avatar'), name: el('.name'), order: (i - mineAt + n) % n };
    const who = el(mine ? 'button.who2' : '.who2', mine ? { type: 'button', title: t('profile'), onclick: editProfile } : {}, P.avatar, P.name);
    P.captain = el('span.captain', { hidden: true });
    P.score = el('b.score');
    P.ability = el('p.ability', { hidden: true });
    P.bank = el('.bank');
    P.root = el('.person' + (mine ? '.self' : ''), {}, el('.idline', {}, who, P.captain, P.score), P.ability, P.bank);
    P.root.dataset.id = s.id;
    P.root.style.setProperty('--own', `var(--p${seedOf(s.id)})`);
    P.root.addEventListener('click', () => { if (P.root.classList.contains('pick')) send({ t: 'pick', seat: i }); });
    T.people.push(P);
  });
  T.status = el('.status', { role: 'status' });
  T.deck = el('button.pile.deck', { type: 'button', ariaLabel: t('drawCard'), onclick: () => send({ t: 'draw' }) });
  T.sea = el('.pile.seapile');
  T.haul = el('.haul', { role: 'group', ariaLabel: t('haul') });
  T.choices = el('.choices', { role: 'group', ariaLabel: t('fromSea') });
  T.stash = el('button.btn.stash', { type: 'button', onclick: () => send({ t: 'stash' }) });
  T.cards = el('.cards', {}, el('.pack', {}, el('small', { ariaHidden: 'true' }, t('haul')), T.haul), T.sack = el('.pack.sack', {}, el('small', { ariaHidden: 'true' }, t('fromSea')), T.choices));
  T.board = el('ol.leaderboard', { ariaLabel: t('leaderboard') });
  T.center = el('.center', {}, T.status, T.board, T.deck, T.cards, T.sea, el('.stashrow', {}, T.stash));
  const others = T.people.filter(P => !P.mine).sort((a, b) => a.order - b.order);
  T.view = el('.game', {}, el('header.top', {}, T.debug = el('span'), tool(BOOK, t('rulesShort'), howTo), settingsButton(), fullButton(), languageButton(), themeButton()),
    T.others = el('.others.of' + others.length, {}, others.map(P => P.root)), T.center, T.people[mineAt].root);
  T.board.style.setProperty('--half', Math.ceil(n / 2));
  T.tips = tips(T.view);
  peeks(T);
  T.view.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') light(T, e.target.closest('.person, .leaderboard li')?.dataset.id); });
  T.view.addEventListener('pointerleave', () => light(T));
  T.stop = () => { clearTimeout(T.asking); clearTimeout(T.folding); T.closeTip?.(); T.tips.close(); document.querySelectorAll('.flyer').forEach(f => f.remove()); };
  screen(T.view);
  if (barShowing()) T.closeTip = swipeTip();
  return T;
}
// On iPhones only a finger can shrink the address bar. This asks for that swipe when the table opens
// with the bar showing. The swipe goes through to the page, and the window leaves as it starts.
const SWIPE_MS = 4000, SWIPED = 10; // ms, px
function swipeTip() {
  const ring = el('span.countdown', { ariaHidden: 'true' }), hand = el('.swipehand', { ariaHidden: 'true' });
  ring.innerHTML = '<svg><rect pathLength="1"/></svg>';
  ring.style.setProperty('--ms', SWIPE_MS + 'ms');
  hand.innerHTML = SWIPE;
  const tip = el('.swipetip', { role: 'status' }, el('.swipebox', {}, hand, el('h2', {}, t('swipeUp')), el('p.muted', {}, t('swipeWhy')), ring));
  const listening = new AbortController(), { signal } = listening, top = scrollY;
  let touching = false, startY = 0;
  const leave = () => { tip.style.pointerEvents = 'none'; setTimeout(() => tip.remove(), 200); };
  const close = () => {
    if (signal.aborted) return;
    listening.abort();
    clearTimeout(timer);
    tip.classList.add('gone');
    // It must stay under the finger until that lifts. Otherwise the page never hears that it did,
    // and the swipe can land on the table below instead of the page.
    if (!touching) leave();
  };
  const timer = setTimeout(close, SWIPE_MS);
  tip.addEventListener('touchstart', e => { touching = true; startY = e.touches[0].clientY; }, { passive: true });
  tip.addEventListener('touchmove', e => { if (startY - e.touches[0].clientY > SWIPED) close(); }, { passive: true });
  for (const type of ['touchend', 'touchcancel']) tip.addEventListener(type, e => {
    touching = e.touches.length > 0;
    if (signal.aborted && !touching) leave();
  }, { passive: true });
  addEventListener('scroll', () => { if (scrollY - top > SWIPED) close(); }, { signal, passive: true });
  addEventListener('resize', () => { if (!barShowing()) close(); }, { signal });
  document.body.append(tip);
  return close;
}
addEventListener('resize', () => { if (table) { table.open = null; unfold(table); fit(table); table.tips.close(); } });

function send(msg) {
  const T = table;
  if (!T || T.busy || T.waiting) return;
  T.busy = true;
  act(msg);
  T.view.querySelectorAll('.pick').forEach(e => e.classList.remove('pick'));
  T.stash.disabled = true;
  setTimeout(() => { if (table === T && T.busy) { T.busy = false; drawTable(); } }, 3000); // the message was lost
}

// ---- What a card or captain does: hover with a mouse, hold with a finger ----
// Nodes carry their text as node.tip = () => [title, text], with the player it names, if any, as a third. Both answer at once, except a hold on
// something a tap acts on. close() closes the bubble, and refresh()
// keeps it right after the table was drawn again: it stays for as long as the mouse rests there.
const TIP_WAIT_MS = 220;
const findTip = node => { while (node && !node.tip) node = node.parentElement; return node; };
// The bubble over or under a node. Inside an open window it belongs to that window, or it would be hidden.
function bubble(node, title, text, picked) {
  const r = node.getBoundingClientRect(), box = el('.tip', { role: 'tooltip' }, title && el('b', {}, title), el('span', {}, ...naming(text, picked)));
  (node.closest('dialog') ?? document.body).append(box);
  const w = box.offsetWidth, h = box.offsetHeight, above = r.top - h - 10;
  box.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
  box.style.top = (above > 8 ? above : Math.min(innerHeight - h - 8, r.bottom + 10)) + 'px';
  return box;
}
function tips(view) {
  let box, timer, on = null, held = false, mouse = null;
  const find = findTip;
  const close = () => { clearTimeout(timer); box?.remove(); box = on = null; };
  const open = node => { close(); on = node; box = bubble(node, ...node.tip()); };
  view.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    mouse = { x: e.clientX, y: e.clientY };
    if (!(e.movementX || e.movementY)) return; // not when the table moves under a resting mouse
    const node = find(e.target);
    if (node === on) return;
    if (node) open(node); else close();
  });
  view.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') close(); });
  view.addEventListener('pointerdown', e => {
    held = false;
    if (e.pointerType !== 'mouse') mouse = null;
    const node = e.pointerType === 'mouse' ? null : find(e.target);
    if (!node) return close();
    const show = () => { held = !!node.closest('.pick'); open(node); };
    if (node.closest('.pick')) { close(); timer = setTimeout(show, TIP_WAIT_MS); } else show();
  });
  for (const type of ['pointerup', 'pointercancel']) view.addEventListener(type, e => { if (e.pointerType !== 'mouse') close(); });
  view.addEventListener('click', e => { if (held) { e.stopPropagation(); e.preventDefault(); } held = false; }, true); // it was read, not picked
  view.addEventListener('contextmenu', e => { if (find(e.target)) e.preventDefault(); });
  const refresh = () => {
    if (!box || !mouse) return; // a finger closes it by lifting
    const node = find(document.elementFromPoint(mouse.x, mouse.y));
    if (!node || !view.contains(node)) close();
    else if (node !== on || box.textContent !== node.tip().slice(0, 2).join('')) open(node);
  };
  return { close, refresh };
}

// Labels of buttons and icons. The browser shows a title only after a long wait, so with a mouse the
// title becomes a bubble of our own.
let label = null; // { node, box }
// For labels that change while the table is on the screen.
function relabel(node, text) {
  node.ariaLabel = text;
  if (node.dataset.label === undefined) node.title = text; else node.dataset.label = text;
  if (label?.node === node && label.box.textContent !== text) { label.box.remove(); label.box = bubble(node, null, text); }
}
const closeLabel = () => { label?.box.remove(); label = null; };
document.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return;
  const node = e.target.closest?.('[title], [data-label]');
  if (label && label.node === node && label.box.isConnected) return;
  closeLabel();
  if (!node) return;
  if (node.title) { node.dataset.label = node.title; node.removeAttribute('title'); }
  const card = findTip(e.target);
  if (card && node.contains(card)) return; // the card has more to say
  if (node.textContent.trim() !== node.dataset.label || node.querySelector('.word')?.offsetWidth === 0) label = { node, box: bubble(node, null, node.dataset.label) };
});
document.documentElement.addEventListener('pointerleave', closeLabel);
addEventListener('pointerdown', closeLabel, true);

// ---- Drawing ----
// Where every known card is. Cards the page has never seen come from the deck.
function places(g) {
  const at = new Map();
  g.row.forEach(x => at.set(x.c, 'row'));
  g.sea.forEach(c => at.set(c, 'sea'));
  g.seats.forEach((s, i) => s.bank.forEach(b => b.forEach(c => at.set(c, 'seat' + i))));
  return at;
}
const FLY_MS = 480;
// Cards that changed place fly there. shown is what was on the screen before: { card id: rectangle }.
function flights(T, g, shown) {
  const before = T.prev && places(T.prev), now = places(g);
  if (!before || still() || document.hidden) return;
  const seen = r => (r?.width ? r : null); // a folded stack has no size, so its cards fly to the player's picture
  const spot = (where, c) => {
    if (!where.startsWith('seat')) return (where === 'sea' ? T.sea : T.deck).getBoundingClientRect();
    const P = T.people[where.slice(4)];
    return seen(P.bank.children[suit(c)].getBoundingClientRect()) ?? P.avatar.getBoundingClientRect();
  };
  const moved = [...now].filter(([c, where]) => (before.get(c) ?? 'deck') !== where);
  const gap = g.stage === 'bonus' ? BONUS_GAP_MS : 45;
  const order = new Map((g.last?.cards ?? []).map((c, i) => [c, i]));
  moved.sort((a, b) => (order.get(a[0]) ?? 0) - (order.get(b[0]) ?? 0)).forEach(([c, where], i) => {
    const was = before.get(c) ?? 'deck', from = seen(shown.get(c)) ?? spot(was, c), target = T.view.querySelector(`[data-card="${c}"]`), to = seen(target?.getBoundingClientRect()) ?? spot(where, c);
    const h = Math.max(from.height, to.height, 60), w = h / 1.4, delay = i * gap;
    const pose = (r, turn) => `translate(${r.left + r.width / 2 - w / 2}px, ${r.top + r.height / 2 - h / 2}px) scale(${Math.min(1, r.height / h)}) rotateY(${turn}deg)`;
    const hidden = was === 'deck' && !T.prev.peek.includes(c), fly = el('.flyer', { ariaHidden: 'true' }, cardEl(c), hidden && el('.card.back'));
    fly.style.setProperty('--cw', w + 'px');
    if (fly.children[1]) fly.children[1].innerHTML = WAVES;
    document.body.append(fly);
    const timing = { duration: FLY_MS, delay, easing: 'cubic-bezier(.3, .7, .2, 1)', fill: 'both' };
    fly.animate([{ transform: pose(from, hidden ? 180 : 0), opacity: delay && was !== 'row' ? 0 : 1 }, { opacity: 1, offset: .1 }, { transform: pose(to, 0), opacity: 1 }], timing).finished.then(() => fly.remove(), () => fly.remove());
    target?.animate([{ opacity: 0 }, { opacity: 0 }], { duration: delay + FLY_MS - 30 });
  });
}

function cardEl(c, tag = 'span', props = {}) {
  const k = SUITS[suit(c)], e = el(`${tag}.card.${k}`, { ariaLabel: t('card', { suit: t('suit')[k][0], n: value(c) }), ...props });
  if (tag === 'span') e.setAttribute('role', 'img');
  e.innerHTML = `<b>${value(c)}</b>${suitArt(k)}`;
  e.tip = () => t('suit')[k];
  return e;
}
// One stack of a stash: its suit, the highest card and how many cards it has.
function stackEl(s, k, tag = 'span', props = {}) {
  const name = SUITS[k], b = s.bank[k], label = t('suit')[name][0];
  const e = el(`${tag}.chip.${name}` + (b.length ? '' : '.none'), { ariaLabel: b.length ? t('stackOf', { suit: label, n: value(b[0]), count: b.length }) : t('noStack', { suit: label }), ...props });
  if (tag === 'span') e.setAttribute('role', 'img');
  e.innerHTML = suitArt(name) + (b.length ? `<b>${value(b[0])}</b>` : '') + (b.length > 1 ? `<i>${b.length}</i>` : '');
  e.tip = () => t('suit')[name];
  if (b.length) e.dataset.card = b[0];
  return e;
}
// A text that ends by naming a player, with that name highlighted in the player's color.
function naming(text, id) {
  const at = id === undefined ? -1 : text.lastIndexOf(nameOf(id));
  return at < 0 ? [text] : [text.slice(0, at), tint(el('b.picked', {}, nameOf(id)), id), text.slice(at + nameOf(id).length)];
}
const captainTip = s => {
  const [name, text] = t('captain')[s.captain];
  const picked = state.game.seats[s.target]?.id; // only Davy Jones picks a player
  return picked ? [name, `${text} ${t('haunts', { name: nameOf(picked) })}`, picked] : [name, text];
};
function captainArt(e, captain) {
  const k = SUITS[CAPTAINS[captain]];
  e.classList.remove(...SUITS);
  e.classList.add(k);
  e.innerHTML = suitArt(k);
}

// On phones the other players' stacks are folded away. They unfold over the table: one player's while
// a finger holds their name or after a tap on it, everyone's while someone picks from them.
const PHONE = 860, HOLD_MS = 350, FOLD_MS = 900; // px as in style.css, a longer press closes on release, time to see a card leave
const RAIDS = ['cannon', 'sword', 'rob'];
function unfold(T) {
  const phone = innerWidth <= PHONE, any = phone && (T.raid || T.open != null), was = T.others.classList.contains('unfolded');
  if (any && !was) { // the table below keeps its place
    T.others.style.height = T.others.offsetHeight + 'px';
    T.others.style.setProperty('--row', Math.max(...[...T.others.children].map(e => e.offsetHeight)) + 'px');
  }
  if (!any) T.others.style.height = '';
  T.others.classList.toggle('unfolded', any);
  T.others.classList.toggle('raid', phone && !!T.raid);
  for (const P of T.people) P.root.classList.toggle('open', any && (T.raid || T.open === P.i));
}
function peeks(T) {
  let since = 0, closing = false, pressed = false;
  const set = i => { T.open = i; unfold(T); };
  T.view.addEventListener('pointerdown', e => {
    if (innerWidth > PHONE) return;
    const P = T.people.find(P => !P.mine && P.root.contains(e.target));
    if (!P) { if (T.open != null) set(null); return; }
    pressed = !T.raid && !!e.target.closest('.idline') && !e.target.closest('.captain');
    if (!pressed) return;
    since = e.timeStamp;
    closing = T.open === P.i;
    set(P.i);
  });
  for (const type of ['pointerup', 'pointercancel']) T.view.addEventListener(type, e => {
    if (pressed && (closing || type === 'pointercancel' || e.timeStamp - since > HOLD_MS)) set(null);
    pressed = false;
  });
  T.others.addEventListener('contextmenu', e => { if (innerWidth <= PHONE) e.preventDefault(); });
}
function raid(T, on) {
  if (on) { clearTimeout(T.folding); T.folding = null; if (!T.raid) { T.raid = true; T.open = null; unfold(T); } }
  else if (T.raid && !T.folding) T.folding = setTimeout(() => { T.folding = null; T.raid = false; unfold(T); }, FOLD_MS);
}

// The largest cards that fit the middle without scrolling. Below the smallest size it scrolls.
// When a map brings up so many cards that they would get tiny, they cover the table instead.
const PACK = 20, LABEL = 22; // px: padding of the sea's box, a label's line
function fit(T) {
  const phone = innerWidth <= PHONE, gap = phone ? 6 : 10, haul = T.haul.children.length, sea = T.choices.children.length;
  const small = phone ? 44 : 72, haulAt = w => (sea ? Math.min(w, small) : w); // the haul steps back while a map is read
  const rows = (n, w, W) => Math.ceil(n / Math.max(1, Math.floor((W + gap) / (w + gap)))) * (w * 1.4 + gap);
  const room = () => [T.cards.clientWidth - 6, T.cards.clientHeight - 6]; // without its padding
  const was = T.cards.classList.contains('over');
  T.cards.classList.remove('over');
  let [W, H] = room(), w = phone ? 84 : 120;
  const tall = () => (haul ? rows(haul, haulAt(w), W) + (sea ? LABEL + 16 : 0) : 0) + (sea ? rows(sea, w, W - PACK) + LABEL + PACK : 0);
  while (w > 34 && tall() > H) w -= 2;
  const over = sea > 0 && w < (phone ? 48 : 64);
  if (over) {
    T.cards.classList.add('over');
    [W, H] = [T.cards.clientWidth - 20, T.cards.clientHeight - 20];
    H -= (haul ? rows(haul, small, W) + LABEL + 16 : 0) + LABEL + PACK;
    for (w = phone ? 84 : 120; w > 46 && rows(sea, w, W - PACK) > H;) w -= 2;
    if (!was && !still()) T.cards.animate([{ opacity: 0 }, { opacity: 1 }], 180);
  }
  T.cards.style.setProperty('--cw', w + 'px');
  T.haul.style.setProperty('--cw', (over ? small : haulAt(w)) + 'px');
}

// The host can end the wait. It cannot be closed: it goes away when everyone is back.
function askHost(T, missing) {
  clearTimeout(T.asking);
  if (!missing.length || state.you !== state.host) {
    T.ask?.remove();
    T.ask = null;
    return;
  }
  const show = () => {
    if (table !== T) return;
    T.ask?.remove();
    T.ask = el('.ask', { role: 'alertdialog', ariaLabel: t('waitTitle') }, el('h2', {}, t('waitTitle')),
      el('.missing', {}, missing.map(id => el('.waitfor', {}, face(id), tint(el('span.pname', {}, nameOf(id)), id)))), el('p.muted', {}, t('waitText')),
      el('button.btn.danger', { onclick: () => net.send({ t: 'lobby' }) }, t('backToRoom')));
    T.view.append(T.ask);
  };
  if (T.ask) show();
  else T.asking = setTimeout(show, 1500); // a quick reload should not flash it
}

// Everyone picks one of two captains at the same time.
function askCaptain(T, g) {
  const s = g.seats[T.me], choosing = g.phase === 'captains';
  if (!choosing) { T.captains?.remove(); T.captains = null; return; }
  const waiting = g.seats.filter(x => !x.chose && x.id !== s.id).map(x => nameOf(x.id)), sig = JSON.stringify([s.captain, T.davy, waiting, state.players.map(p => p.name)]);
  if (T.captains && T.captainSig === sig) return;
  T.captainSig = sig;
  const seen = !!T.captains;
  T.captains?.remove();
  const choose = (captain, target) => act({ t: 'captain', captain, target });
  const card = captain => {
    const [name, text] = t('captain')[captain], art = el('span.captain');
    captainArt(art, captain);
    return el(`button.captaincard` + (s.captain ? '' : '.pick'), { type: 'button', disabled: !!s.captain, onclick: () => {
      if (captain !== 'davy' || g.seats.length === 2) return choose(captain);
      T.davy = true;
      askCaptain(T, state.game);
    } }, art, el('b', {}, name), el('span.muted', {}, text));
  };
  T.captains = el('.ask.captains' + (seen ? '.seen' : ''), { role: 'dialog', ariaLabel: t('chooseCaptain') },
    ...(T.davy && !s.captain ? [el('h2', {}, t('chooseTarget')), el('.targets', {}, g.seats.map((x, i) => i !== T.me && el('button.target.pick', { type: 'button', onclick: () => choose('davy', i) }, face(x.id), tint(el('span.pname', {}, nameOf(x.id)), x.id)))),
      el('button.link', { type: 'button', onclick: () => { T.davy = false; askCaptain(T, state.game); } }, t('cancel'))]
      : [el('h2', {}, t(s.captain ? 'captains' : 'chooseCaptain')), el('.captainrow', {}, (s.captain ? [s.captain] : s.offer).map(card)),
        s.captain && waiting.length > 0 && el('p.muted', {}, t('captainWait', { names: waiting.join(t('sep')) }))]));
  T.view.append(T.captains);
}

function statusText(T, g, missing) {
  const name = nameOf(g.seats[g.turn].id), mine = g.turn === T.me, did = t('did'), who = mine ? t('yourTurn') : t('turnOf', { name });
  if (missing.length) return [t('waiting', { names: missing.map(nameOf).join(t('sep')) })];
  if (g.phase !== 'play') return [];
  if (g.stage === 'bust') return [did[saved(g).some(Boolean) ? 'safe' : 'bust'], who];
  if (g.stage === 'stashed') return [did.stash, who];
  if (g.stage === 'bonus') { const n = g.last.cards.length; return [n ? fill(did.bonus[Math.min(n, 2)], { n }) : did.stash, who]; }
  if (g.stage === 'ask') return [who, t(mine ? 'ask' : 'asking')[g.ask.kind]];
  if (g.stage === 'act' && !g.deck) return [did.dry, who];
  const wants = g.need ? fill(t('mustDraw')[Math.min(g.need, 2)], { n: g.need }) : '';
  if (g.stage === 'act') return [who, wants || (mine ? t(g.drew ? 'drawOrStash' : 'drawFirst') : t(g.peeked ? 'spying' : 'drawing'))];
  return [who, g.last.card !== undefined ? t('suit')[SUITS[suit(g.last.card)]][0] : ''];
}

// A line of text with the players' names in their colors.
function colored(text) {
  const parts = [text];
  for (const { id } of state.game.seats) {
    const at = parts.findIndex(p => typeof p === 'string' && p.includes(nameOf(id)));
    if (at < 0 || !nameOf(id)) continue;
    const [before, ...after] = parts[at].split(nameOf(id));
    parts.splice(at, 1, before, tint(el('span', {}, nameOf(id)), id), after.join(nameOf(id)));
  }
  return parts;
}
// The mouse on a player's box or leaderboard row lights up both, in that player's color.
function light(T, id) {
  T.lit = id;
  for (const e of [...T.board.children, ...T.people.map(P => P.root)]) e.classList.toggle('lit', e.dataset.id === id);
}
// Place, name and points, best first. Rows glide to their new place.
function drawBoard(T, g) {
  const was = new Map([...T.board.children].map(e => [e.dataset.id, e.getBoundingClientRect()]));
  const order = g.seats.map(s => ({ id: s.id, n: scoreOf(s) })).sort((a, b) => b.n - a.n);
  T.board.replaceChildren(...order.map(({ id, n }, i) => { const e = tint(el('li', {}, el('i', {}, String(i + 1)), el('span', {}, nameOf(id)), el('b', {}, String(n))), id); e.dataset.id = id; e.classList.toggle('you', id === state.you); return e; }));
  light(T, T.lit);
  if (still()) return;
  for (const e of T.board.children) {
    const a = was.get(e.dataset.id), b = e.getBoundingClientRect();
    if (a && (Math.abs(a.top - b.top) > 1 || Math.abs(a.left - b.left) > 1)) e.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: 'none' }], { duration: 400, easing: 'cubic-bezier(.3, .7, .2, 1)' });
  }
}

function drawTable() {
  const g = state.game;
  if (table?.no !== g.no) table = buildTable(g);
  const T = table, over = g.phase === 'over', rules = rulesView(g);
  const missing = over ? [] : g.seats.filter(s => !state.players.find(p => p.id === s.id)?.online).map(s => s.id);
  if (T.step !== state.step) { T.step = state.step; T.busy = false; T.fresh = true; } else T.fresh = false;
  T.waiting = missing.length > 0;
  const mine = !over && !T.waiting && !T.busy && g.phase === 'play' && g.turn === T.me, asked = mine && g.stage === 'ask' ? options(rules) : [];
  T.debug.replaceChildren(debugTools() ?? '');

  const shown = new Map();
  if (T.fresh) for (const e of T.view.querySelectorAll('[data-card]')) shown.set(Number(e.dataset.card), e.getBoundingClientRect());

  T.people.forEach(P => {
    const s = g.seats[P.i];
    paintAvatar(P.avatar, nameOf(P.id), pictureOf(P.id), seedOf(P.id));
    tint(P.name, P.id).textContent = nameOf(P.id);
    tint(P.score, P.id);
    P.root.classList.toggle('turn', g.phase === 'play' && g.turn === P.i);
    P.root.classList.toggle('away', missing.includes(P.id));
    P.root.classList.toggle('pick', asked.some(o => o.seat === P.i && o.suit === undefined));
    P.score.textContent = scoreOf(s);
    relabel(P.score, t('points', { n: scoreOf(s) }));
    P.captain.hidden = P.ability.hidden = !s.captain;
    if (s.captain) {
      if (P.captain.dataset.is !== s.captain) captainArt(P.captain, P.captain.dataset.is = s.captain);
      P.captain.tip = () => captainTip(s);
      const [title, text, picked] = captainTip(s);
      P.captain.ariaLabel = title;
      P.ability.replaceChildren(el('b', {}, title), ' ', ...naming(text, picked));
    }
    P.bank.replaceChildren(...SUITS.map((_, k) => {
      const can = asked.some(o => o.seat === P.i && o.suit === k);
      return stackEl(s, k, can ? 'button' : 'span', can ? { type: 'button', className: `chip ${SUITS[k]} pick`, onclick: () => send({ t: 'pick', seat: P.i, suit: k }) } : {});
    }));
  });

  // The deck, with the cards a spyglass shows on top of it.
  const mayDraw = mine && canDraw(rules), peek = g.peek ?? [];
  T.deck.disabled = !mayDraw;
  T.deck.classList.toggle('pick', mayDraw);
  T.deck.classList.toggle('empty', !g.deck);
  const back = el('.card.back');
  back.innerHTML = g.deck ? `${WAVES}<b>${g.deck}</b>` : '';
  T.deck.replaceChildren(back, ...peek.map((c, i) => { const e = cardEl(c); e.style.setProperty('--i', i); e.style.zIndex = 9 - i; e.dataset.card = c; return e; }));
  T.deck.classList.toggle('peeking', peek.length > 0);
  relabel(T.deck, t('deck', { n: g.deck }));
  const top = g.sea.at(-1);
  T.sea.replaceChildren(top === undefined ? el('.card.back.void') : cardEl(top), el('small', {}, t('seaCount', { n: g.sea.length })));

  const keep = g.stage === 'bust' ? saved(rules) : [];
  T.haul.replaceChildren(...g.row.map((x, i) => {
    const e = cardEl(x.c);
    e.dataset.card = x.c;
    if (g.stage === 'bust') e.classList.add(keep[i] ? 'kept' : 'lost');
    return e;
  }));
  const choosing = g.ask?.kind === 'map' ? g.ask.cards : [];
  T.sack.hidden = !choosing.length;
  T.cards.classList.toggle('choosing', choosing.length > 0);
  T.choices.replaceChildren(...choosing.map(c => (mine ? cardEl(c, 'button', { type: 'button', className: `card ${SUITS[suit(c)]} pick`, onclick: () => send({ t: 'pick', card: c }) }) : cardEl(c))));
  T.center.classList.toggle('bust', g.stage === 'bust');
  T.ring?.remove();
  T.ring = null;
  if (g.stage === 'bust' && !T.waiting) {
    T.ring = el('span.countdown', { ariaHidden: 'true' });
    T.ring.innerHTML = '<svg><rect pathLength="1"/></svg>';
    T.ring.style.setProperty('--ms', BUST_MS + 'ms');
    T.center.append(T.ring);
  }
  // What stashing now would add to the score.
  const mayStash = mine && canStash(rules) && g.deck > 0, me = g.seats[g.turn];
  const after = me.bank.map((b, k) => [...b, ...g.row.map(x => x.c).filter(c => suit(c) === k)].sort((a, b) => value(b) - value(a)));
  T.stash.replaceChildren(t('stash'), el('b', {}, `+${scoreOf({ ...me, bank: after }) - scoreOf(me)}`));
  T.stash.disabled = !mayStash;
  T.stash.classList.toggle('off', g.turn !== T.me || g.phase !== 'play');
  const [head, small] = statusText(T, g, missing);
  T.status.replaceChildren(el('b', {}, ...colored(head ?? '')), el('small', {}, small ?? ''));
  if (over) T.status.replaceChildren(el('button.btn', { type: 'button', onclick: () => { T.hide = false; T.result.hidden = false; } }, t('result')));
  drawBoard(T, g);
  raid(T, g.phase === 'play' && g.stage === 'ask' && RAIDS.includes(g.ask.kind));
  fit(T);
  if (T.fresh) {
    flights(T, g, shown);
    if (g.last?.seat !== undefined && ['cannon', 'sword', 'misfire'].includes(g.last.t) && !still()) T.people[g.last.seat].root.animate([{ translate: '0' }, { translate: '-5px' }, { translate: '5px' }, { translate: '-3px' }, { translate: '0' }], { duration: 320 });
    T.prev = g;
  }
  askCaptain(T, g);
  askHost(T, missing);
  drawResult(T, g, over);
  T.tips.refresh();
}

function drawResult(T, g, over) {
  const seen = !!T.result; // only the first showing is animated
  T.result?.remove();
  T.result = null;
  if (!over) return;
  const host = state.you === state.host, enough = state.players.filter(p => p.online).length >= MIN_PLAYERS;
  const best = g.winners.map(i => g.seats[i]), rest = g.seats.filter(s => !best.includes(s)).sort((a, b) => scoreOf(b) - scoreOf(a));
  const person = s => el('.wperson', {}, face(s.id), tint(el('span.pname', {}, nameOf(s.id)), s.id));
  const chips = s => el('.minis', {}, SUITS.map((_, k) => s.bank[k].length > 0 && stackEl(s, k)));
  const points = s => tint(el('span.points', {}, String(scoreOf(s))), s.id);
  const title = best.length > 1 ? t('tie', { names: best.map(s => nameOf(s.id)).join(t('sep')) }) : best[0].id === state.you ? t('youWin') : t('wins', { name: nameOf(best[0].id) });
  const close = best.length === 1 && rest.some(s => scoreOf(s) === scoreOf(best[0]));
  T.result = el('.veil' + (seen ? '.seen' : ''), { hidden: !!T.hide }, el('.result', { role: 'dialog', ariaLabel: t('result') },
    best.map(s => el('.won', {}, person(s), el('.wonwith', {}, chips(s), points(s)))),
    el('div', {}, el('h2', {}, title), close && el('p.muted', {}, t('moreCards'))),
    rest.length > 0 && el('.losers', {}, rest.map(s => el('.loser', {}, person(s), chips(s), points(s)))),
    host ? el('.row', {}, el('button.btn.primary', { disabled: !enough, onclick: () => net.send({ t: 'start' }) }, t('again')), el('button.btn', { onclick: () => net.send({ t: 'lobby' }) }, t('backToRoom')),
      state.debug && el('button.btn.withicon', { onclick: () => net.send({ t: 'log' }) }, icon(BUG), t('getLog')))
      : el('p.muted', {}, t('waitAgain')),
    el('.row', {}, el('button.link', { onclick: () => { T.hide = true; T.result.hidden = true; } }, t('seeBoard')), !host && el('button.link', { onclick: leave }, t('leave')))));
  T.view.append(T.result);
}

function render() {
  if (state.game?.seats.some(s => s.id === state.you)) drawTable();
  else if (!dragging) lobby();
}

// Reloading mid-game drops you straight back into your seat.
keyReady.then(() => {
  if (store.get('name' + mySlot)) Object.assign(me, { name: cleanName(store.get('name' + mySlot)), avatar: store.get('avatar' + mySlot) });
  if (!me.name) saveMe({ ...me, name: randomName() }); // kept until they change it
  const link = codeFromLink();
  if (link && store.get('room' + mySlot) === link) enter(link, false);
  else home();
});
addEventListener('hashchange', () => { const c = codeFromLink(); if (c && c !== code) { net?.close(); net = state = null; home(); } });
