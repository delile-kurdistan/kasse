/* Friseurmobil Kasse – Oberfläche und Abläufe (ohne Fremdbibliotheken) */
'use strict';

const APP_VERSION = '1.9.27';
const SLOTS = 18; // 6 Spalten x 3 Zeilen
const VAT_RATES = [0, 7, 19];
const COLORS = ['#8e8e93', '#c0392b', '#d35400', '#b7950b', '#1e8449', '#117a65', '#2471a3', '#6c3483', '#a93260', '#34495e'];

/* ---------- Hilfsfunktionen ---------- */
const $ = (s, r) => (r || document).querySelector(s);
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style') Object.assign(e.style, v);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e) e[k] = v;
    else e.setAttribute(k, v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false || c === '') continue;
    e.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return e;
}
const SVG = {
  check: '<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  x: '<path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  back: '<path d="M19 12H5m6-6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  note: '<path d="M6 3h12v15l-2 3-2-3-2 3-2-3-2 3-2-3z" fill="currentColor"/><path d="M8.5 7.5h7M8.5 10.5h7M8.5 13.5h4" stroke="#0b0b0c" stroke-width="1.3" stroke-linecap="round"/>',
  percent: '<circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M8 16l8-8" stroke="#0b0b0c" stroke-width="1.8" stroke-linecap="round"/><circle cx="8.6" cy="8.6" r="1.7" fill="none" stroke="#0b0b0c" stroke-width="1.5"/><circle cx="15.4" cy="15.4" r="1.7" fill="none" stroke="#0b0b0c" stroke-width="1.5"/>',
  gift: '<path d="M3 9h18v4H3zM5 13h14v8H5z" fill="currentColor"/><path d="M12 9v12" stroke="#0b0b0c" stroke-width="1.6"/><path d="M12 8.5c-1-3-5-4-5-1.5S10 9 12 8.5zm0 0c1-3 5-4 5-1.5S14 9 12 8.5z" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  folder: '<path d="M3 6h7l2 2h9v11H3z" fill="currentColor"/>',
  grid: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" fill="currentColor"/>',
  pct: '<path d="M7 18L17 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="7.5" cy="7.5" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="16.5" cy="16.5" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/>',
  keys: '<rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 9h2m2 0h2m2 0h2M7 12h2m2 0h2m2 0h2M7 15h10" stroke="currentColor" stroke-width="1.6"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 9h18M8 3v4M16 3v4" stroke="currentColor" stroke-width="2"/><path d="M8.5 14.5l2.5 2.5 4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  book: '<path d="M6 3h12v18H6z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 7h6M9 11h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M4 7h2m-2 5h2m-2 5h2" stroke="currentColor" stroke-width="2"/>',
  drive: '<rect x="3" y="7" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M17 9h4v6h-4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 10v4m-2-2l2 2 2-2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.5 12l2.5 2.5 4.5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  gear: '<circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  plus: '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  list: '<path d="M8 7h12M8 12h12M8 17h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="4" cy="7" r="1.2" fill="currentColor"/><circle cx="4" cy="12" r="1.2" fill="currentColor"/><circle cx="4" cy="17" r="1.2" fill="currentColor"/>',
  play: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 8.5l5 3.5-5 3.5z" fill="currentColor"/>',
  warn: '<path d="M12 3l10 18H2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 10v5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="18" r="1.1" fill="currentColor"/>',
  lock: '<rect x="5" y="10" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 10V7a4 4 0 018 0v3" fill="none" stroke="currentColor" stroke-width="2"/>',
  del: '<path d="M9 5h11v14H9l-6-7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 9.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
};
function icon(name, cls) {
  const s = h('span', { class: 'ic ' + (cls || '') });
  s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + SVG[name] + '</svg>'; // nur feste Symbole, nie Benutzereingaben
  return s;
}
const pad2 = (n) => String(n).padStart(2, '0');
function fmt(c) {
  const neg = c < 0; c = Math.abs(Math.round(c));
  const e = Math.floor(c / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '-' : '') + '€ ' + e + ',' + pad2(c % 100);
}
const num = (c) => (c / 100).toFixed(2).replace('.', ',');
function parseAmount(s) {
  s = String(s == null ? '' : s).trim().replace(/[€\s]/g, '');
  if (s === '') return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const v = Number(s);
  return isFinite(v) && v >= 0 ? Math.round(v * 100) : null;
}
const dDate = (ts) => { const d = new Date(ts); return pad2(d.getDate()) + '-' + pad2(d.getMonth() + 1) + '-' + d.getFullYear(); };
const dTime = (ts) => { const d = new Date(ts); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };
const dShort = (ts) => { const d = new Date(ts); return pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + '.'; };
const dISO = (ts) => { const d = new Date(ts); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const shortOf = (name) => (name || '?').replace(/[^A-Za-zÄÖÜäöü0-9]/g, '').slice(0, 2).toUpperCase() || '?';

/* ---------- Zustand ---------- */
const S = {
  staff: [], user: null, shifts: [], parked: [],
  products: [], discounts: [], company: {}, ops: {}, register: {}, tse: {}, layout: null, lastBackup: 0,
  view: 'home', cart: newCart(), group: 'root', page: 0,
  sel: {}, edGroup: 'root', edPage: 0, moving: null, repMode: 'tag', repSel: null, setTab: 'beleg'
};
function newCart() { return { items: [], saleDisc: null, notes: [], voucher: 0 }; }
function defaults() {
  return {
    company: { name: 'Friseurmobil Cut & Drive UG (haftungsbeschränkt)', street: 'Hagelstr. 2', zip: '45731', city: 'Waltrop', country: 'Deutschland', taxNo: '', vatId: '', contact: 'www.friseurmobil.de', header: '', footer: 'Vielen Dank für Ihren Besuch!', logo: '' },
    ops: { cash: true, card: false, change: true, instant: false, autoPdf: true, reportMail: 'info@friseurmobil.de', idleOn: true, idleSec: 60, idleFit: 'cover', idleHint: true, idleHome: true },
    register: { kasseId: '1' },
    tse: { provider: 'none', fiskaly: { baseUrl: '', tssId: '', clientId: '' } }
  };
}
function emptyPage() { return new Array(SLOTS).fill(null); }
function emptyLayout() { return { groups: { root: { name: 'Hauptseite', pages: [emptyPage()] } } }; }

async function loadState() {
  const def = defaults();
  S.products = await DB.all('products');
  S.discounts = await DB.all('discounts');
  S.company = Object.assign(def.company, await DB.getSetting('company', {}));
  S.ops = Object.assign(def.ops, await DB.getSetting('ops', {}));
  S.register = Object.assign(def.register, await DB.getSetting('register', {}));
  const t = await DB.getSetting('tse', {});
  S.tse = Object.assign(def.tse, t, { fiskaly: Object.assign(def.tse.fiskaly, t.fiskaly || {}) });
  S.layout = await DB.getSetting('layout', null) || emptyLayout();
  S.lastBackup = await DB.getSetting('lastBackup', 0);
  S.staff = await DB.getSetting('staff', []);
  S.shifts = await DB.getSetting('shifts', []);
  S.parked = await DB.getSetting('parked', []);
  if (!S.staff.some((p) => p.id === S.user)) S.user = null;
  TSE.configure(S.tse);
  if (typeof Cloud !== 'undefined') await Cloud.load();
  if (typeof Sync !== 'undefined') await Sync.load();
}
const saveLayout = () => DB.setSetting('layout', S.layout);
const product = (id) => S.products.find((p) => p.id === id);
const discount = (id) => S.discounts.find((d) => d.id === id);

/* Erstausstattung: Produkte, Rabatte und Verkaufsansicht wie im Video erkannt.
   Preis null = Preis wird beim Verkauf abgefragt. */
async function seed() {
  const SH = { herren: 'HH', damen: 'DH', waschen: 'WA', wachsg: 'WG', wachs: 'WAX', bart: 'BA', bartf: 'BF', shampoo: 'SN', tru: 'TRU', cola: 'CC', zero: 'CZ', capri: 'CS', damenkf: 'DK', dauer: 'DW', durst: 'DM', ansatz: 'AF' };
  const P = (id, name, price, color, vat) => ({ id, name, bon: '', price, vat: vat == null ? 19 : vat, short: SH[id] || shortOf(name), shortSet: !!SH[id], color: color || COLORS[0], img: '' });
  const products = [
    P('herren', 'Herren Haarschnitt', 1700, COLORS[6]), P('bart', 'Bart', 1200, COLORS[2]), P('augen', 'Augenbrauen', 1000, COLORS[8]),
    P('waschen', 'Waschen', null, COLORS[5]), P('damen', 'Damen Haarschnitt', null, COLORS[3]), P('parfum', 'Parfüm', null, COLORS[7]),
    P('wachsg', 'Wachs Gesicht', null, COLORS[4]), P('bartf', 'Bart färben', null, COLORS[9]), P('shampoo', 'Shampoo Novon', null, COLORS[6]),
    P('wachs', 'Wachs', null, COLORS[1]), P('tru', 'TRU Prof. Schaum', null, COLORS[0]), P('mobil', 'Mobil', null, COLORS[4]),
    P('ansatz', 'Ansatz-Färbung', null), P('damenkf', 'Damen Komplettfärbung', null), P('dauer', 'Dauerwelle komplett', null),
    P('capri', 'Capri Sun', null, COLORS[2]), P('cola', 'Coca Cola 0,2', 150, COLORS[1]), P('zero', 'Cola Zero', null, COLORS[9]), P('durst', 'Durstlöscher Multi', null, COLORS[3])
  ];
  const D = (id, name, type, value, single) => ({ id, name, bon: '', type, value, single });
  const discounts = [
    D('r1', '1 € Rabatt', 'amount', 100, true), D('r2', '2 € Rabatt', 'amount', 200, true), D('r5', '5 € Rabatt', 'amount', 500, true),
    D('halb', 'Halber Preis', 'percent', 50, true), D('m10', 'Minus 10 Prozent', 'percent', 10, false)
  ];
  const p = (id) => ({ t: 'p', id }), d = (id) => ({ t: 'd', id }), f = (fn) => ({ t: 'f', fn });
  const layout = emptyLayout();
  layout.groups.root.pages[0] = [
    p('herren'), p('bart'), p('augen'), p('waschen'), p('damen'), p('parfum'),
    p('wachsg'), p('bartf'), p('shampoo'), p('wachs'), p('tru'), { t: 'g', id: 'getraenke' },
    f('note'), d('r1'), d('r2'), d('r5'), f('voucher'), p('mobil')
  ];
  const gp = emptyPage(); ['capri', 'cola', 'zero', 'durst'].forEach((id, i) => { gp[i] = p(id); });
  layout.groups.getraenke = { name: 'Getränke', pages: [gp] };
  for (const x of products) await DB.put('products', x);
  for (const x of discounts) await DB.put('discounts', x);
  await DB.setSetting('layout', layout);
  await DB.setSetting('seeded', Date.now());
}

/* Einmalige Datenanpassung für Version 1.1: mitgelieferte Produktfotos, Logo, zweite Seite zum Wischen. */
async function migrate() {
  if (await DB.getSetting('dataVersion', 1) >= 2) return;
  const IMG = ['herren', 'bart', 'augen', 'waschen', 'damen', 'wachsg', 'bartf', 'shampoo', 'wachs', 'tru', 'mobil', 'capri'];
  const products = await DB.all('products');
  for (const p of products) if (IMG.includes(p.id) && !p.img) { p.img = 'img/' + p.id + '.jpg'; await DB.put('products', p); }
  const co = await DB.getSetting('company', {});
  if (!co.logo) { co.logo = 'img/logo.png'; await DB.setSetting('company', co); }
  const layout = await DB.getSetting('layout', null);
  if (layout && layout.groups.root.pages.length === 1) {
    const used = new Set();
    for (const g of Object.values(layout.groups)) for (const pg of g.pages) for (const x of pg) if (x && x.t === 'p') used.add(x.id);
    const free = products.filter((p) => !used.has(p.id)).sort((a, b) => a.name.localeCompare(b.name, 'de')).slice(0, SLOTS);
    if (free.length) { const pg = emptyPage(); free.forEach((p, i) => { pg[i] = { t: 'p', id: p.id }; }); layout.groups.root.pages.push(pg); await DB.setSetting('layout', layout); }
  }
  await DB.setSetting('dataVersion', 2);
}
async function migrate3() {
  if (await DB.getSetting('dataVersion', 1) >= 3) return;
  if (!(await DB.getSetting('staff', null))) await DB.setSetting('staff', [{ id: 'm1', name: 'Mitarbeiter 1', color: COLORS[6], img: '' }, { id: 'm2', name: 'Mitarbeiter 2', color: COLORS[2], img: '' }]);
  await DB.setSetting('dataVersion', 3);
}
const saveStaff = () => DB.setSetting('staff', S.staff);
const currentStaff = () => S.staff.find((p) => p.id === S.user) || null;
/* Geschäftstag eines Belegs: bei einem Nachtrag der nachgetragene Tag (12 Uhr), sonst der Buchungszeitpunkt.
   Der Beleg selbst behält immer die echte Buchungszeit (ts) und kommt in den nächsten Tagesabschluss. */
const bizTs = (r) => (r && r.forDay ? +new Date(r.forDay + 'T12:00:00') : r.ts);
/* Nachträge (forDay) sind eigene Korrektureinträge und gehören nie in einen Tagesabschluss. */
const tillOpen = (recs) => recs.filter((r) => !r.forDay);
function avatarEl(p, cls) {
  const a = h('span', { class: 'avatar ' + (cls || '') });
  if (p.img) a.style.backgroundImage = 'url(' + JSON.stringify(p.img) + ')';
  else { a.style.background = p.color || COLORS[0]; a.textContent = (p.name || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase(); }
  return a;
}

/* ---------- Dialoge ---------- */
function modal(el, o) {
  o = o || {};
  const wrap = h('div', { class: 'overlay' });
  wrap.append(h('div', { class: 'dialog ' + (o.size || '') }, el));
  const close = () => wrap.remove();
  if (o.dismiss !== false) wrap.addEventListener('click', (e) => { if (e.target === wrap) { close(); if (o.onDismiss) o.onDismiss(); } });
  $('#modals').append(wrap);
  return close;
}
function ask(title, text, buttons) {
  return new Promise((res) => {
    let close;
    const el = h('div', { class: 'alert' }, h('h3', null, title), text && h('p', null, text),
      h('div', { class: 'alert-btns' }, buttons.map((b) => h('button', { class: b.cls || '', onclick: () => { close(); res(b.value); } }, b.label))));
    close = modal(el, { size: 'small', onDismiss: () => res(null) });
  });
}
const info = (t, x) => ask(t, x, [{ label: 'OK', value: true, cls: 'strong' }]);
const confirmBox = (t, x, yes, danger) => ask(t, x, [{ label: yes || 'OK', value: true, cls: danger ? 'danger' : 'strong' }, { label: 'Abbrechen', value: false }]);
function toast(msg, action) {
  const t = h('div', { class: 'toast' }, h('span', null, msg), action && h('button', { onclick: () => { t.remove(); action.fn(); } }, action.label));
  $('#toasts').replaceChildren(t);
  setTimeout(() => t.remove(), action ? 6000 : 2600);
}
function promptText(title, initial, placeholder) {
  return new Promise((res) => {
    let close;
    const inp = h('input', { type: 'text', value: initial || '', placeholder: placeholder || '', class: 'prompt-input', autocomplete: 'off' });
    const ok = () => { close(); res(inp.value.trim()); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
    const el = h('div', { class: 'alert' }, h('h3', null, title), inp,
      h('div', { class: 'alert-btns' }, h('button', { class: 'strong', onclick: ok }, 'Fertig'), h('button', { onclick: () => { close(); res(null); } }, 'Abbrechen')));
    close = modal(el, { size: 'small', onDismiss: () => res(null) });
    setTimeout(() => inp.focus(), 50);
  });
}
function pickList(title, items) {
  return new Promise((res) => {
    let close;
    const el = h('div', { class: 'picker' },
      h('div', { class: 'dlg-head' }, h('span', null, title), h('button', { class: 'dlg-x', onclick: () => { close(); res(null); } }, icon('x'))),
      h('div', { class: 'picker-list' }, items.length ? items.map((it) => h('button', { class: 'picker-item' + (it.danger ? ' danger' : ''), onclick: () => { close(); res(it.value); } }, it.thumb, h('span', null, it.label), it.right && h('em', null, it.right)))
        : h('p', { class: 'empty' }, 'Keine Einträge vorhanden.')));
    close = modal(el, { size: 'medium', onDismiss: () => res(null) });
  });
}
/* Ziffernblock mit Eingabe als Text ("12,5") */
function makeEntry(onChange) {
  let s = '';
  const set = (v) => { s = v; onChange(s); };
  const key = (k) => {
    if (k === 'back') return set(s.slice(0, -1));
    if (k === ',') { if (!s.includes(',')) set((s || '0') + ','); return; }
    if (s.includes(',') && s.split(',')[1].length >= 2) return;
    if (s.replace(',', '').length >= 7) return;
    set(s === '0' ? k : s + k);
  };
  const pad = h('div', { class: 'numpad' }, ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', ',', 'back'].map((k) =>
    h('button', { class: 'key', onclick: () => key(k) }, k === 'back' ? icon('del') : k)));
  return { pad, set, get: () => s, cents: () => parseAmount(s) };
}
function amountPad(title, sub) {
  return new Promise((res) => {
    let close;
    const disp = h('div', { class: 'pad-display' }, '€');
    const entry = makeEntry((s) => { disp.textContent = '€ ' + s; });
    const el = h('div', { class: 'padbox' },
      h('div', { class: 'dlg-head' }, h('button', { class: 'link', onclick: () => { close(); res(null); } }, 'Abbrechen'), h('span', null, title),
        h('button', { class: 'link strong', onclick: () => { const c = entry.cents(); if (c == null) return; close(); res(c); } }, 'Fertig')),
      sub && h('div', { class: 'pad-sub' }, sub), disp, entry.pad);
    close = modal(el, { size: 'pad', onDismiss: () => res(null) });
  });
}
/* Datei bereitstellen: Der Knopf löst Teilen/Sichern direkt in der Berührung aus (wichtig für iPadOS). */
function fileReady(name, blob, text, meta) {
  const file = new File([blob], name, { type: blob.type });
  const canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }));
  let close;
  const download = () => {
    const a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  };
  const el = h('div', { class: 'alert' }, h('h3', null, 'Datei ist bereit'), h('p', { class: 'fname' }, name), text && h('p', null, text),
    h('div', { class: 'alert-btns' },
      canShare && h('button', { class: 'strong', onclick: async () => { try { await navigator.share(Object.assign({ files: [file] }, meta || {})); close(); } catch (e) { if (e.name !== 'AbortError') download(); } } }, 'Teilen / In Dateien sichern'),
      h('button', { class: canShare ? '' : 'strong', onclick: () => { download(); } }, 'Herunterladen'),
      h('button', { onclick: () => close() }, 'Schließen')));
  close = modal(el, { size: 'small' });
}
function printEl(el) {
  $('#print').replaceChildren(el.cloneNode(true));
  window.print();
}

/* ---------- Navigation ---------- */
let renderToken = 0;
async function render() {
  const my = ++renderToken;
  if (S.backfill && S.view !== 'sale') S.backfill = null; // Nachtrag-Modus gilt nur in der Verkaufsansicht, nie für spätere normale Verkäufe
  const views = { home: viewHome, sale: viewSale, sales: viewSales, admin: viewAdmin, products: viewProducts, discounts: viewDiscounts, layout: viewLayout, reports: viewReports, backup: viewBackup, audit: viewAudit, settings: viewSettings, ...(window.EXTRA_VIEWS || {}) };
  let el;
  try { el = await views[S.view](); }
  catch (e) { console.error(e); el = h('div', { class: 'page' }, h('p', { class: 'empty' }, 'Fehler: ' + (e.message || e)), h('button', { class: 'btn', onclick: () => go('home') }, 'Zum Hauptmenü')); }
  if (my !== renderToken) return;
  const th = (S.ops && S.ops.theme) || 'hell';
  document.body.className = 'v-' + S.view + ' th-' + th + (th !== 'hell' ? ' skin' : '');
  $('#app').replaceChildren(el);
  if (el.onMounted) el.onMounted();
  keepCart();
}
/* Offenen Warenkorb merken: Lädt die App neu (Update, iPad schließt die App, Absturz),
   ist der angefangene Vorgang danach wieder da und kann abgerechnet werden. */
const CART_KEY = 'fmCart' + (DB.demo ? 'Uebung' : '');
let cartChecked = false; // erst nach dem Wiederherstellen beim Start mitschreiben, sonst würde der erste Bildschirm den Vorgang löschen
function keepCart() {
  if (!cartChecked) return;
  try {
    if (S.cart && S.cart.items && S.cart.items.length && !S.backfill) localStorage.setItem(CART_KEY, JSON.stringify({ ts: Date.now(), user: S.user || null, cart: S.cart }));
    else localStorage.removeItem(CART_KEY);
  } catch (e) { /* Speicher voll oder gesperrt: egal, der Beleg selbst liegt in der Datenbank */ }
}
async function restoreCart() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(CART_KEY) || 'null'); } catch (e) { saved = null; }
  cartChecked = true;
  if (!saved || !saved.cart || !Array.isArray(saved.cart.items) || !saved.cart.items.length) return;
  S.cart = Object.assign(newCart(), saved.cart);
  S.user = saved.user && S.staff.some((p) => p.id === saved.user) ? saved.user : null;
  S.group = 'root'; S.page = 0;
  await go('sale');
  const who = currentStaff();
  info('Offener Vorgang wiederhergestellt', 'Die Kasse wurde neu gestartet, während ein Verkauf offen war (' + dDate(saved.ts) + ', ' + dTime(saved.ts) + (who ? ', ' + who.name : '') + '):\n\n'
    + S.cart.items.map((i) => '• ' + i.name).join('\n') + '\n\nSumme ' + fmt(calcCart(S.cart).total) + '\n\nBitte jetzt abrechnen. Wenn der Kunde schon gegangen ist und nicht bezahlt hat, die Positionen antippen, um sie zu entfernen.');
}
function go(view) { S.view = view; return render(); }

/* ---------- Hauptmenü ---------- */
async function viewHome() {
  const warnings = [];
  const st = await TSE.provider().status();
  if (!st.ok) warnings.push('TSE nicht angebunden: Belege werden gespeichert, aber nicht signiert. Die Kasse ist so nicht für den Echtbetrieb mit Bargeld zugelassen (KassenSichV).');
  const days = S.lastBackup ? Math.floor((Date.now() - S.lastBackup) / 864e5) : null;
  if (days == null) warnings.push('Es wurde noch keine Sicherung erstellt (Administration › Sicherung).');
  else if (days >= 7) warnings.push('Die letzte Sicherung ist ' + days + ' Tage alt.');
  return h('div', { class: 'home' },
    h('div', { class: 'home-main' },
      S.company.logo ? h('img', { class: 'home-logo', src: S.company.logo, alt: '' }) : h('div', { class: 'wordmark' }, h('span', null, 'Friseurmobil'), h('b', null, 'Kasse')),
      h('div', { class: 'home-meta' }, 'Version ' + APP_VERSION + ' · Kasse ' + S.register.kasseId),
      S.staff.length ? [h('div', { class: 'who' }, 'Wer kassiert?'),
        h('div', { class: 'profiles' }, S.staff.map((p) => h('button', { class: 'profile', onclick: () => { S.user = p.id; S.cart = newCart(); S.group = 'root'; S.page = 0; go('sale'); } }, avatarEl(p), h('span', null, p.name))))]
        : h('button', { class: 'btn big', onclick: () => { S.user = null; S.group = 'root'; S.page = 0; go('sale'); } }, icon('play'), 'Verkauf starten'),
      h('button', { class: 'btn outline', onclick: () => go('sales') }, icon('list'), 'Verkäufe vom ' + dShort(Date.now())),
      warnings.length ? h('button', { class: 'warnbtn', onclick: () => info('Hinweise', warnings.join('\n\n')) }, icon('warn'), warnings.length + (warnings.length === 1 ? ' Hinweis' : ' Hinweise')) : null),
    tabbar('home'));
}
function tabbar(active) {
  return h('nav', { class: 'tabbar' },
    h('button', { class: active === 'home' ? 'on' : '', onclick: () => go('home') }, icon('play'), 'Verkauf'),
    h('button', { class: active === 'admin' ? 'on' : '', onclick: () => go('admin') }, icon('lock'), 'Administration'));
}

/* ---------- Verkauf ---------- */
function calcCart(cart) {
  const lines = cart.items.map((it) => {
    const base = it.price * it.qty;
    let d = 0;
    if (it.disc) d = it.disc.type === 'percent' ? Math.round(base * it.disc.value / 100) : Math.min(it.disc.value, base);
    return Object.assign({}, it, { base, discount: d, saleShare: 0, gross: base - d });
  });
  const sub = lines.reduce((a, l) => a + l.gross, 0);
  let sd = 0;
  if (cart.saleDisc && sub > 0) {
    sd = cart.saleDisc.type === 'percent' ? Math.round(sub * cart.saleDisc.value / 100) : Math.min(cart.saleDisc.value, sub);
    let rest = sd;
    const pos = lines.filter((l) => l.gross > 0);
    pos.forEach((l, i) => {
      const share = i === pos.length - 1 ? Math.min(rest, l.gross) : Math.min(rest, l.gross, Math.round(sd * l.gross / sub));
      l.saleShare = share; l.gross -= share; rest -= share;
    });
    sd -= rest;
  }
  const by = {};
  lines.forEach((l) => { by[l.vat] = (by[l.vat] || 0) + l.gross; });
  const vatRows = Object.keys(by).map(Number).sort((a, b) => a - b).map((r) => {
    const net = Math.round(by[r] / (1 + r / 100));
    return { rate: r, net, tax: by[r] - net, gross: by[r] };
  });
  return { lines, sub, saleDiscount: sd, total: sub - sd, vatRows };
}
function slotInfo(slot) {
  if (!slot) return null;
  if (slot.t === 'p') { const p = product(slot.id); return p && { label: p.name, img: p.img, color: p.color, short: p.short || shortOf(p.name) }; }
  if (slot.t === 'd') { const d = discount(slot.id); return d && { label: d.name, ic: 'percent' }; }
  if (slot.t === 'g') {
    const g = S.layout.groups[slot.id]; if (!g) return null;
    const mosaic = [];
    for (const pg of g.pages) for (const x of pg) { if (x && x.t === 'p' && product(x.id) && mosaic.length < 9) mosaic.push(product(x.id)); }
    return mosaic.length ? { label: g.name, mosaic } : { label: g.name, ic: 'folder' };
  }
  if (slot.t === 'f') return slot.fn === 'note' ? { label: 'Notiz', ic: 'note' } : { label: 'Gutscheinzahlung', ic: 'gift' };
  if (slot.t === 'back') return { label: 'Zurück', ic: 'back' };
  return null;
}
function tileEl(slot, onTap, extraCls) {
  const i = slotInfo(slot);
  if (!i) return h('div', { class: 'tile free ' + (extraCls || ''), onclick: onTap ? () => onTap(slot) : null }, h('div', { class: 'pic' }), h('div', { class: 'cap' }, ''));
  const pic = h('div', { class: 'pic' + (i.ic ? ' fn' : '') });
  if (i.mosaic) { pic.className = 'pic mosaic'; i.mosaic.forEach((p) => { const c = h('i'); if (p.img) c.style.backgroundImage = 'url(' + JSON.stringify(p.img) + ')'; else c.style.background = p.color; pic.append(c); }); }
  else if (i.img) pic.style.backgroundImage = 'url(' + JSON.stringify(i.img) + ')';
  else if (i.ic) pic.append(icon(i.ic));
  else { pic.style.background = i.color; pic.textContent = i.short; }
  return h('div', { class: 'tile ' + (extraCls || ''), role: 'button', tabIndex: 0, onclick: () => onTap(slot) }, pic, h('div', { class: 'cap' }, i.label));
}
function pageSlots(gid, page) {
  const g = S.layout.groups[gid] || S.layout.groups.root;
  const slots = (g.pages[page] || emptyPage()).slice();
  if (gid !== 'root') slots[SLOTS - 1] = { t: 'back' };
  return slots;
}
/* Raster passend zum Bildschirm: Kachelgröße bleibt (fast) gleich, Spalten und Zeilen richten sich nach dem Platz.
   Vorlage: 2048 x 1536 Einheiten bei 6 x 3 Kacheln (1 Einheit = --u). */
function saleDims() {
  const W = window.innerWidth, H = window.innerHeight - (DB.demo ? 30 : 0), k = 0.9;
  const cols = Math.max(3, Math.floor((W + 14.5) / (173 * k)));
  const rows = Math.max(2, Math.floor((H - 150 * k - 14 * k + 4) / (202.5 * k)));
  const u = Math.min(W / (cols * 346 - 28), H / (321 + rows * 405));
  return { cols, rows, u };
}
function salePages(gid, per) {
  const g = S.layout.groups[gid], isRoot = gid === 'root';
  if (per === SLOTS) return g.pages.map((_, i) => pageSlots(gid, i)); // Standard-iPad: exakt wie in der Verkaufsansicht angelegt
  const items = [];
  g.pages.forEach((pg) => pg.forEach((x, i) => { if (x && slotInfo(x) && (isRoot || i < SLOTS - 1)) items.push(x); }));
  const cap = isRoot ? per : per - 1, out = [];
  for (let i = 0; i < Math.max(1, Math.ceil(items.length / cap)); i++) {
    const pg = items.slice(i * cap, (i + 1) * cap);
    while (pg.length < cap) pg.push(null);
    if (!isRoot) pg.push({ t: 'back' });
    out.push(pg);
  }
  return out;
}
function viewSale() {
  if (!S.layout.groups[S.group]) { S.group = 'root'; S.page = 0; }
  const c = calcCart(S.cart);
  const cart = S.cart;
  const filled = cart.items.length || cart.saleDisc || cart.notes.length || cart.voucher;
  const left = h('div', { class: 'cart-items' });
  if (!filled) left.append(h('button', { class: 'endbtn', onclick: () => { if (S.backfill) { S.backfill = null; S.user = null; return go('backfill'); } go('home'); } }, icon('x'), h('span', null, S.backfill ? 'Nachtrag beenden' : 'Beenden')));
  if (S.backfill) left.append(h('span', { class: 'chip backfill' }, 'Nachtrag ' + dDate(S.backfill.day + 'T12:00:00') + ' · ' + ((currentStaff() || {}).name || 'ohne Profil')));
  if (!filled && S.parked.length) left.append(h('button', { class: 'chip parkchip', onclick: () => showParked() }, h('b', null, 'P'), S.parked.length + ' geparkt'));
  cart.items.forEach((it, idx) => {
    const p = product(it.pid);
    const th = h('button', { class: 'thumb', title: it.name + ' entfernen', onclick: () => { cart.items.splice(idx, 1); render(); } });
    if (p && p.img) th.style.backgroundImage = 'url(' + JSON.stringify(p.img) + ')';
    else { th.style.background = (p && p.color) || COLORS[0]; th.textContent = (p && p.short) || shortOf(it.name); }
    if (it.disc) th.append(h('i', { class: 'badge' }, '%'));
    left.append(th);
  });
  if (cart.saleDisc) left.append(h('button', { class: 'chip', onclick: () => { cart.saleDisc = null; render(); } }, cart.saleDisc.name));
  if (cart.voucher) left.append(h('button', { class: 'chip', onclick: () => { cart.voucher = 0; render(); } }, 'Gutschein ' + fmt(cart.voucher)));
  cart.notes.forEach((n, idx) => left.append(h('button', { class: 'chip', onclick: () => { cart.notes.splice(idx, 1); render(); } }, 'Notiz: ' + n)));
  const bar = h('header', { class: 'cartbar' }, left, h('div', { class: 'total' }, fmt(c.total)),
    cart.items.length ? h('button', { class: 'paybtn', 'aria-label': 'Verkauf abschließen', onclick: checkout }, icon('check')) : h('span', { class: 'paybtn ghost' }));
  const g = S.layout.groups[S.group];
  const dim = saleDims();
  const pages = salePages(S.group, dim.cols * dim.rows);
  if (S.page >= pages.length) S.page = pages.length - 1;
  const tpl = { gridTemplateColumns: 'repeat(' + dim.cols + ', calc(318 * var(--u)))', gridTemplateRows: 'repeat(' + dim.rows + ', calc(398 * var(--u)))' };
  const pager = h('div', { class: 'pager' }, pages.map((pg) => h('div', { class: 'grid', style: tpl }, pg.map((s) => tileEl(s, saleTap)))));
  const dots = pages.length > 1 ? h('div', { class: 'dots' }, pages.map((_, i) => h('button', { class: i === S.page ? 'on' : '', 'aria-label': 'Seite ' + (i + 1), onclick: () => pager.scrollTo({ left: i * pager.clientWidth, behavior: 'smooth' }) }))) : null;
  pager.addEventListener('scroll', () => {
    const p = Math.round(pager.scrollLeft / Math.max(1, pager.clientWidth));
    if (p !== S.page && p >= 0 && p < pages.length) { S.page = p; if (dots) [...dots.children].forEach((d, i) => d.classList.toggle('on', i === p)); }
  }, { passive: true });
  const el = h('div', { class: 'sale fx' }, bar, pager, dots);
  el.style.setProperty('--u', dim.u + 'px');
  el.onMounted = () => { pager.scrollLeft = S.page * pager.clientWidth; };
  return el;
}
async function saleTap(slot) {
  if (!slot) return;
  const cart = S.cart;
  if (slot.t === 'back') { S.group = 'root'; S.page = 0; return render(); }
  if (slot.t === 'g') { S.group = slot.id; S.page = 0; return render(); }
  if (slot.t === 'p') {
    const p = product(slot.id); if (!p) return;
    let price = p.price;
    if (price == null) { price = await amountPad('Brutto-Preis', p.name); if (price == null) return; }
    cart.items.push({ pid: p.id, name: p.bon || p.name, price, vat: p.vat, qty: 1, disc: null });
    if (S.ops.instant) return checkout();
    return render();
  }
  if (slot.t === 'd') {
    const d = discount(slot.id); if (!d) return;
    if (!cart.items.length) return toast('Bitte zuerst ein Produkt wählen.');
    let type = d.type, value = d.value;
    if (type === 'ask') { value = await amountPad('Rabatt-Betrag', d.name); if (value == null) return; type = 'amount'; }
    const disc = { name: d.bon || d.name, type, value };
    if (d.single) cart.items[cart.items.length - 1].disc = disc; else cart.saleDisc = disc;
    return render();
  }
  if (slot.t === 'f' && slot.fn === 'note') {
    const t = await promptText('Notiz für den Beleg', '', 'Text eingeben');
    if (t) { cart.notes.push(t); render(); }
    return;
  }
  if (slot.t === 'f' && slot.fn === 'voucher') {
    if (!cart.items.length) return toast('Bitte zuerst ein Produkt wählen.');
    const v = await amountPad('Gutscheinzahlung', 'Betrag, der mit Gutschein bezahlt wird');
    if (v != null) { cart.voucher = v; render(); }
  }
}

/* Bezahlen */
const euroLead = (c) => '€ ' + fmt(c).replace(/\s*€/, '');
/* Eigene Geldschein-Symbole (gezeichnet, keine Abbildung echter Banknoten) */
const BILL_COL = { 5: ['#e3e7e5', '#a9b5b2', '#3d4a47'], 10: ['#f4dcdd', '#d98893', '#7d2434'], 20: ['#dde4f6', '#8ea6dc', '#27418c'], 50: ['#f9e2cc', '#eda25f', '#86450c'], 100: ['#dcefd0', '#8fca6b', '#2c6714'], 200: ['#fcf3c4', '#ecc341', '#735400'] };
function billSvg(n) {
  const [base, band, ink] = BILL_COL[n];
  const star = (cx, cy, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.42 : r; d += (i ? 'L' : 'M') + (cx + q * Math.cos(a)).toFixed(1) + ' ' + (cy + q * Math.sin(a)).toFixed(1); } return d + 'Z'; };
  let stars = ''; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; stars += star(132 + 60 * Math.sin(a), 104 - 60 * Math.cos(a), 11); }
  return '<svg viewBox="0 0 432 224" preserveAspectRatio="none" aria-hidden="true"><rect width="432" height="224" fill="' + base + '"/>'
    + '<path d="M250 0C226 60 282 150 240 224H432V0Z" fill="' + band + '"/>'
    + '<path d="M250 0C226 60 282 150 240 224" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="5"/>'
    + '<path d="' + stars + '" fill="#f3c21b" stroke="#c99700" stroke-width="1"/>'
    + '<rect x="9" y="9" width="414" height="206" rx="10" fill="none" stroke="' + ink + '" stroke-opacity=".28" stroke-width="3"/>'
    + '<text x="408" y="96" text-anchor="end" font-family="-apple-system,Helvetica Neue,Arial,sans-serif" font-size="' + (n > 99 ? 74 : 88) + '" font-weight="800" fill="' + ink + '">' + n + '</text>'
    + '<text x="26" y="198" font-family="-apple-system,Helvetica Neue,Arial,sans-serif" font-size="30" font-weight="800" letter-spacing="2" fill="' + ink + '">EURO</text>'
    + '<text x="404" y="198" text-anchor="end" font-family="-apple-system,Helvetica Neue,Arial,sans-serif" font-size="46" font-weight="700" fill="' + ink + '" fill-opacity=".7">€</text></svg>';
}
function payDialog(due, methods) {
  return new Promise((res) => {
    let close, method = methods[0], given = null;
    const vGiven = h('div', { class: 'pay-val box' }, ''), vChange = h('div', { class: 'pay-val' }, '');
    const upd = () => {
      vGiven.textContent = given == null ? '' : '€ ' + entry.get();
      vChange.textContent = given != null && given >= due ? euroLead(given - due) : '';
    };
    const entry = makeEntry((s) => { given = parseAmount(s); upd(); });
    const notes = [5, 10, 20, 50, 100, 200].map((n) => h('button', { class: 'bill', 'aria-label': n + ' Euro', innerHTML: billSvg(n), onclick: () => entry.set(String(n)) }));
    const seg = methods.length > 1 ? h('div', { class: 'seg pay-seg' }, methods.map((m) => h('button', { class: m === method ? 'on' : '', onclick: (e) => { method = m; [...e.target.parentNode.children].forEach((b) => b.classList.toggle('on', b === e.target)); body.classList.toggle('card', m !== 'Bar'); } }, m))) : null;
    const ok = () => {
      if (method === 'Bar' && given != null && given < due) { toast('Der gegebene Betrag ist kleiner als die Summe.'); return; }
      close(); res({ method, given: method === 'Bar' ? (given == null ? due : given) : null });
    };
    const park = async () => {
      const name = await promptText('Vorgang parken', '', 'Name oder Notiz, z. B. Kundenname');
      if (name == null) return;
      close(); res({ park: true, name });
    };
    const body = h('div', { class: 'paygrid' }, entry.pad, h('div', { class: 'bills' }, notes),
      h('div', { class: 'pay-actions' }, h('button', { class: 'pay-park', 'aria-label': 'Vorgang parken', onclick: park }, h('b', null, 'P')), h('button', { class: 'pay-ok', 'aria-label': 'Bestätigen', onclick: ok }, icon('check'))));
    const el = h('div', { class: 'paybox' },
      h('div', { class: 'dlg-head' }, seg, h('span', null, 'Gegebenen Betrag eingeben'), h('button', { class: 'dlg-x', 'aria-label': 'Schließen', onclick: () => { close(); res(null); } }, icon('x'))),
      h('div', { class: 'pay-sum' },
        h('div', null, h('div', { class: 'pay-val sum' }, euroLead(due)), h('label', null, 'Summe')),
        h('div', null, vGiven, h('label', null, 'Gegeben')),
        h('div', null, vChange, h('label', null, 'Rückgeld'))),
      body);
    close = modal(el, { size: 'pay', onDismiss: () => res(null) });
  });
}
let paying = false;
async function checkout() {
  if (paying || !S.cart.items.length) return;
  paying = true;
  try {
    const c = calcCart(S.cart);
    const voucher = Math.max(0, Math.min(S.cart.voucher || 0, c.total));
    const due = c.total - voucher;
    const methods = [S.ops.cash && 'Bar', S.ops.card && 'Karte'].filter(Boolean);
    if (!methods.length) methods.push('Bar');
    let pay = { method: methods[0], given: due };
    if (due > 0 && !S.ops.instant && (methods.length > 1 || (S.ops.change && methods[0] === 'Bar'))) {
      pay = await payDialog(due, methods);
      if (!pay) return;
      if (pay.park) { await parkCart(pay.name); return; }
    }
    const payments = [];
    if (voucher > 0) payments.push({ method: 'Gutschein', amount: voucher });
    if (due > 0 || !payments.length) payments.push({ method: pay.method, amount: due });
    const cash = pay.method === 'Bar' && due > 0;
    const rec = {
      ts: Date.now(), type: 'sale', kasse: S.register.kasseId, closingId: 0, staffId: S.user || '', staff: (currentStaff() || {}).name || '',
      lines: c.lines.map((l) => ({ pid: l.pid, name: l.name, qty: l.qty, price: l.price, vat: l.vat, base: l.base, discount: l.discount, discName: l.disc ? l.disc.name : '', saleShare: l.saleShare, gross: l.gross })),
      saleDisc: S.cart.saleDisc ? { name: S.cart.saleDisc.name, amount: c.saleDiscount } : null,
      notes: S.cart.notes.slice(), total: c.total, vatRows: c.vatRows, payments,
      given: cash ? pay.given : null, change: cash ? pay.given - due : null, tse: null
    };
    if (S.backfill) { rec.forDay = S.backfill.day; rec.notes.push('Nachtrag für den ' + dDate(bizTs(rec)) + ' (gebucht am ' + dDate(rec.ts) + ')'); }
    try { await saveReceipt(rec); }
    catch (e) {
      /* Prüfen, ob der Beleg trotz Fehlermeldung schon in der Datenbank steht (dann nicht doppelt buchen). */
      let back = null;
      if (rec.id) { try { back = await DB.get('receipts', rec.id); } catch (e2) { back = null; } }
      if (!back || back.ts !== rec.ts) throw e;
      console.warn('Beleg gespeichert, Nacharbeit fehlgeschlagen', e);
    }
    if (typeof afterSale === 'function') { try { await afterSale(rec); } catch (e) { console.warn('Anwesenheit nicht gespeichert', e); } }
    S.cart = newCart(); S.group = 'root'; S.page = 0;
    if (S.staff.length && !S.backfill) { S.user = null; S.view = 'home'; }
    await render();
    if (S.view === 'home' && typeof celebrate === 'function') celebrate(rec);
    toast('Beleg ' + rec.nr + ' gespeichert' + (rec.change ? ' · Rückgeld ' + fmt(rec.change) : ''), { label: 'Beleg anzeigen', fn: () => showReceipt(rec) });
  } catch (e) {
    console.error(e);
    info('NICHT GESPEICHERT', 'Dieser Verkauf wurde NICHT gespeichert (' + (e.message || e) + ').\n\nDer Warenkorb ist noch da. Bitte noch einmal auf den Haken tippen.\n\nKlappt es wieder nicht: Betrag und Leistung auf einen Zettel schreiben, die Kasse-App ganz schließen (nach oben wischen) und neu öffnen. Der offene Vorgang ist danach wieder da.');
  } finally { paying = false; }
}
/* Beleg speichern und – sofern angebunden – über die TSE absichern. */
async function saveReceipt(rec) {
  const prov = TSE.provider();
  let tx = null, tse = null;
  try { tx = await prov.startTransaction(rec); }
  catch (e) { tse = { provider: prov.id, signed: false, error: String(e.message || e) }; }
  await DB.addReceipt(rec);
  if (tx) {
    try { tse = await prov.finishTransaction(tx, rec); }
    catch (e) { tse = { provider: prov.id, signed: false, error: String(e.message || e) }; }
  }
  rec.tse = tse;
  await DB.put('receipts', rec);
  if (typeof Cloud !== 'undefined') Cloud.dirty();
  return rec;
}
async function stornoReceipt(orig) {
  const rec = {
    ts: Date.now(), type: 'storno', ref: orig.nr, refId: orig.id, kasse: S.register.kasseId, closingId: 0, staffId: orig.staffId || '', staff: orig.staff || '',
    lines: orig.lines.map((l) => Object.assign({}, l, { qty: -l.qty, base: -l.base, discount: -l.discount, saleShare: -(l.saleShare || 0), gross: -l.gross })),
    saleDisc: orig.saleDisc ? { name: orig.saleDisc.name, amount: -orig.saleDisc.amount } : null,
    notes: ['Storno zu Beleg ' + orig.nr], total: -orig.total,
    vatRows: orig.vatRows.map((v) => ({ rate: v.rate, net: -v.net, tax: -v.tax, gross: -v.gross })),
    payments: orig.payments.map((p) => ({ method: p.method, amount: -p.amount })), given: null, change: null, tse: null
  };
  if (orig.forDay) rec.forDay = orig.forDay;
  await saveReceipt(rec);
  orig.stornoBy = rec.nr;
  await DB.put('receipts', orig);
  return rec;
}

/* ---------- Belege ---------- */
function receiptEl(r) {
  const c = S.company;
  const row = (a, b, cls) => h('div', { class: 'r-row ' + (cls || '') }, h('span', null, a), h('span', null, b));
  const el = h('div', { class: 'receipt' });
  if (c.logo) el.append(h('img', { class: 'r-logo', src: c.logo, alt: '' }));
  el.append(h('div', { class: 'r-head' }, h('strong', null, c.name), h('div', null, c.street), h('div', null, (c.zip + ' ' + c.city).trim()),
    c.contact && h('div', null, c.contact), c.taxNo && h('div', null, 'St.-Nr.: ' + c.taxNo), c.vatId && h('div', null, 'USt-IdNr.: ' + c.vatId),
    c.header && h('div', { class: 'r-pre' }, c.header)));
  el.append(h('hr'));
  if (r.type === 'storno') el.append(h('div', { class: 'r-title' }, 'STORNO zu Beleg ' + r.ref));
  for (const l of r.lines) {
    el.append(row(l.qty + ' x ' + l.name, fmt(l.base)));
    if (l.qty !== 1 && l.qty !== -1) el.append(row('   je ' + fmt(l.price), '', 'sub'));
    if (l.discount) el.append(row('   ' + (l.discName || 'Rabatt'), fmt(-l.discount), 'sub'));
  }
  if (r.saleDisc && r.saleDisc.amount) el.append(row(r.saleDisc.name, fmt(-r.saleDisc.amount)));
  el.append(h('hr'), row('Summe', fmt(r.total), 'r-total'), h('hr'));
  el.append(h('div', { class: 'r-vat' }, h('span', null, 'USt.'), h('span', null, 'Netto'), h('span', null, 'USt.'), h('span', null, 'Brutto')));
  for (const v of r.vatRows) el.append(h('div', { class: 'r-vat' }, h('span', null, String(v.rate).replace('.', ',') + ' %'), h('span', null, fmt(v.net)), h('span', null, fmt(v.tax)), h('span', null, fmt(v.gross))));
  el.append(h('hr'));
  for (const p of r.payments) el.append(row(p.method, fmt(p.amount)));
  if (r.given != null && r.change) { el.append(row('Gegeben', fmt(r.given)), row('Rückgeld', fmt(r.change))); }
  if (r.notes && r.notes.length) { el.append(h('hr')); r.notes.forEach((n) => el.append(h('div', { class: 'r-note' }, n))); }
  if (r.demo) el.append(h('hr'), h('div', { class: 'r-demo' }, 'ÜBUNGSBELEG – kein echter Verkauf'));
  el.append(h('hr'), row('Beleg-Nr.: ' + r.nr, 'Kasse: ' + r.kasse), row('Datum: ' + dDate(r.ts), 'Zeit: ' + dTime(r.ts) + ':' + pad2(new Date(r.ts).getSeconds())));
  if (r.staff) el.append(row('Es bediente Sie:', r.staff));
  const t = r.tse || {};
  if (t.signed) {
    el.append(h('div', { class: 'r-tse' }, 'TSE-Seriennr.: ' + t.serial, h('br'), 'Transaktion: ' + t.txNumber + ' · Signaturzähler: ' + t.signatureCounter, h('br'),
      'Start: ' + new Date(t.start).toISOString() + ' · Ende: ' + new Date(t.end).toISOString(), h('br'), 'Prüfwert: ' + t.signature));
  } else el.append(h('div', { class: 'r-tse' }, 'TSE: nicht angebunden – Beleg ohne Signatur' + (t.error ? ' (' + t.error + ')' : '')));
  if (r.stornoBy) el.append(h('div', { class: 'r-title' }, 'Storniert durch Beleg ' + r.stornoBy));
  if (c.footer) el.append(h('div', { class: 'r-foot r-pre' }, c.footer));
  return el;
}
function showReceipt(r, onChange) {
  let close;
  const body = receiptEl(r);
  const canStorno = r.type === 'sale' && !r.stornoBy;
  const el = h('div', { class: 'receipt-dlg' },
    h('div', { class: 'dlg-head' }, h('span', null, 'Beleg ' + r.nr), h('button', { class: 'dlg-x', onclick: () => close() }, icon('x'))),
    h('div', { class: 'receipt-scroll' }, body),
    h('div', { class: 'dlg-foot' },
      h('button', { class: 'btn', onclick: () => printEl(body) }, 'Drucken'),
      r.type !== 'test' && h('button', { class: 'btn', onclick: () => printLabel(r) }, 'Etikett 100 × 50 mm'),
      canStorno && h('button', { class: 'btn danger', onclick: async () => {
        if (!await confirmBox('Beleg ' + r.nr + ' stornieren?', 'Es wird ein Storno-Beleg über ' + fmt(-r.total) + ' erzeugt. Der ursprüngliche Beleg bleibt erhalten.', 'Stornieren', true)) return;
        const s = await stornoReceipt(r); close(); toast('Storno-Beleg ' + s.nr + ' gespeichert'); if (onChange) onChange();
      } }, 'Stornieren')));
  close = modal(el, { size: 'medium' });
}
async function viewSales() {
  const recs = tillOpen(await DB.byIndex('receipts', 'closingId', 0)).sort((a, b) => b.id - a.id);
  const sum = recs.reduce((a, r) => a + r.total, 0);
  return h('div', { class: 'page' },
    h('div', { class: 'bar' }, h('button', { class: 'link', onclick: () => go('home') }, 'Fertig'), h('h2', null, 'Offene Verkäufe (noch kein Tagesabschluss)'), h('span', { class: 'bar-r' }, recs.length + ' Vorgänge · ' + fmt(sum))),
    h('div', { class: 'page-body' }, recs.length ? h('div', { class: 'card' }, recs.map((r) => recRow(r, render))) : h('p', { class: 'empty' }, 'Noch keine Verkäufe seit dem letzten Tagesabschluss.')));
}
function recRow(r, onChange) {
  return h('button', { class: 'row tap', onclick: () => showReceipt(r, onChange) },
    h('span', { class: 'lbl wide' }, dDate(r.ts) + ' ' + dTime(r.ts)), h('span', { class: 'grow' }, (r.type === 'storno' ? 'Storno ' : 'Verkauf ') + r.nr + (r.staff ? ' · ' + r.staff : '') + (r.stornoBy ? ' (storniert)' : '') + (r.forDay ? ' · Nachtrag ' + dDate(bizTs(r)) : '')),
    h('span', { class: 'muted' }, r.payments.map((p) => p.method).join(' + ')), h('strong', { class: 'amt' }, fmt(r.total)), h('span', { class: 'chev' }, '›'));
}

/* ---------- Administration ---------- */
async function viewAdmin() {
  const open = tillOpen(await DB.byIndex('receipts', 'closingId', 0));
  const day = open.length ? Math.min(...open.map((r) => r.ts)) : Date.now();
  const T = (ic, cls, label, fn) => h('button', { class: 'atile', onclick: fn }, h('span', { class: 'acirc ' + cls }, icon(ic)), h('span', { class: 'albl ' + cls }, label));
  return h('div', { class: 'admin' },
    h('div', { class: 'agrid' },
      T('grid', 'c1', 'Produkte\nbearbeiten', () => go('products')),
      T('pct', 'c2', 'Rabatte\nbearbeiten', () => go('discounts')),
      T('keys', 'c3', 'Verkaufsansicht\nbearbeiten', () => { S.edGroup = 'root'; S.edPage = 0; S.moving = null; go('layout'); }),
      T('cal', 'c4', dDate(day) + '\nTagesabschluss\ndurchführen', doClosing),
      T('book', 'c5', 'Berichte', () => go('reports')),
      T('drive', 'c6', 'Sicherung', () => go('backup')),
      T('shield', 'c7', 'Finanzprüfung', () => go('audit')),
      T('gear', 'c8', 'Einstellungen', () => go('settings'))),
    tabbar('admin'));
}

/* Formular-Bausteine */
function fText(label, value, onchange, o) {
  o = o || {};
  const inp = o.multiline ? h('textarea', { rows: 3, value: value || '', placeholder: o.placeholder || '' }) : h('input', { type: o.type || 'text', value: value == null ? '' : value, placeholder: o.placeholder || '', inputMode: o.inputMode, autocomplete: 'off', autocapitalize: o.caps || 'sentences' });
  inp.addEventListener('change', () => onchange(inp.value.trim(), inp));
  return h('label', { class: 'row' }, h('span', { class: 'lbl' }, label), inp);
}
function fToggle(label, value, onchange) {
  const inp = h('input', { type: 'checkbox', checked: !!value });
  inp.addEventListener('change', () => onchange(inp.checked));
  return h('label', { class: 'row' }, h('span', { class: 'grow' }, label), h('span', { class: 'switch' }, inp, h('i')));
}
function fSeg(label, options, value, onchange) {
  return h('div', { class: 'row' }, label && h('span', { class: 'lbl' }, label), h('div', { class: 'seg' }, options.map((o) => h('button', { class: o.v === value ? 'on' : '', onclick: () => onchange(o.v) }, o.l))));
}
const hint = (t) => h('p', { class: 'hint' }, t);
function splitView(o) {
  const side = h('div', { class: 'side-list' });
  const fill = () => side.replaceChildren(...o.items());
  fill();
  const el = h('div', { class: 'split' },
    h('aside', { class: 'side' }, h('div', { class: 'bar' }, h('button', { class: 'link', onclick: o.onDone || (() => go('admin')) }, 'Fertig'), h('h2', null, o.title), o.onAdd ? h('button', { class: 'link add', 'aria-label': 'Neu', onclick: o.onAdd }, icon('plus')) : h('span')), side),
    h('section', { class: 'main' }, h('div', { class: 'bar' }, h('h2', { class: 'center' }, o.detailTitle || ''), o.right || null), h('div', { class: 'main-body' }, o.detail || h('p', { class: 'empty' }, o.emptyText || 'Bitte links einen Eintrag wählen.'))));
  el.refreshSide = fill;
  return el;
}
function thumbEl(p) {
  const t = h('span', { class: 'mini' });
  if (p.img) t.style.backgroundImage = 'url(' + JSON.stringify(p.img) + ')';
  else { t.style.background = p.color || COLORS[0]; t.textContent = p.short || shortOf(p.name); }
  return t;
}
function resizeImage(file, max) {
  return new Promise((res, rej) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const cv = h('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) });
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      res(cv.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Bild konnte nicht gelesen werden')); };
    img.src = url;
  });
}
function pickImage(max) {
  return new Promise((res) => {
    const inp = h('input', { type: 'file', accept: 'image/*' });
    inp.addEventListener('change', async () => {
      if (!inp.files[0]) return res(null);
      try { res(await resizeImage(inp.files[0], max)); } catch (e) { info('Bild', e.message); res(null); }
    });
    inp.click();
  });
}
function removeFromLayout(type, id) {
  for (const g of Object.values(S.layout.groups)) for (const pg of g.pages) pg.forEach((s, i) => { if (s && s.t === type && s.id === id) pg[i] = null; });
  return saveLayout();
}

/* Produkte */
function viewProducts() {
  const sorted = () => S.products.slice().sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const p = product(S.sel.product);
  let view;
  const save = async (full) => { await DB.put('products', p); if (full) render(); else view.refreshSide(); };
  const items = () => {
    const out = []; let letter = '';
    for (const x of sorted()) {
      const L = (x.name[0] || '#').toUpperCase();
      if (L !== letter) { letter = L; out.push(h('div', { class: 'sect' }, L)); }
      out.push(h('button', { class: 'side-item' + (p && x.id === p.id ? ' on' : ''), onclick: () => { S.sel.product = x.id; render(); } }, thumbEl(x), h('span', null, x.name)));
    }
    return out;
  };
  let detail = null;
  if (p) {
    const prev = h('div', { class: 'preview' });
    if (p.img) prev.style.backgroundImage = 'url(' + JSON.stringify(p.img) + ')'; else { prev.style.background = p.color; prev.textContent = p.short; }
    detail = h('div', null,
      h('div', { class: 'card' },
        fText('Bezeichnung', p.name, (v) => { if (v) { p.name = v; if (!p.shortSet) p.short = shortOf(v); save(); } }),
        fText('Bon-Bezeichnung', p.bon, (v) => { p.bon = v; save(); }, { placeholder: p.name })),
      h('div', { class: 'card' },
        fText('Brutto-Preis', p.price == null ? '' : num(p.price), (v, inp) => { p.price = parseAmount(v); inp.value = p.price == null ? '' : num(p.price); save(); }, { inputMode: 'decimal', placeholder: 'leer = Preis beim Verkauf abfragen' }),
        fSeg('USt.', VAT_RATES.map((r) => ({ v: r, l: r + ' %' })), p.vat, (v) => { p.vat = v; save(true); })),
      h('div', { class: 'sect-title' }, 'VERKAUFSSCHALTFLÄCHE'),
      h('div', { class: 'card pad' }, prev,
        h('div', { class: 'btnrow' },
          h('button', { class: 'link', onclick: async () => { const d = await pickImage(400); if (d) { p.img = d; save(true); } } }, 'Bild wählen'),
          p.img && h('button', { class: 'link', onclick: () => { p.img = ''; save(true); } }, 'Bild entfernen')),
        fText('Kürzel', p.short, (v) => { p.short = v.slice(0, 5) || shortOf(p.name); p.shortSet = !!v; save(true); }, { caps: 'characters' }),
        h('div', { class: 'row' }, h('span', { class: 'lbl' }, 'Farbe'), h('div', { class: 'swatches' }, COLORS.map((c) => h('button', { class: 'sw' + (c === p.color ? ' on' : ''), style: { background: c }, 'aria-label': 'Farbe', onclick: () => { p.color = c; save(true); } }))))),
      h('button', { class: 'btn danger block', onclick: async () => {
        if (!await confirmBox('Produkt löschen?', '„' + p.name + '“ wird gelöscht und aus der Verkaufsansicht entfernt. Bereits gespeicherte Belege bleiben unverändert.', 'Produkt löschen', true)) return;
        await DB.del('products', p.id); S.products = S.products.filter((x) => x.id !== p.id); await removeFromLayout('p', p.id); S.sel.product = null; render();
      } }, 'Produkt löschen'));
  }
  view = splitView({
    title: 'Produkte', items, detail, detailTitle: p ? p.name : '',
    onAdd: async () => { const n = { id: uid(), name: 'Neues Produkt', bon: '', price: null, vat: 19, short: 'NE', color: COLORS[0], img: '' }; S.products.push(n); await DB.put('products', n); S.sel.product = n.id; render(); }
  });
  return view;
}

/* Rabatte */
function viewDiscounts() {
  const d = discount(S.sel.discount);
  let view;
  const save = async (full) => { await DB.put('discounts', d); if (full) render(); else view.refreshSide(); };
  const items = () => S.discounts.slice().sort((a, b) => a.name.localeCompare(b.name, 'de')).map((x) =>
    h('button', { class: 'side-item' + (d && x.id === d.id ? ' on' : ''), onclick: () => { S.sel.discount = x.id; render(); } }, h('span', null, x.name)));
  let detail = null;
  if (d) {
    detail = h('div', null,
      h('div', { class: 'card' },
        fText('Bezeichnung', d.name, (v) => { if (v) { d.name = v; save(); } }),
        fText('Bon-Bezeichnung', d.bon, (v) => { d.bon = v; save(); }, { placeholder: d.name })),
      h('div', { class: 'card' }, fToggle('Auf einzelnes Produkt anwenden', d.single, (v) => { d.single = v; save(); })),
      hint(d.single ? 'Der Rabatt gilt für das zuletzt gewählte Produkt.' : 'Der Rabatt gilt für den gesamten Verkauf.'),
      h('div', { class: 'card' },
        fSeg('', [{ v: 'percent', l: 'Prozent' }, { v: 'amount', l: 'Betrag' }, { v: 'ask', l: 'Abfrage' }], d.type, (v) => { d.type = v; d.value = v === 'ask' ? 0 : (v === 'percent' ? 10 : 100); save(true); }),
        d.type === 'percent' && fText('Prozent', String(d.value).replace('.', ','), (v, inp) => { const n = Number(v.replace(',', '.')); d.value = isFinite(n) ? Math.max(0, Math.min(100, n)) : 0; inp.value = String(d.value).replace('.', ','); save(); }, { inputMode: 'decimal' }),
        d.type === 'amount' && fText('Betrag', num(d.value), (v, inp) => { d.value = parseAmount(v) || 0; inp.value = num(d.value); save(); }, { inputMode: 'decimal' })),
      d.type === 'ask' && hint('Der Rabattbetrag wird beim Verkauf abgefragt.'),
      h('button', { class: 'btn danger block', onclick: async () => {
        if (!await confirmBox('Rabatt löschen?', '„' + d.name + '“ wird gelöscht und aus der Verkaufsansicht entfernt.', 'Rabatt löschen', true)) return;
        await DB.del('discounts', d.id); S.discounts = S.discounts.filter((x) => x.id !== d.id); await removeFromLayout('d', d.id); S.sel.discount = null; render();
      } }, 'Rabatt löschen'));
  }
  view = splitView({
    title: 'Rabatte', items, detail, detailTitle: d ? d.name : '',
    onAdd: async () => { const n = { id: uid(), name: 'Neuer Rabatt', bon: '', type: 'percent', value: 10, single: false }; S.discounts.push(n); await DB.put('discounts', n); S.sel.discount = n.id; render(); }
  });
  return view;
}

/* Verkaufsansicht bearbeiten */
function viewLayout() {
  if (!S.layout.groups[S.edGroup]) { S.edGroup = 'root'; S.edPage = 0; }
  const gid = S.edGroup, g = S.layout.groups[gid];
  if (!g.pages[S.edPage]) g.pages[S.edPage] = emptyPage();
  const page = g.pages[S.edPage];
  const isRoot = gid === 'root';
  const tap = async (idx) => {
    if (Date.now() - (S.dragEnd || 0) < 500) return;
    if (!isRoot && idx === SLOTS - 1) return toast('Dieser Platz ist für „Zurück“ reserviert.');
    if (S.moving) {
      const m = S.moving; S.moving = null;
      const src = S.layout.groups[m.gid].pages[m.page];
      const tmp = page[idx];
      if (src[m.idx] && src[m.idx].t === 'g' && !isRoot) { toast('Gruppen können nur auf der Hauptseite liegen.'); return render(); }
      if (tmp && tmp.t === 'g' && m.gid !== 'root') { toast('Gruppen können nur auf der Hauptseite liegen.'); return render(); }
      page[idx] = src[m.idx]; src[m.idx] = tmp;
      await saveLayout(); return render();
    }
    const slot = page[idx];
    if (!slot) {
      const what = await pickList('Platz belegen', [{ label: 'Produkt …', value: 'p' }, { label: 'Rabatt …', value: 'd' }, { label: 'Funktion: Notiz', value: 'note' }, { label: 'Funktion: Gutscheinzahlung', value: 'voucher' }].concat(isRoot ? [{ label: 'Neue Gruppe …', value: 'g' }] : []));
      if (!what) return;
      if (what === 'p') {
        const id = await pickList('Produkt wählen', S.products.slice().sort((a, b) => a.name.localeCompare(b.name, 'de')).map((x) => ({ label: x.name, value: x.id, thumb: thumbEl(x), right: x.price == null ? 'Preisabfrage' : fmt(x.price) })));
        if (!id) return; page[idx] = { t: 'p', id };
      } else if (what === 'd') {
        const id = await pickList('Rabatt wählen', S.discounts.map((x) => ({ label: x.name, value: x.id })));
        if (!id) return; page[idx] = { t: 'd', id };
      } else if (what === 'g') {
        const name = await promptText('Name der Gruppe', '', 'z. B. Getränke');
        if (!name) return;
        const id = 'g' + uid(); S.layout.groups[id] = { name, pages: [emptyPage()] }; page[idx] = { t: 'g', id };
      } else page[idx] = { t: 'f', fn: what };
      await saveLayout(); return render();
    }
    const i = slotInfo(slot) || { label: 'Unbekannt' };
    const acts = [];
    if (slot.t === 'g') acts.push({ label: 'Gruppe öffnen', value: 'open' }, { label: 'Gruppe umbenennen', value: 'rename' });
    acts.push({ label: 'Verschieben', value: 'move' }, { label: slot.t === 'g' ? 'Gruppe löschen' : 'Vom Platz entfernen', value: 'del', danger: true });
    const a = await pickList(i.label, acts);
    if (a === 'open') { S.edGroup = slot.id; S.edPage = 0; return render(); }
    if (a === 'rename') { const n = await promptText('Name der Gruppe', S.layout.groups[slot.id].name); if (n) { S.layout.groups[slot.id].name = n; await saveLayout(); render(); } return; }
    if (a === 'move') { S.moving = { gid, page: S.edPage, idx }; return render(); }
    if (a === 'del') {
      if (slot.t === 'g') { if (!await confirmBox('Gruppe löschen?', 'Die Gruppe „' + i.label + '“ und ihre Belegung werden entfernt. Die Produkte selbst bleiben erhalten.', 'Gruppe löschen', true)) return; delete S.layout.groups[slot.id]; }
      page[idx] = null; await saveLayout(); render();
    }
  };
  const slots = page.slice();
  if (!isRoot) slots[SLOTS - 1] = { t: 'back' };
  const grid = h('div', { class: 'grid edit' }, slots.map((s, idx) => tileEl(s, () => tap(idx), S.moving && S.moving.gid === gid && S.moving.page === S.edPage && S.moving.idx === idx ? 'moving' : '')));
  if (typeof enableLayoutDrag === 'function') enableLayoutDrag(grid, page, isRoot);
  const done = async () => {
    S.moving = null;
    if (!isRoot) { S.edGroup = 'root'; S.edPage = 0; return render(); }
    for (const x of Object.values(S.layout.groups)) { while (x.pages.length > 1 && x.pages[x.pages.length - 1].every((s) => !s)) x.pages.pop(); }
    await saveLayout(); go('admin');
  };
  return h('div', { class: 'sale editing' },
    h('header', { class: 'editbar' }, h('button', { class: 'link', onclick: done }, isRoot ? 'Fertig' : '‹ Hauptseite'),
      h('span', null, S.moving ? 'Zielplatz antippen …' : (isRoot ? 'Antippen: belegen · Festhalten: verschieben' : 'Gruppe „' + g.name + '“')), h('span')),
    grid,
    h('div', { class: 'pagenav' },
      h('button', { disabled: S.edPage === 0, onclick: () => { S.edPage--; render(); } }, '‹ Vorherige Seite'),
      h('span', null, 'Seite ' + (S.edPage + 1) + ' von ' + Math.max(g.pages.length, S.edPage + 1)),
      h('button', { disabled: page.every((s) => !s) && S.edPage >= g.pages.length - 1, onclick: () => { S.edPage++; render(); } }, 'Nächste Seite ›')));
}

/* ---------- Tagesabschluss und Berichte ---------- */
function summarize(recs) {
  recs = recs.slice().sort((a, b) => a.id - b.id);
  const s = { count: recs.length, total: 0, vat: {}, pay: {}, prod: {}, disc: {}, staffMap: {}, first: recs.length ? recs[0].nr : '', last: recs.length ? recs[recs.length - 1].nr : '', stornos: 0, discounts: 0, unsigned: 0, from: recs.length ? recs[0].ts : 0, to: recs.length ? recs[recs.length - 1].ts : 0 };
  for (const r of recs) {
    s.total += r.total;
    { const k = r.staff || 'Ohne Profil'; const o = s.staffMap[k] || (s.staffMap[k] = { name: k, count: 0, amount: 0 }); o.count += r.type === 'storno' ? 0 : 1; o.amount += r.total; }
    if (r.type === 'storno') s.stornos++;
    if (!r.tse || !r.tse.signed) s.unsigned++;
    for (const v of r.vatRows) { const o = s.vat[v.rate] || (s.vat[v.rate] = { rate: v.rate, net: 0, tax: 0, gross: 0 }); o.net += v.net; o.tax += v.tax; o.gross += v.gross; }
    for (const p of r.payments) s.pay[p.method] = (s.pay[p.method] || 0) + p.amount;
    const addD = (name, amt) => { if (!amt) return; const o = s.disc[name] || (s.disc[name] = { name, qty: 0, amount: 0 }); o.qty += amt > 0 ? 1 : -1; o.amount -= amt; };
    if (r.saleDisc) addD(r.saleDisc.name, r.saleDisc.amount);
    for (const l of r.lines) addD(l.discName || 'Rabatt', l.discount);
    for (const l of r.lines) {
      const k = l.name + '|' + l.vat;
      const o = s.prod[k] || (s.prod[k] = { name: l.name, vat: l.vat, qty: 0, amount: 0 });
      o.qty += l.qty; o.amount += l.gross; s.discounts += l.discount + (l.saleShare || 0);
    }
  }
  s.vatRows = Object.values(s.vat).sort((a, b) => a.rate - b.rate);
  s.payRows = Object.keys(s.pay).map((m) => ({ method: m, amount: s.pay[m] }));
  s.staffRows = Object.values(s.staffMap).sort((a, b) => b.amount - a.amount);
  s.discRows = Object.values(s.disc).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  s.prodRows = Object.values(s.prod).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  s.net = s.vatRows.reduce((a, v) => a + v.net, 0); s.tax = s.vatRows.reduce((a, v) => a + v.tax, 0);
  return s;
}
/* Offene Belege nach Kalendertag (Ortszeit des Geräts) gruppieren, ältester Tag zuerst. */
const dayKey = (ts) => { const d = new Date(ts); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
function openDays(recs) {
  const g = {};
  for (const r of recs) { const k = dayKey(r.ts); (g[k] || (g[k] = [])).push(r); }
  return Object.keys(g).sort().map((k) => ({ key: k, recs: g[k], ts: Math.min(...g[k].map((r) => r.ts)), total: g[k].reduce((a, r) => a + r.total, 0) }));
}
/* Schließt genau einen Kalendertag ab. Jeder Tag bekommt seinen eigenen Abschluss mit eigener Nummer. */
async function closeOneDay(key, auto) {
  return DB.closeDay((n, recs) => recs.length ? { id: n, nr: n, ts: Date.now(), dateTs: Math.min(...recs.map((r) => r.ts)), day: key, auto: !!auto, kasse: S.register.kasseId, count: recs.length, total: recs.reduce((a, r) => a + r.total, 0) } : null,
    (all) => tillOpen(all).filter((r) => dayKey(r.ts) === key));
}
const canClose = () => !(typeof Sync !== 'undefined' && Sync.isMember());

/* Automatischer Tagesabschluss: Jeder vergangene Tag mit offenen Verkäufen wird einzeln abgeschlossen.
   Läuft um Mitternacht, falls die Kasse offen ist, und sonst beim nächsten Öffnen für jeden verpassten Tag.
   Nur an der Hauptkasse bzw. an einer Kasse ohne Geräte-Abgleich. */
let autoCloseBusy = false, autoCloseDay = '', appReady = false;
async function autoClose(force) {
  const today = dayKey(Date.now());
  if (!appReady || !S.register || autoCloseBusy || !canClose() || (!force && autoCloseDay === today)) return 0;
  autoCloseBusy = true;
  let done = [];
  try {
    // Hauptkasse: vorher den Geräte-Abgleich laufen lassen, damit Verkäufe anderer Geräte vom Vortag mit in den Abschluss kommen.
    if (typeof Sync !== 'undefined' && Sync.isMain()) { try { await Sync.run(); } catch (e) { /* Abschluss trotzdem */ } }
    const days = openDays(tillOpen(await DB.byIndex('receipts', 'closingId', 0))).filter((d) => d.key < today);
    for (const d of days) { const c = await closeOneDay(d.key, true); if (c) done.push(c); }
    autoCloseDay = today;
  } catch (e) { console.error('Automatischer Tagesabschluss fehlgeschlagen', e); }
  autoCloseBusy = false;
  if (done.length) {
    if (typeof Cloud !== 'undefined') Cloud.closed(done.map((c) => c.day));
    toast(done.length === 1 ? 'Tag ' + dDate(done[0].dateTs) + ' automatisch abgeschlossen (Nr. ' + done[0].nr + ')' : done.length + ' Tage automatisch abgeschlossen (Nr. ' + done[0].nr + '–' + done[done.length - 1].nr + ')');
    if (['admin', 'reports', 'sales', 'dashboard'].includes(S.view) && !$('#modals').children.length) render();
  }
  return done.length;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) autoClose(true); });
setInterval(() => autoClose(false), 30000);

async function doClosing() {
  if (!canClose()) return info('Nur an der Hauptkasse', 'Tagesabschlüsse werden an der Hauptkasse (iPad im Laden) gemacht. Sie erscheinen danach automatisch auf diesem Gerät.');
  const days = openDays(tillOpen(await DB.byIndex('receipts', 'closingId', 0)));
  if (!days.length) return info('Kein offener Tag', 'Seit dem letzten Tagesabschluss gibt es keine Verkäufe.');
  const parkNote = S.parked.length ? '\n\nAchtung: ' + S.parked.length + ' geparkte Vorgänge sind noch offen und nicht im Abschluss enthalten.' : '';
  const ok = days.length === 1
    ? await ask('Soll der Tag ' + dDate(days[0].ts) + ' abgeschlossen werden?', days[0].recs.length + ' Vorgänge · Summe ' + fmt(days[0].total) + parkNote, [{ label: 'Tag abschließen', value: true, cls: 'strong' }, { label: 'Abbrechen', value: false }])
    : await ask(days.length + ' Tage sind noch offen', 'Jeder Tag wird einzeln mit eigener Nummer abgeschlossen:\n\n' + days.map((d) => dDate(d.ts) + ': ' + d.recs.length + ' Vorgänge · ' + fmt(d.total)).join('\n') + parkNote, [{ label: days.length + ' Tage einzeln abschließen', value: true, cls: 'strong' }, { label: 'Abbrechen', value: false }]);
  if (!ok) return;
  const done = [];
  for (const d of days) { const c = await closeOneDay(d.key, false); if (c) done.push(c); }
  if (!done.length) return info('Kein offener Tag', 'Es gab nichts abzuschließen.');
  const closing = done[done.length - 1];
  if (typeof Cloud !== 'undefined') Cloud.closed(done.map((c) => c.day));
  S.repMode = 'tag'; S.repSel = 'c' + closing.id; S.autoShare = !!S.ops.autoPdf;
  await go('reports');
  toast(done.length === 1 ? 'Tagesabschluss ' + closing.nr + ' erstellt' : done.length + ' Tagesabschlüsse erstellt (Nr. ' + done[0].nr + '–' + closing.nr + ')');
}
async function viewReports() {
  const recs = typeof visRecs === 'function' ? visRecs(await DB.all('receipts')) : await DB.all('receipts');
  const cut = typeof teamCutoff === 'function' ? teamCutoff() : 0; // Teamzugang: nur die letzten 7 Tage
  const closings = (await DB.all('closings')).filter((c) => !cut || c.dateTs >= cut).sort((a, b) => b.id - a.id);
  const entries = [];
  if (S.repMode === 'tag') {
    const open = recs.filter((r) => !r.closingId && !r.forDay);
    if (open.length) entries.push({ key: 'open', label: dDate(Math.min(...open.map((r) => r.ts))), right: 'offen', rep: { typ: 'Offen', title: 'Zwischenstand ' + dDate(Math.min(...open.map((r) => r.ts))), file: 'Zwischenstand_' + dDate(Date.now()), recs: open } });
    for (const c of closings) entries.push({ key: 'c' + c.id, label: dDate(c.dateTs), right: String(c.nr), rep: { typ: 'Tagesabschluss', nr: c.nr, closedAt: c.ts, auto: !!c.auto, title: 'Tagesabschluss ' + dDate(c.dateTs), file: 'Tagesabschluss_' + dDate(c.dateTs) + '_Nr' + c.nr, recs: recs.filter((r) => r.closingId === c.id && !r.forDay) } });
  } else {
    const mode = S.repMode;
    const isoWeek = (ts) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7)); const y = d.getFullYear(); const w1 = new Date(y, 0, 4); return y + '-' + pad2(1 + Math.round(((d - w1) / 864e5 - 3 + ((w1.getDay() + 6) % 7)) / 7)); };
    const groups = {};
    for (const r of recs) { const d = new Date(bizTs(r)); const k = mode === 'jahr' ? String(d.getFullYear()) : mode === 'woche' ? isoWeek(bizTs(r)) : d.getFullYear() + '-' + pad2(d.getMonth() + 1); (groups[k] || (groups[k] = [])).push(r); }
    const name = mode === 'jahr' ? 'Jahresübersicht' : mode === 'woche' ? 'Wochenübersicht' : 'Monatsübersicht';
    for (const k of Object.keys(groups).sort().reverse()) {
      const label = mode === 'jahr' ? k : mode === 'woche' ? 'KW ' + k.slice(5) + ' / ' + k.slice(0, 4) : k.slice(5) + '-' + k.slice(0, 4);
      entries.push({ key: 'm' + k, label, right: String(groups[k].length), rep: { typ: name, title: name + ' ' + label, file: name + '_' + label.replace(/[ /]+/g, '-'), recs: groups[k] } });
    }
  }
  let cur = entries.find((e) => e.key === S.repSel);
  if (!cur && entries.length) { cur = entries[0]; S.repSel = cur.key; }
  const rep = cur ? Object.assign(cur.rep, { sum: summarize(cur.rep.recs), mode: S.repMode }) : null;
  const seg = h('div', { class: 'seg small' }, [['tag', 'Tag'], ['woche', 'Woche'], ['monat', 'Monat'], ['jahr', 'Jahr']].map(([v, l]) => h('button', { class: S.repMode === v ? 'on' : '', onclick: () => { S.repMode = v; S.repSel = null; render(); } }, l)));
  const body = rep ? reportEl(rep) : null;
  const sharePdf = async () => fileReady(rep.file + '.pdf', await reportPDF(rep), S.ops.reportMail ? 'Zum Versenden: „Teilen“ › Mail wählen, Empfänger ' + S.ops.reportMail : '', { title: rep.title + ' – ' + S.company.name, text: rep.title + ', Kasse ' + S.register.kasseId + ', Summe ' + fmt(rep.sum.total) });
  const view = h('div', { class: 'split' },
    h('aside', { class: 'side' }, h('div', { class: 'bar' }, h('button', { class: 'link', onclick: () => go('admin') }, 'Fertig'), seg),
      h('div', { class: 'side-list' }, entries.length ? entries.map((e) => h('button', { class: 'side-item between' + (cur === e ? ' on' : ''), onclick: () => { S.repSel = e.key; render(); } }, h('span', null, e.label), h('em', null, e.right)))
        : h('p', { class: 'empty' }, 'Noch keine Daten.'))),
    h('section', { class: 'main' }, h('div', { class: 'bar' }, h('h2', { class: 'center' }, rep ? rep.title : 'Berichte')),
      h('div', { class: 'main-body' }, body || h('p', { class: 'empty' }, 'Noch keine Verkäufe vorhanden.')),
      rep && h('div', { class: 'footbar' },
        h('button', { class: 'btn', onclick: () => printEl(reportPrintEl(rep)) }, 'Drucken'),
        h('button', { class: 'btn', onclick: sharePdf }, 'PDF senden / sichern'),
        h('button', { class: 'btn', onclick: () => fileReady(rep.file + '.csv', reportCSV(rep)) }, 'Exportieren (CSV)'))));
  if (S.autoShare && rep) { S.autoShare = false; view.onMounted = sharePdf; }
  return view;
}
function reportEl(rep, forPrint) {
  const s = rep.sum;
  const kv = (a, b) => h('div', { class: 'row' }, h('span', { class: 'grow' }, a), h('span', { class: 'muted' }, b));
  const tr = (cells, cls) => h('div', { class: 'trow ' + (cls || '') }, cells.map((c, i) => h('span', { class: i ? 'num' : 'grow' }, c)));
  return h('div', { class: 'report' },
    h('div', { class: 'card' }, kv('Typ', rep.typ), rep.nr != null && kv('Tagesabschluss-Nr.', String(rep.nr)), rep.closedAt && kv('Abgeschlossen am', dDate(rep.closedAt) + ' ' + dTime(rep.closedAt) + (rep.auto ? ' (automatisch)' : '')),
      kv('Zeitraum', s.count ? dDate(s.from) + ' ' + dTime(s.from) + ' – ' + dDate(s.to) + ' ' + dTime(s.to) : '–'),
      kv('Vorgänge gesamt', String(s.count)), kv('davon Stornos', String(s.stornos)), kv('Erste Belegnummer', s.first), kv('Letzte Belegnummer', s.last),
      kv('Gewährte Rabatte', fmt(s.discounts)), kv('Belege ohne TSE-Signatur', String(s.unsigned))),
    h('div', { class: 'sect-title' }, 'STEUERBERICHT'),
    h('div', { class: 'card' }, tr(['', 'Netto', 'USt.', 'Brutto'], 'th'), s.vatRows.map((v) => tr([String(v.rate).replace('.', ',') + ' %', fmt(v.net), fmt(v.tax), fmt(v.gross)])), tr(['Summe', fmt(s.net), fmt(s.tax), fmt(s.total)], 'sum')),
    h('div', { class: 'sect-title' }, 'ZAHLUNGSARTEN'),
    h('div', { class: 'card' }, s.payRows.map((p) => tr([p.method, fmt(p.amount)])), tr(['Summe', fmt(s.total)], 'sum')),
    h('div', { class: 'sect-title' }, 'PRODUKTE'),
    h('div', { class: 'card' }, tr(['Bezeichnung', 'USt. %', 'Menge', 'Betrag'], 'th'), s.prodRows.map((p) => tr([p.name, p.vat + ' %', String(p.qty), fmt(p.amount)])), tr(['Summe', '', String(s.prodRows.reduce((a, p) => a + p.qty, 0)), fmt(s.total)], 'sum')),
    s.discRows.length ? [h('div', { class: 'sect-title' }, 'RABATTE'), h('div', { class: 'card' }, tr(['Bezeichnung', 'Menge', 'Betrag'], 'th'), s.discRows.map((x) => tr([x.name, String(x.qty), fmt(x.amount)])), tr(['Summe', String(s.discRows.reduce((a, x) => a + x.qty, 0)), fmt(-s.discounts)], 'sum'))] : null,
    h('div', { class: 'sect-title' }, 'MITARBEITER'),
    h('div', { class: 'card' }, tr(['Name', 'Verkäufe', 'Umsatz'], 'th'), s.staffRows.map((x) => tr([x.name, String(x.count), fmt(x.amount)]))),
    h('div', { class: 'sect-title' }, 'BUCHUNGEN'),
    h('div', { class: 'card' }, rep.recs.slice().sort((a, b) => a.id - b.id).map((r) => forPrint ? tr([dDate(r.ts) + ' ' + dTime(r.ts) + '  ' + (r.type === 'storno' ? 'Storno ' : 'Verkauf ') + r.nr, r.payments.map((p) => p.method).join('+'), fmt(r.total)]) : recRow(r, render))));
}
function reportPrintEl(rep) {
  const c = S.company;
  return h('div', { class: 'print-report' }, h('h1', null, rep.title), h('p', null, c.name + ' · ' + c.street + ' · ' + c.zip + ' ' + c.city + ' · Kasse ' + S.register.kasseId), reportEl(rep, true));
}
/* ---------- Bericht als gestaltetes PDF mit Diagrammen ---------- */
const PDF_C = { ink: '#1c1c1e', mute: '#6e6e73', soft: '#f4f4f6', rule: '#e4e4e9', green: '#5f8f00', lime: '#8fd400', dark: '#0b0b0c', pay: { Bar: '#5f8f00', Karte: '#2471a3', Gutschein: '#d35400' } };
let pdfLogoCache = null;
async function loadPdfLogo() {
  const src = S.company.logo === 'img/logo.png' ? 'img/logo-pdf.jpg' : S.company.logo;
  if (!src) return null;
  if (pdfLogoCache && pdfLogoCache.src === src) return pdfLogoCache.data;
  let data = null;
  try {
    const bytes = new Uint8Array(await (await fetch(src)).arrayBuffer());
    if (bytes[0] === 0xFF && bytes[1] === 0xD8) { // nur JPEG lässt sich direkt einbetten
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = src; });
      data = { bytes, w: img.naturalWidth, h: img.naturalHeight };
    }
  } catch (e) { data = null; }
  pdfLogoCache = { src, data };
  return data;
}
/* Umsatz über die Zeit: je nach Berichtstyp nach Stunde, Tag oder Monat */
function reportTimeline(rep) {
  const recs = rep.recs, mode = rep.mode || 'tag', rows = [];
  if (mode === 'tag') {
    let lo = 24, hi = 0;
    recs.forEach((r) => { const x = new Date(r.ts).getHours(); lo = Math.min(lo, x); hi = Math.max(hi, x); });
    if (!recs.length) { lo = 9; hi = 18; }
    lo = Math.max(0, Math.min(lo, hi - 7)); hi = Math.min(23, Math.max(hi, lo + 7));
    for (let x = lo; x <= hi; x++) rows.push({ label: pad2(x), v: 0 });
    recs.forEach((r) => { rows[new Date(r.ts).getHours() - lo].v += r.total; });
    return { title: 'Umsatz nach Uhrzeit', rows };
  }
  const first = new Date(recs.length ? Math.min(...recs.map((r) => r.ts)) : Date.now());
  if (mode === 'jahr') {
    ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'].forEach((l) => rows.push({ label: l, v: 0 }));
    recs.forEach((r) => { rows[new Date(r.ts).getMonth()].v += r.total; });
    return { title: 'Umsatz nach Monat', rows };
  }
  if (mode === 'woche') {
    const mon = new Date(first); mon.setHours(0, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
    ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].forEach((l) => rows.push({ label: l, v: 0 }));
    recs.forEach((r) => { rows[(new Date(r.ts).getDay() + 6) % 7].v += r.total; });
    return { title: 'Umsatz nach Wochentag', rows };
  }
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  for (let x = 1; x <= days; x++) rows.push({ label: String(x), v: 0 });
  recs.forEach((r) => { rows[new Date(r.ts).getDate() - 1].v += r.total; });
  return { title: 'Umsatz nach Tag', rows };
}
async function reportPDF(rep) {
  const s = rep.sum, c = S.company, C = PDF_C, d = PDF.create();
  const L = 40, R = 555, now = Date.now();
  const sec = (x, y, t) => { d.rect(x, y - 8.5, 3, 10.5, C.lime, 1.5); d.text(x + 9, y, t, { size: 10.5, bold: true, color: C.ink }); };
  /* Kopf */
  d.rect(0, 0, 595.28, 104, C.dark); d.rect(0, 104, 595.28, 3, C.lime);
  const logo = await loadPdfLogo();
  if (logo) { const lh = 62, lw = Math.min(170, lh * logo.w / logo.h); d.image(L, 21, lw, lw * logo.h / logo.w, logo.bytes, logo.w, logo.h); }
  else d.text(L, 58, d.fit(c.name, 15, 280, true), { size: 15, bold: true, color: '#ffffff' });
  const kind = rep.nr != null ? 'Tagesabschluss' : rep.typ === 'Offen' ? 'Zwischenstand' : rep.typ;
  const what = rep.title.replace(/^(Tagesabschluss|Zwischenstand|Wochenübersicht|Monatsübersicht|Jahresübersicht)\s*/, '');
  d.text(R, 46, kind, { size: 22, bold: true, color: '#ffffff', align: 'right' });
  d.text(R, 66, what, { size: 12, color: '#d6d6da', align: 'right' });
  if (DB.demo) d.text(R, 24, 'ÜBUNGSMODUS – KEINE ECHTEN UMSÄTZE', { size: 9, bold: true, color: '#ff9f0a', align: 'right' });
  d.text(R, 83, 'Kasse ' + S.register.kasseId + (rep.nr != null ? '  ·  Abschluss Nr. ' + rep.nr : rep.typ === 'Offen' ? '  ·  noch nicht abgeschlossen' : ''), { size: 9, color: '#9a9a9f', align: 'right' });
  d.text(L, 125, [c.name, c.street, (c.zip + ' ' + c.city).trim(), c.taxNo ? 'St.-Nr. ' + c.taxNo : '', c.vatId ? 'USt-IdNr. ' + c.vatId : ''].filter(Boolean).join('  ·  '), { size: 8, color: C.mute });
  /* Kennzahlen */
  const sales = s.count - s.stornos;
  const kpis = [['UMSATZ BRUTTO', fmt(s.total)], ['UMSATZ NETTO', fmt(s.net)], ['VERKÄUFE', String(sales)], ['Ø BON', sales > 0 ? fmt(Math.round(s.total / sales)) : '–'], ['RABATTE', fmt(-s.discounts)]];
  const kw = (R - L - 4 * 8) / 5;
  kpis.forEach(([l, v], i) => { const x = L + i * (kw + 8); d.rect(x, 138, kw, 54, C.soft, 7); d.text(x + 10, 155, l, { size: 6.8, color: C.mute }); d.text(x + 10, 178, d.fit(v, 14.5, kw - 16, true), { size: 14.5, bold: true, color: C.ink }); });
  /* Balken: Umsatz nach Produkt */
  const hbars = (x, y, w, title, items, max) => {
    sec(x, y, title);
    const lab = Math.min(118, w * 0.4), valW = 58, bx = x + lab + 6, bw = w - lab - 6 - valW;
    const top = Math.max(1, ...items.map((it) => it.v));
    items.slice(0, max).forEach((it, i) => {
      const yy = y + 16 + i * 18.5;
      d.text(x, yy + 8.5, d.fit(it.name, 8.5, lab), { size: 8.5, color: C.ink });
      d.rect(bx, yy + 1, bw, 9, C.soft, 3);
      if (it.v > 0) d.rect(bx, yy + 1, Math.max(3, bw * it.v / top), 9, C.green, 3);
      d.text(x + w, yy + 8.5, fmt(it.v), { size: 8.5, color: C.ink, align: 'right' });
    });
    if (!items.length) d.text(x, y + 26, 'Keine Daten', { size: 8.5, color: C.mute });
  };
  let prods = s.prodRows.map((p) => ({ name: p.name, v: p.amount })).sort((a, b) => b.v - a.v);
  if (prods.length > 8) { const rest = prods.slice(7); prods = prods.slice(0, 7).concat([{ name: 'Weitere (' + rest.length + ')', v: rest.reduce((a, p) => a + p.v, 0) }]); }
  hbars(L, 222, 290, 'Umsatz nach Produkt', prods, 8);
  /* Ring: Zahlungsarten */
  sec(355, 222, 'Zahlungsarten');
  const pays = s.payRows.filter((p) => p.amount > 0), ptot = pays.reduce((a, p) => a + p.amount, 0);
  const cx = 398, cy = 296, others = ['#6c3483', '#117a65', '#b7950b'];
  let oi = 0;
  const pcol = (m) => C.pay[m] || others[oi++ % 3];
  if (ptot > 0) {
    let a = -Math.PI / 2;
    const gap = pays.length > 1 ? 0.035 : 0;
    pays.forEach((p) => { p.color = pcol(p.method); const span = p.amount / ptot * Math.PI * 2; d.ring(cx, cy, 43, 27, a + gap / 2, a + span - gap / 2, p.color); a += span; });
  } else d.ring(cx, cy, 43, 27, -Math.PI / 2, Math.PI * 1.5, C.soft);
  d.text(cx, cy + 2, d.fit(fmt(ptot), 8.5, 50, true), { size: 8.5, bold: true, color: C.ink, align: 'center' });
  d.text(cx, cy + 11, 'gesamt', { size: 6.5, color: C.mute, align: 'center' });
  pays.forEach((p, i) => { const yy = 268 + i * 26; d.rect(456, yy - 7, 8, 8, p.color, 2); d.text(469, yy, p.method, { size: 9, bold: true, color: C.ink }); d.text(469, yy + 11, fmt(p.amount) + '  ·  ' + Math.round(p.amount / ptot * 100) + ' %', { size: 8, color: C.mute }); });
  if (!pays.length) d.text(456, 296, 'Keine Zahlungen', { size: 8.5, color: C.mute });
  /* Säulen: Umsatz über die Zeit */
  const tl = reportTimeline(rep);
  sec(L, 404, tl.title);
  { const x = L, w = 290, base = 540, ph = 100, top = Math.max(1, ...tl.rows.map((r) => r.v)), slot = w / tl.rows.length, bw = Math.min(20, slot * 0.64);
    const best = tl.rows.reduce((a, r, i) => (r.v > tl.rows[a].v ? i : a), 0), step = tl.rows.length > 16 ? 5 : 1;
    d.line(x, base - ph, x + w, base - ph, { color: C.rule, width: 0.5 }); d.line(x, base - ph / 2, x + w, base - ph / 2, { color: C.rule, width: 0.5 });
    if (tl.rows.length > 16) d.text(x + w, base - ph - 3, fmt(top), { size: 6.5, color: C.mute, align: 'right' });
    tl.rows.forEach((r, i) => {
      const mx = x + slot * (i + 0.5), hgt = r.v > 0 ? Math.max(2, ph * r.v / top) : 0;
      if (hgt) d.rect(mx - bw / 2, base - hgt, bw, hgt, C.green, Math.min(3, bw / 2));
      if (i === best && r.v > 0 && tl.rows.length <= 16) d.text(mx, base - hgt - 3.5, fmt(r.v), { size: 6.8, bold: true, color: C.ink, align: 'center' });
      if (step === 1 || i === 0 || (i + 1) % step === 0) d.text(mx, base + 10, r.label, { size: 7, color: C.mute, align: 'center' });
    });
    d.line(x, base, x + w, base, { color: '#b9b9bf', width: 0.7 });
  }
  /* Balken: Mitarbeiter */
  hbars(355, 404, 200, 'Umsatz nach Mitarbeiter', s.staffRows.map((x) => ({ name: x.name + ' (' + x.count + ')', v: x.amount })), 6);
  /* Steuerbericht und Eckdaten */
  sec(L, 592, 'Steuerbericht');
  { let y = 602; const xs = [L + 6, 190, 260, 324];
    d.rect(L, y, 290, 17, C.soft, 4); ['USt.-Satz', 'Netto', 'USt.', 'Brutto'].forEach((t, i) => d.text(xs[i], y + 11.5, t, { size: 7.5, color: C.mute, align: i ? 'right' : 'left' })); y += 17;
    s.vatRows.forEach((v) => { [String(v.rate).replace('.', ',') + ' %', fmt(v.net), fmt(v.tax), fmt(v.gross)].forEach((t, i) => d.text(xs[i], y + 11.5, t, { size: 9, color: C.ink, align: i ? 'right' : 'left' })); y += 16; d.line(L, y, L + 290, y, { color: C.rule, width: 0.5 }); });
    ['Summe', fmt(s.net), fmt(s.tax), fmt(s.total)].forEach((t, i) => d.text(xs[i], y + 12.5, t, { size: 9, bold: true, color: C.ink, align: i ? 'right' : 'left' }));
  }
  sec(355, 592, 'Eckdaten');
  [['Zeitraum von', s.count ? dDate(s.from) + ', ' + dTime(s.from) : '–'], ['Zeitraum bis', s.count ? dDate(s.to) + ', ' + dTime(s.to) : '–'], rep.closedAt ? ['Abgeschlossen', dDate(rep.closedAt) + ', ' + dTime(rep.closedAt)] : null,
    ['Vorgänge gesamt', String(s.count)], ['davon Stornos', String(s.stornos)], ['Erste Belegnummer', s.first || '–'], ['Letzte Belegnummer', s.last || '–'], ['Belege ohne TSE-Signatur', String(s.unsigned)]]
    .filter(Boolean).forEach(([a, b], i) => { const yy = 614 + i * 15; d.text(355, yy, a, { size: 8.5, color: C.mute }); d.text(R, yy, b, { size: 8.5, color: C.ink, align: 'right' }); d.line(355, yy + 4.5, R, yy + 4.5, { color: C.rule, width: 0.5 }); });
  /* Folgeseiten: Tabellen */
  d.addPage(); let y = 56;
  const need = (h) => { if (y + h > 788) { d.addPage(); y = 56; } };
  const table = (title, heads, xs, rows, sum) => {
    need(64); sec(L, y, title); y += 10;
    const headRow = () => { d.rect(L, y, R - L, 18, C.soft, 4); heads.forEach((t, i) => d.text(xs[i], y + 12, t, { size: 7.5, color: C.mute, align: i ? 'right' : 'left' })); y += 18; };
    headRow();
    rows.forEach((r) => { if (y + 16 > 788) { d.addPage(); y = 56; headRow(); } r.forEach((t, i) => d.text(xs[i], y + 11, i ? t : d.fit(t, 9, xs[1] - xs[0] - 70), { size: 9, color: C.ink, align: i ? 'right' : 'left' })); y += 16; d.line(L, y, R, y, { color: C.rule, width: 0.5 }); });
    if (sum) { need(18); sum.forEach((t, i) => d.text(xs[i], y + 12.5, t, { size: 9, bold: true, color: C.ink, align: i ? 'right' : 'left' })); y += 18; }
    y += 22;
  };
  table('Produkte', ['Bezeichnung', 'USt.', 'Menge', 'Betrag'], [L + 6, 400, 470, R - 6], s.prodRows.map((p) => [p.name, p.vat + ' %', String(p.qty), fmt(p.amount)]), ['Summe', '', String(s.prodRows.reduce((a, p) => a + p.qty, 0)), fmt(s.total)]);
  if (s.discRows.length) table('Rabatte', ['Bezeichnung', 'Menge', 'Betrag'], [L + 6, 470, R - 6], s.discRows.map((x) => [x.name, String(x.qty), fmt(x.amount)]), ['Summe', String(s.discRows.reduce((a, x) => a + x.qty, 0)), fmt(-s.discounts)]);
  table('Zahlungsarten', ['Art', 'Betrag'], [L + 6, R - 6], s.payRows.map((p) => [p.method, fmt(p.amount)]), ['Summe', fmt(s.total)]);
  table('Mitarbeiter', ['Name', 'Verkäufe', 'Umsatz'], [L + 6, 470, R - 6], s.staffRows.map((x) => [x.name, String(x.count), fmt(x.amount)]), null);
  table('Buchungen', ['Beleg', 'Zeitpunkt', 'Mitarbeiter', 'Zahlart', 'Betrag'], [L + 6, 300, 390, 480, R - 6], rep.recs.slice().sort((a, b) => a.id - b.id).map((r) => [(r.type === 'storno' ? 'Storno ' : 'Verkauf ') + r.nr, dDate(r.ts) + ' ' + dTime(r.ts), d.fit(r.staff || '–', 9, 80), r.payments.map((p) => p.method).join('+'), fmt(r.total)]), null);
  const n = d.pageCount();
  for (let i = 0; i < n; i++) {
    d.page(i);
    d.line(L, 806, R, 806, { color: C.rule, width: 0.5 });
    d.text(L, 819, 'gedruckt am ' + dDate(now) + ', ' + dTime(now) + '  ·  Friseurmobil Kasse ' + APP_VERSION + (s.unsigned ? '  ·  keine TSE angebunden' : ''), { size: 7.5, color: C.mute });
    d.text(R, 819, 'Seite ' + (i + 1) + ' von ' + n, { size: 7.5, color: C.mute, align: 'right' });
  }
  return d.blob();
}
function csvBlob(rows) {
  const q = (v) => { v = v == null ? '' : String(v); return /[";\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  return new Blob(['﻿' + rows.map((r) => r.map(q).join(';')).join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
}
function reportCSV(rep) {
  const s = rep.sum, rows = [];
  rows.push(['Bereich', 'Bezeichnung', 'Wert 1', 'Wert 2', 'Wert 3', 'Wert 4']);
  rows.push(['Kopf', 'Bericht', rep.title], ['Kopf', 'Typ', rep.typ], ['Kopf', 'Tagesabschluss-Nr.', rep.nr == null ? '' : rep.nr], ['Kopf', 'Firma', S.company.name], ['Kopf', 'Kasse', S.register.kasseId],
    ['Kopf', 'Von', s.count ? dDate(s.from) + ' ' + dTime(s.from) : ''], ['Kopf', 'Bis', s.count ? dDate(s.to) + ' ' + dTime(s.to) : ''],
    ['Kopf', 'Vorgänge gesamt', s.count], ['Kopf', 'Stornos', s.stornos], ['Kopf', 'Erste Belegnummer', s.first], ['Kopf', 'Letzte Belegnummer', s.last], ['Kopf', 'Rabatte', num(s.discounts)], ['Kopf', 'Belege ohne TSE-Signatur', s.unsigned]);
  rows.push(['Steuer', 'USt.-Satz %', 'Netto', 'USt.', 'Brutto']);
  s.vatRows.forEach((v) => rows.push(['Steuer', String(v.rate).replace('.', ','), num(v.net), num(v.tax), num(v.gross)]));
  rows.push(['Steuer', 'Summe', num(s.net), num(s.tax), num(s.total)]);
  rows.push(['Zahlungsart', 'Art', 'Betrag']);
  s.payRows.forEach((p) => rows.push(['Zahlungsart', p.method, num(p.amount)]));
  rows.push(['Produkt', 'Bezeichnung', 'USt. %', 'Menge', 'Betrag']);
  s.prodRows.forEach((p) => rows.push(['Produkt', p.name, p.vat, p.qty, num(p.amount)]));
  rows.push(['Mitarbeiter', 'Name', 'Verkäufe', 'Umsatz']);
  s.staffRows.forEach((x) => rows.push(['Mitarbeiter', x.name, x.count, num(x.amount)]));
  rows.push(['Rabatt', 'Bezeichnung', 'Menge', 'Betrag']);
  s.discRows.forEach((x) => rows.push(['Rabatt', x.name, x.qty, num(x.amount)]));
  rows.push(['Buchung', 'Belegnummer', 'Datum', 'Uhrzeit', 'Zahlart', 'Betrag']);
  rep.recs.slice().sort((a, b) => a.id - b.id).forEach((r) => rows.push(['Buchung', (r.type === 'storno' ? 'Storno ' : '') + r.nr, dDate(r.ts), dTime(r.ts), r.payments.map((p) => p.method).join('+'), num(r.total)]));
  return csvBlob(rows);
}

/* ---------- Sicherung ---------- */
async function viewBackup() {
  const recs = await DB.all('receipts'), closings = await DB.all('closings');
  let persisted = null, est = null;
  try { if (navigator.storage && navigator.storage.persisted) persisted = await navigator.storage.persisted(); if (navigator.storage && navigator.storage.estimate) est = await navigator.storage.estimate(); } catch (e) { /* nicht verfügbar */ }
  const doExport = async () => {
    const data = await DB.exportAll();
    data.settings = data.settings.filter((x) => x.key !== 'idleMedia'); // eigenes Bildschirmschoner-Motiv ist eine Binärdatei und bleibt außen vor
    const blob = new Blob([JSON.stringify({ app: 'friseurmobil-kasse', format: 1, version: APP_VERSION, exported: new Date().toISOString(), demo: DB.demo || undefined, data })], { type: 'application/json' });
    S.lastBackup = Date.now(); await DB.setSetting('lastBackup', S.lastBackup);
    fileReady('Friseurmobil-Kasse-' + (DB.demo ? 'UEBUNG' : 'Sicherung') + '_' + dISO(Date.now()) + '_' + dTime(Date.now()).replace(':', '') + '.json', blob, 'Bitte außerhalb des iPads aufbewahren (iCloud Drive, USB-Stick, E-Mail an dich selbst).');
    render();
  };
  const doImport = () => {
    const inp = h('input', { type: 'file', accept: '.json,application/json' });
    inp.addEventListener('change', async () => {
      const f = inp.files[0]; if (!f) return;
      let j;
      try { j = JSON.parse(await f.text()); } catch (e) { return info('Import nicht möglich', 'Die Datei ist keine gültige Sicherung.'); }
      if (!j || j.app !== 'friseurmobil-kasse' || !j.data || !Array.isArray(j.data.receipts) || !Array.isArray(j.data.settings)) return info('Import nicht möglich', 'Die Datei ist keine Sicherung der Friseurmobil Kasse.');
      if (j.demo && !DB.demo) return info('Import nicht möglich', 'Diese Datei stammt aus dem Übungsmodus und enthält keine echten Verkäufe. Sie kann nicht in die echte Kasse eingespielt werden.');
      const ok = await confirmBox('Sicherung einspielen?', 'Sicherung vom ' + String(j.exported).slice(0, 16).replace('T', ' ') + ' mit ' + j.data.receipts.length + ' Belegen.\n\nACHTUNG: Alle Daten auf diesem Gerät (' + recs.length + ' Belege) werden vollständig ersetzt.', 'Alles ersetzen', true);
      if (!ok) return;
      await DB.replaceAll(j.data); await loadState(); S.cart = newCart();
      await go('backup'); toast('Sicherung wurde eingespielt');
    });
    inp.click();
  };
  const kv = (a, b) => h('div', { class: 'row' }, h('span', { class: 'grow' }, a), h('span', { class: 'muted' }, b));
  return h('div', { class: 'page' },
    h('div', { class: 'bar' }, h('button', { class: 'link', onclick: () => go('admin') }, 'Fertig'), h('h2', null, 'Sicherung'), h('span')),
    h('div', { class: 'page-body narrow' },
      h('div', { class: 'card' }, kv('Belege', String(recs.length)), kv('Tagesabschlüsse', String(closings.length)), kv('Produkte', String(S.products.length)),
        kv('Letzte Sicherung', S.lastBackup ? dDate(S.lastBackup) + ' ' + dTime(S.lastBackup) : 'noch nie'),
        kv('Speicher dauerhaft zugesichert', persisted == null ? 'unbekannt' : (persisted ? 'ja' : 'nein')), est && est.usage != null && kv('Belegter Speicher', (est.usage / 1048576).toFixed(1).replace('.', ',') + ' MB')),
      h('button', { class: 'btn big block', onclick: doExport }, 'Sicherung erstellen (Export als Datei)'),
      hint('Die Sicherung enthält alle Produkte, Rabatte, die Verkaufsansicht, Einstellungen, Belege und Tagesabschlüsse in einer Datei.'),
      h('button', { class: 'btn outline block', onclick: doImport }, 'Sicherung einspielen (Import)'),
      hint('Alle Daten liegen nur auf diesem iPad im Browser-Speicher. Wird die App vom Home-Bildschirm gelöscht oder werden die Website-Daten in den Safari-Einstellungen entfernt, sind sie ohne Sicherung verloren. Bitte nach jedem Tagesabschluss eine Sicherung erstellen.')));
}

/* ---------- Finanzprüfung ---------- */
async function viewAudit() {
  const all = (await DB.all('receipts')).sort((a, b) => a.id - b.id);
  const from = h('input', { type: 'date', value: all.length ? dISO(all[0].ts) : dISO(Date.now()) });
  const to = h('input', { type: 'date', value: dISO(Date.now()) });
  const pick = () => { const a = new Date(from.value + 'T00:00:00').getTime(), b = new Date(to.value + 'T23:59:59.999').getTime(); return all.filter((r) => r.ts >= a && r.ts <= b); };
  const name = (x) => 'Kasse' + S.register.kasseId + '_' + x + '_' + from.value + '_bis_' + to.value;
  const belege = () => {
    const rows = [['Belegnummer', 'Datum', 'Uhrzeit', 'Typ', 'Bezug', 'Kasse', 'Tagesabschluss-Nr.', 'Brutto', 'Netto', 'USt.', 'Zahlarten', 'Gegeben', 'Rückgeld', 'Storniert durch', 'TSE signiert', 'TSE-Seriennr.', 'TSE-Transaktion', 'TSE-Signaturzähler', 'TSE-Start', 'TSE-Ende', 'TSE-Prüfwert', 'Notizen']];
    for (const r of pick()) {
      const t = r.tse || {};
      rows.push([r.nr, dDate(r.ts), dTime(r.ts) + ':' + pad2(new Date(r.ts).getSeconds()), r.type === 'storno' ? 'Storno' : 'Verkauf', r.ref || '', r.kasse, r.forDay ? 'Nachtrag' : (r.closingId || 'offen'), num(r.total), num(r.vatRows.reduce((a, v) => a + v.net, 0)), num(r.vatRows.reduce((a, v) => a + v.tax, 0)),
        r.payments.map((p) => p.method + ' ' + num(p.amount)).join(' | '), r.given == null ? '' : num(r.given), r.change == null ? '' : num(r.change), r.stornoBy || '', t.signed ? 'ja' : 'nein', t.serial || '', t.txNumber || '', t.signatureCounter || '', t.start ? new Date(t.start).toISOString() : '', t.end ? new Date(t.end).toISOString() : '', t.signature || '', (r.notes || []).join(' / ')]);
    }
    fileReady(name('Belege') + '.csv', csvBlob(rows));
  };
  const positionen = () => {
    const rows = [['Belegnummer', 'Datum', 'Pos.', 'Bezeichnung', 'Menge', 'Einzelpreis', 'USt. %', 'Produktrabatt', 'Anteil Verkaufsrabatt', 'Brutto']];
    for (const r of pick()) r.lines.forEach((l, i) => rows.push([r.nr, dDate(r.ts), i + 1, l.name, l.qty, num(l.price), l.vat, num(l.discount), num(l.saleShare || 0), num(l.gross)]));
    fileReady(name('Positionen') + '.csv', csvBlob(rows));
  };
  return h('div', { class: 'page' },
    h('div', { class: 'bar' }, h('button', { class: 'link', onclick: () => go('admin') }, 'Fertig'), h('h2', null, 'Finanzprüfung'), h('span')),
    h('div', { class: 'page-body narrow' },
      h('div', { class: 'card' }, h('label', { class: 'row' }, h('span', { class: 'lbl' }, 'Von'), from), h('label', { class: 'row' }, h('span', { class: 'lbl' }, 'Bis'), to)),
      h('button', { class: 'btn block', onclick: belege }, 'Alle Belege exportieren (CSV)'),
      h('button', { class: 'btn block', onclick: positionen }, 'Alle Belegpositionen exportieren (CSV)'),
      hint('Der Export enthält jeden Einzelbeleg mit Positionen, Steuer, Zahlart, Storno-Bezug und – sobald eine TSE angebunden ist – den Signaturdaten. Er ist ein einfacher Datenexport und ersetzt nicht den gesetzlich vorgegebenen Export nach DSFinV-K; dieser wird erst mit angebundener TSE möglich.')));
}

/* ---------- Einstellungen ---------- */
async function viewSettings() {
  const warns = typeof healthWarnings === 'function' ? await healthWarnings(await DB.all('receipts')) : [];
  const ownerOnly = ['codes', 'cloud', 'sync', 'kasse']; // im Teamzugang (Team-Code) ausgeblendet
  const tabs = [['hinweise', 'Hinweise' + (S.unseenWarns ? ' (' + S.unseenWarns + ' neu)' : '')], ['beleg', 'Beleg'], ['staff', 'Mitarbeiter'], ['codes', 'Zugangscodes'], ['design', 'Startseite'], ['idle', 'Bildschirmschoner'], ['cloud', 'Cloud-Sicherung'], ['sync', 'Geräte-Abgleich'], ['kasse', 'Registrierkasse'], ['bedienung', 'Bedienung'], ['demo', 'Übungsmodus'], ['ueber', 'Über']]
    .filter((t) => S.adminFull !== false || !ownerOnly.includes(t[0]));
  if (!tabs.some((t) => t[0] === S.setTab)) S.setTab = 'hinweise';
  const saveCo = () => DB.setSetting('company', S.company);
  const saveOps = () => DB.setSetting('ops', S.ops);
  let detail, right = null;
  if (S.setTab === 'hinweise') {
    const fresh = typeof unseenWarns === 'function' ? unseenWarns(warns) : warns;
    if (typeof markWarnsSeen === 'function') markWarnsSeen(warns); // einmal angesehen = gelesen, der Punkt am Schloss verschwindet
    const alarm = warns.some((x) => x.startsWith('VORSICHT'));
    detail = h('div', null, warns.length
      ? h('div', { class: 'card' }, warns.map((x) => h('div', { class: 'row warnrow' + (x.startsWith('VORSICHT') ? ' alarm' : '') }, icon('warn'), h('span', { class: 'grow' }, x), fresh.includes(x) ? h('span', { class: 'newtag' }, 'neu') : null)))
      : h('div', { class: 'card pad center' }, h('p', null, 'Alles in Ordnung. Keine Hinweise.')),
      hint((alarm ? 'Rot markierte Hinweise bitte bald prüfen. ' : '') + 'Neue Hinweise zeigt ein kleiner roter Punkt mit Zahl am Schloss auf der Startseite. Sobald du sie hier angesehen hast, verschwindet der Punkt. Ein Hinweis, der erledigt war und wiederkommt, zählt wieder als neu.'));
  } else if (S.setTab === 'codes') detail = await codesSettingsEl();
  else if (S.setTab === 'demo') detail = demoSettingsEl();
  else if (S.setTab === 'design') detail = themeSettingsEl();
  else if (S.setTab === 'beleg') {
    const c = S.company;
    const F = (label, key, o) => fText(label, c[key], (v) => { c[key] = v; saveCo(); }, o);
    right = h('button', { class: 'link', onclick: () => showReceipt({ nr: 'TEST', ts: Date.now(), type: 'test', kasse: S.register.kasseId, lines: [{ name: 'Herren Haarschnitt', qty: 1, price: 1700, vat: 19, base: 1700, discount: 0, gross: 1700 }], total: 1700, vatRows: [{ rate: 19, net: 1429, tax: 271, gross: 1700 }], payments: [{ method: 'Bar', amount: 1700 }], given: 2000, change: 300, notes: ['Testdruck – kein Beleg'], tse: null }) }, 'Testdruck');
    detail = h('div', null,
      h('div', { class: 'card pad center' }, c.logo ? h('img', { class: 'logo-prev', src: c.logo, alt: 'Logo' }) : h('p', { class: 'empty' }, 'Kein Logo hinterlegt'),
        h('div', { class: 'btnrow' }, h('button', { class: 'link', onclick: async () => { const d = await pickImage(700); if (d) { c.logo = d; await saveCo(); render(); } } }, 'Logo wählen'), c.logo && h('button', { class: 'link', onclick: async () => { c.logo = ''; await saveCo(); render(); } }, 'Logo entfernen'))),
      h('div', { class: 'card' }, F('Firmenname', 'name'), F('Straße', 'street'), F('PLZ', 'zip', { inputMode: 'numeric' }), F('Ort', 'city'), F('Land', 'country'), F('Steuernummer', 'taxNo'), F('USt-IdNr.', 'vatId', { caps: 'characters' }), F('Kontaktdaten', 'contact', { caps: 'none' }), F('Kopfzeilen', 'header', { multiline: true }), F('Fußzeilen', 'footer', { multiline: true })),
      hint('Diese Angaben erscheinen auf jedem Beleg und auf dem Tagesabschluss. Steuernummer oder USt-IdNr. sind Pflichtangaben auf dem Beleg.'));
  } else if (S.setTab === 'staff') {
    detail = h('div', null,
      S.staff.map((p) => h('div', { class: 'card' },
        h('div', { class: 'row' }, avatarEl(p, 'sm'), h('div', { class: 'btnrow grow' },
          h('button', { class: 'link', onclick: async () => { const d = await pickImage(400); if (d) { p.img = d; await saveStaff(); render(); } } }, 'Foto wählen'),
          p.img && h('button', { class: 'link', onclick: async () => { p.img = ''; await saveStaff(); render(); } }, 'Foto entfernen'))),
        fText('Name', p.name, async (v) => { if (v) { p.name = v; await saveStaff(); render(); } }, { caps: 'words' }),
        fSeg('Sterne', [{ v: 0, l: 'Auto' }].concat([1, 2, 3, 4, 5].map((n) => ({ v: n, l: String(n) }))), p.stars || 0, async (v) => { p.stars = v; await saveStaff(); render(); }),
        h('div', { class: 'row' }, h('span', { class: 'lbl' }, 'PIN'), h('span', { class: 'grow muted' }, p.pin ? 'festgelegt' : 'keine PIN'), p.pin && h('button', { class: 'link', onclick: async () => { p.pin = ''; await saveStaff(); toast('PIN entfernt'); render(); } }, 'PIN zurücksetzen')),
        h('div', { class: 'row' }, h('span', { class: 'lbl' }, 'Farbe'), h('div', { class: 'swatches' }, COLORS.map((c) => h('button', { class: 'sw' + (c === p.color ? ' on' : ''), style: { background: c }, 'aria-label': 'Farbe', onclick: async () => { p.color = c; await saveStaff(); render(); } })))),
        h('button', { class: 'row tap danger-text', onclick: async () => {
          if (!await confirmBox('Profil löschen?', '„' + p.name + '“ wird entfernt. Bereits gespeicherte Belege behalten den Namen.', 'Profil löschen', true)) return;
          S.staff = S.staff.filter((x) => x.id !== p.id); await saveStaff(); render();
        } }, 'Profil löschen'))),
      S.adminFull !== false ? h('div', { class: 'card' }, fSeg('Kunden pro Stern (letzte 7 Tage)', [5, 6, 8, 10, 12].map((n) => ({ v: n, l: String(n) })), S.ops.starStep || 8, async (v) => { S.ops.starStep = v; await DB.setSetting('ops', S.ops); render(); })) : null,
      h('button', { class: 'btn block', onclick: async () => { S.staff.push({ id: uid(), name: 'Mitarbeiter ' + (S.staff.length + 1), color: COLORS[S.staff.length % COLORS.length], img: '' }); await saveStaff(); render(); } }, 'Mitarbeiterprofil anlegen'),
      hint('Sterne „Auto“: Jeder Stern muss verdient werden. Gezählt werden die Kunden der letzten 7 Tage, je ' + (S.ops.starStep || 8) + ' Kunden gibt es einen Stern, höchstens 5. Angezeigt werden nur verdiente Sterne. Mit 1 bis 5 legst du sie selbst fest. Sind Profile angelegt, zeigt das Hauptmenü die Profilauswahl. Nach jedem abgeschlossenen Verkauf kehrt die Kasse dorthin zurück. Jeder Beleg merkt sich, wer kassiert hat; die Berichte zeigen den Umsatz je Mitarbeiter. Ohne Profile startet der Verkauf wie bisher über „Verkauf starten“.'));
  } else if (S.setTab === 'cloud') {
    detail = await cloudSettingsEl();
  } else if (S.setTab === 'sync') {
    detail = await syncSettingsEl();
  } else if (S.setTab === 'idle') {
    detail = await idleSettingsEl();
  } else if (S.setTab === 'kasse') {
    const st = await TSE.provider().status();
    const seq = await DB.getSetting('receiptSeq', 0), cseq = await DB.getSetting('closingSeq', 0);
    const saveTse = async () => { await DB.setSetting('tse', S.tse); TSE.configure(S.tse); };
    const fk = S.tse.fiskaly;
    detail = h('div', null,
      h('div', { class: 'card' }, fText('Kassen-ID', S.register.kasseId, (v) => { if (v) { S.register.kasseId = v; DB.setSetting('register', S.register); } })),
      h('div', { class: 'card pad center' }, h('div', { class: 'tse-state ' + (st.ok ? 'ok' : 'bad') }, icon(st.ok ? 'shield' : 'warn')), h('p', null, st.text),
        fSeg('', [{ v: 'none', l: 'Keine TSE' }, { v: 'fiskaly', l: 'fiskaly (vorbereitet)' }], S.tse.provider, async (v) => { S.tse.provider = v; await saveTse(); render(); })),
      S.tse.provider === 'fiskaly' && h('div', { class: 'card' },
        fText('Server-Adresse', fk.baseUrl, (v) => { fk.baseUrl = v; saveTse(); }, { caps: 'none', placeholder: 'https://… (eigener Vermittlungs-Server)' }),
        fText('TSS-ID', fk.tssId, (v) => { fk.tssId = v; saveTse(); }, { caps: 'none' }),
        fText('Client-ID', fk.clientId, (v) => { fk.clientId = v; saveTse(); }, { caps: 'none' })),
      hint('Die TSE-Schnittstelle ist vorbereitet (Datei js/tse.js), aber noch nicht angebunden. Bis dahin werden Belege ohne Signatur gespeichert und entsprechend gekennzeichnet. Für den Echtbetrieb mit Bargeld schreibt die Kassensicherungsverordnung eine zertifizierte TSE vor; die Kasse muss außerdem beim Finanzamt gemeldet werden.'),
      h('div', { class: 'sect-title' }, 'NUMMERNKREISE'),
      h('div', { class: 'card' },
        fText('Nächste Belegnummer', String(seq + 1), async (v, inp) => { const n = parseInt(v, 10); if (n > seq) { await DB.setSetting('receiptSeq', n - 1); toast('Nächste Belegnummer: ' + n); render(); } else { inp.value = String(seq + 1); toast('Die Nummer kann nur erhöht werden.'); } }, { inputMode: 'numeric' }),
        fText('Nächster Tagesabschluss', String(cseq + 1), async (v, inp) => { const n = parseInt(v, 10); if (n > cseq) { await DB.setSetting('closingSeq', n - 1); toast('Nächster Tagesabschluss: ' + n); render(); } else { inp.value = String(cseq + 1); toast('Die Nummer kann nur erhöht werden.'); } }, { inputMode: 'numeric' })),
      hint('Nummern können nur erhöht werden, damit keine Belegnummer doppelt vergeben wird. So lässt sich nahtlos an die bisherige Kasse anschließen (dort zuletzt: Beleg 2026-313, Tagesabschluss 49).'));
  } else if (S.setTab === 'bedienung') {
    const o = S.ops;
    const T = (label, key, text) => [h('div', { class: 'card' }, fToggle(label, o[key], (v) => { o[key] = v; saveOps(); })), text && hint(text)];
    detail = h('div', null,
      h('div', { class: 'card' }, fToggle('Barzahlung', o.cash, (v) => { o.cash = v; saveOps(); }), fToggle('Kartenzahlung', o.card, (v) => { o.card = v; saveOps(); })),
      hint('Bei mehreren aktivierten Zahlungsarten erscheint beim Verkaufsabschluss eine Auswahl. Kartenzahlungen werden nur als Zahlungsart vermerkt; es ist kein Kartenterminal angebunden.'),
      T('Rückgeldberechnung', 'change', 'Nach Abschließen eines Verkaufs wird der erhaltene Betrag eingegeben und das Rückgeld berechnet.'),
      T('Sofortverkauf', 'instant', 'Beim Auswählen eines Produkts wird der Verkauf sofort als Barverkauf abgeschlossen.'),
      T('Fußleiste auf der Startseite ausblenden', 'hideFoot', 'Für den Betrieb mit geführtem Zugriff: Die Startseite zeigt dann nur Logo und Profile. In die Administration kommst du über das Schloss unten in der Mitte oder indem du das Logo zwei Sekunden festhältst, jeweils mit Code. Gekoppelte weitere Geräte (z. B. Laptop) zeigen die Fußleiste immer.'),
      h('div', { class: 'card' }, fToggle('Erfolgs-Animation nach jedem Verkauf', o.celebrate !== false, (v) => { o.celebrate = v; saveOps(); }),
        h('button', { class: 'row tap', onclick: () => celebrate({ total: 2500, staff: (S.staff[0] || {}).name || '', staffId: (S.staff[0] || {}).id || '', type: 'sale', demoShow: true }) }, h('span', { class: 'grow' }, 'Animation jetzt ansehen'), h('span', { class: 'chev' }, '›'))),
      hint('Nach jedem abgeschlossenen Verkauf erscheint auf der Startseite kurz eine kleine Erfolgs-Animation (Korbwurf, Jackpot oder Konfetti) mit einem Spruch. Sie verschwindet von selbst nach gut zwei Sekunden oder beim Antippen.'),
      T('Vollbild (Versuch)', 'fullscreen', 'Blendet beim nächsten Tippen die Leiste des iPads mit Uhrzeit und Akku aus, soweit das iPad das zulässt. Wenn es stört oder nicht funktioniert, hier wieder ausschalten.'),
      h('div', { class: 'sect-title' }, 'TAGESABSCHLUSS'),
      h('div', { class: 'card' }, fToggle('Nach dem Abschluss PDF zum Versenden anbieten', o.autoPdf, (v) => { o.autoPdf = v; saveOps(); }),
        fText('Empfänger', o.reportMail, (v) => { o.reportMail = v; saveOps(); }, { caps: 'none', inputMode: 'email', placeholder: 'E-Mail-Adresse' })),
      hint('Direkt nach dem Tagesabschluss erscheint das PDF zum Teilen. In der Mail-App die hier hinterlegte Adresse als Empfänger wählen. Ein vollautomatischer Versand ohne Antippen ist in einer Offline-App nicht möglich.'));
  } else {
    detail = h('div', null,
      h('div', { class: 'card pad center' }, h('div', { class: 'wordmark small' }, h('span', null, 'Friseurmobil'), h('b', null, 'Kasse')), h('p', { class: 'muted' }, 'Version ' + APP_VERSION)),
      h('div', { class: 'card' }, h('div', { class: 'row' }, h('span', { class: 'grow' }, 'Offline-Betrieb'), h('span', { class: 'muted' }, ('serviceWorker' in navigator) && navigator.serviceWorker.controller ? 'aktiv' : 'noch nicht aktiv')),
        h('div', { class: 'row' }, h('span', { class: 'grow' }, 'Als App installiert'), h('span', { class: 'muted' }, (window.navigator.standalone || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches) ? 'ja' : 'nein'))),
      hint('Eigenständige Kassen-App für Friseurmobil Cut & Drive. Alle Daten bleiben auf diesem Gerät.'));
  }
  return splitView({
    title: 'Einstellungen', detail, right, detailTitle: tabs.find((t) => t[0] === S.setTab)[1],
    items: () => [h('div', { class: 'side-card' }, tabs.map(([k, l]) => h('button', { class: 'side-item' + (S.setTab === k ? ' on' : ''), onclick: () => { S.setTab = k; render(); } }, h('span', null, l))))]
  });
}

/* ---------- Start ---------- */
async function boot() {
  try {
    await DB.open();
    if (!await DB.getSetting('seeded', 0)) await seed();
    await migrate();
    await migrate3();
    await loadState();
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    await render();
    await restoreCart();
    appReady = true;
    setTimeout(() => autoClose(true), 1500);
    setTimeout(() => { if (typeof bfDedupe === 'function') bfDedupe(); }, 4000);
    setTimeout(() => { if (typeof shiftCleanup === 'function') shiftCleanup(); }, 5000);
  } catch (e) {
    console.error(e);
    $('#app').replaceChildren(h('div', { class: 'boot' }, 'Die Kasse konnte nicht gestartet werden: ' + (e.message || e)));
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    try {
      const hadController = !!navigator.serviceWorker.controller;
      // Neue Version: Seite einmal automatisch neu laden, damit nie alte und neue Dateien gemischt laufen.
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !sessionStorage.getItem('fmReloaded')) { sessionStorage.setItem('fmReloaded', '1'); location.reload(); } });
      const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
      reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    } catch (e) { console.warn('Service Worker nicht registriert', e); }
  }
}
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('touchstart', () => {}, { passive: true }); // aktiviert :active-Rückmeldung auf dem iPad
const resetViewport = () => { window.scrollTo(0, 0); document.documentElement.scrollTop = 0; document.body.scrollTop = 0; };
document.addEventListener('focusout', () => setTimeout(() => { const a = document.activeElement; if (!a || !/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) resetViewport(); }, 80));
if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { const a = document.activeElement; if (!a || !/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) resetViewport(); });
window.addEventListener('scroll', () => { const a = document.activeElement; if (!a || !/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) resetViewport(); }, { passive: true });
let resizeTimer = 0;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (S.view === 'sale' && !$('#modals').children.length) render(); }, 150); });
/* boot() wird am Ende von js/team.js aufgerufen, wenn alle Skripte geladen sind. */
