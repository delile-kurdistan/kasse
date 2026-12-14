/* Friseurmobil Kasse – Erweiterungen:
   Profile mit PIN, Anwesenheit, Sterne, Mitarbeiter-Quittung, Parken, Dashboard,
   Verschieben per Festhalten, Etikettendruck, Ruhebildschirm, Hermes-Hilfe, Systemhinweise. */
'use strict';

const WD = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const MN = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const mondayOf = (d) => { const x = startOfDay(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
function kwOf(d) { const x = startOfDay(d); x.setDate(x.getDate() + 3 - ((x.getDay() + 6) % 7)); const w1 = new Date(x.getFullYear(), 0, 4); return 1 + Math.round(((x - w1) / 864e5 - 3 + ((w1.getDay() + 6) % 7)) / 7); }
const hm = (ms) => { const m = Math.round(ms / 60000); return Math.floor(m / 60) + ':' + pad2(m % 60); };
const starsText = (n) => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
const saveParked = () => DB.setSetting('parked', S.parked);
const saveShifts = () => DB.setSetting('shifts', S.shifts);

/* ---------- PIN ---------- */
async function pinHash(id, pin) {
  const t = id + ':' + pin;
  if (window.crypto && crypto.subtle) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
    return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  let x = 5381; for (const c of t) x = ((x << 5) + x + c.charCodeAt(0)) | 0;
  return 'x' + x;
}
function pinPad(title, sub) {
  return new Promise((res) => {
    let close, v = '';
    const dots = h('div', { class: 'pin-dots' });
    const upd = () => dots.replaceChildren(...(v.length ? [...v].map(() => h('i')) : [h('span', null, '4 bis 8 Ziffern')]));
    const key = (k) => { if (k === 'back') v = v.slice(0, -1); else if (k === 'ok') { if (v.length >= 4) { close(); res(v); } return; } else if (v.length < 8) v += k; upd(); };
    upd();
    const el = h('div', { class: 'padbox' },
      h('div', { class: 'dlg-head' }, h('button', { class: 'link', onclick: () => { close(); res(null); } }, 'Abbrechen'), h('span', null, title), h('span', { style: { width: '80px' } })),
      sub && h('div', { class: 'pad-sub' }, sub), dots,
      h('div', { class: 'numpad' }, ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'ok'].map((k) => h('button', { class: 'key' + (k === 'ok' ? ' ok' : ''), onclick: () => key(k) }, k === 'back' ? icon('del') : k === 'ok' ? icon('check') : k))));
    close = modal(el, { size: 'pad', onDismiss: () => res(null) });
  });
}
async function setPinFlow(id, label) {
  const a = await pinPad('Neue PIN', label); if (a == null) return null;
  const b = await pinPad('PIN wiederholen', label); if (b == null) return null;
  if (a !== b) { toast('Die PINs stimmen nicht überein.'); return null; }
  return pinHash(id, a);
}

/* ---------- Anwesenheit ---------- */
async function touchShift(p, login) {
  const day = dISO(Date.now()), now = Date.now();
  let sh = S.shifts.find((x) => x.staffId === p.id && x.day === day);
  if (!sh) { sh = { staffId: p.id, name: p.name, day, in: now, out: null, last: now }; S.shifts.push(sh); }
  else { sh.last = now; sh.name = p.name; if (login) sh.out = null; }
  await saveShifts();
  return sh;
}
const shiftMs = (sh) => Math.max(0, (sh.out || sh.last) - sh.in);
async function afterSale() { const p = currentStaff(); if (p) await touchShift(p, false); }

/* ---------- Sterne und Rangfolge (Umsatz der letzten 30 Tage, von Hand überschreibbar) ---------- */
function staffScores(recs) {
  const from = Date.now() - 30 * 864e5, m = {};
  for (const r of recs) { if (bizTs(r) < from || !r.staffId) continue; const o = m[r.staffId] || (m[r.staffId] = { rev: 0, count: 0 }); o.rev += r.total; if (r.type === 'sale') o.count++; }
  const top = Math.max(0, ...Object.values(m).map((o) => o.rev));
  const list = S.staff.map((p) => { const o = m[p.id] || { rev: 0, count: 0 }; const auto = top > 0 && o.rev > 0 ? Math.max(1, Math.round(5 * o.rev / top)) : 0; return { id: p.id, rev: o.rev, count: o.count, auto, stars: p.stars || auto }; }).sort((a, b) => b.rev - a.rev);
  const out = {}; list.forEach((x, i) => { x.rank = i + 1; out[x.id] = x; });
  return out;
}

/* ---------- Anmeldung ---------- */
async function loginStaff(p, target) {
  if (p.pin) {
    const pin = await pinPad('PIN für ' + p.name); if (pin == null) return;
    if (await pinHash(p.id, pin) !== p.pin) { toast('Falsche PIN'); return; }
  }
  S.user = p.id;
  await touchShift(p, true);
  if (target === 'profile') return go('profile');
  S.cart = newCart(); S.group = 'root'; S.page = 0;
  go('sale');
}
async function openAdmin() {
  let ap = await DB.getSetting('adminPin', '');
  if (!ap) { // Der Admin-Bereich ist immer geschützt: beim ersten Öffnen wird die PIN festgelegt.
    if (!await ask('Admin-PIN festlegen', 'Der Admin-Bereich ist mit einer PIN geschützt (4 bis 8 Ziffern). Lege sie jetzt fest und merke sie dir gut: Ohne diese PIN kommt niemand mehr in die Administration.', [{ label: 'PIN festlegen', value: true, cls: 'strong' }, { label: 'Abbrechen', value: false }])) return;
    ap = await setPinFlow('admin', 'Administration'); if (!ap) return;
    await DB.setSetting('adminPin', ap); toast('Admin-PIN gespeichert');
  } else if (!S.adminOk) {
    const pin = await pinPad('Admin-PIN'); if (pin == null) return;
    if (await pinHash('admin', pin) !== ap) { toast('Falsche PIN'); return; }
  }
  S.adminOk = true; go('admin');
}

/* ---------- Systemhinweise ---------- */
async function healthWarnings(recs) {
  if (DB.demo) return ['Übungsmodus: Verkäufe auf diesem Bildschirm sind nur zum Üben und zählen nicht.'];
  const w = [];
  const st = await TSE.provider().status();
  if (!st.ok) w.push('TSE nicht angebunden: Belege werden gespeichert, aber nicht signiert. Die Kasse ist so nicht für den Echtbetrieb mit Bargeld zugelassen (KassenSichV).');
  const days = S.lastBackup ? Math.floor((Date.now() - S.lastBackup) / 864e5) : null;
  const cloudOn = typeof Cloud !== 'undefined' && Cloud.state().connected;
  if (cloudOn) { /* Cloud-Sicherung läuft automatisch */ }
  else if (days == null) w.push('Es wurde noch keine Sicherung erstellt (Administration › Sicherung).');
  else if (days >= 3) w.push('Die letzte Sicherung ist ' + days + ' Tage alt. Bitte unter Administration › Sicherung eine neue erstellen.');
  try {
    if (navigator.storage) {
      const per = navigator.storage.persisted ? await navigator.storage.persisted() : null;
      if (per === false) w.push('Das Gerät hat den Speicher nicht dauerhaft zugesichert. Die App bitte nur über das Symbol auf dem Home-Bildschirm benutzen und regelmäßig sichern.');
      const e = navigator.storage.estimate ? await navigator.storage.estimate() : null;
      if (e && e.quota && e.usage / e.quota > 0.8) w.push('VORSICHT: Der Speicher ist zu ' + Math.round(100 * e.usage / e.quota) + ' % belegt. Bitte sofort eine Sicherung erstellen.');
    }
  } catch (e) { /* nicht verfügbar */ }
  const bad = recs.filter((r) => r.lines.reduce((a, l) => a + l.gross, 0) !== r.total).length;
  if (bad) w.push('VORSICHT: ' + bad + ' Beleg(e) mit abweichender Summe gefunden. Bitte eine Sicherung erstellen und die Belege prüfen.');
  const seen = new Set(); let dup = 0; recs.forEach((r) => { if (seen.has(r.nr)) dup++; seen.add(r.nr); });
  if (dup) w.push('VORSICHT: ' + dup + ' doppelte Belegnummer(n) gefunden.');
  const old = S.parked.filter((p) => dISO(p.ts) !== dISO(Date.now())).length;
  if (old) w.push(old + ' geparkte(r) Vorgang/Vorgänge von einem früheren Tag sind noch offen.');
  const req = S.parked.filter((p) => p.delReq).length;
  if (req) w.push(req + ' Löschanfrage(n) für geparkte Vorgänge warten auf Freigabe (Administration › Freigaben).');
  if (typeof Cloud !== 'undefined') Cloud.warnings().forEach((x) => w.push(x));
  if (typeof Sync !== 'undefined') Sync.warnings().forEach((x) => w.push(x));
  if (browserTab()) w.push('VORSICHT: Diese Kasse ist im Safari-Browser geöffnet, nicht über das Symbol auf dem Home-Bildschirm. Safari hat einen eigenen, getrennten Speicher und kann ihn nach einigen Tagen ohne Benutzung löschen. Bitte nur über das Kassen-Symbol auf dem Home-Bildschirm kassieren.');
  if (S.saveError) w.push('VORSICHT: Beim Speichern ist ein Fehler aufgetreten: ' + S.saveError);
  return w;
}
window.addEventListener('unhandledrejection', (e) => { const m = String((e.reason && e.reason.message) || e.reason || ''); if (/quota|storage|IndexedDB|transaction/i.test(m)) { S.saveError = m; info('Vorsicht: Speicherproblem', 'Beim Speichern ist ein Fehler aufgetreten:\n' + m + '\n\nBitte sofort unter Administration › Sicherung eine Sicherung erstellen.'); } });

/* ---------- Hauptmenü mit Profilauswahl ---------- */
viewHome = async function () {
  S.adminOk = false;
  if (browserTab() && !(await DB.getSetting('receiptSeq', 0)) && !sessionStorage.getItem('fmTabOk')) return tabGuardEl();
  const recs = await DB.all('receipts');
  const sc = staffScores(recs), warns = await healthWarnings(recs);
  const alarm = warns.some((x) => x.startsWith('VORSICHT'));
  return h('div', { class: 'home' },
    h('div', { class: 'home-main' },
      holdForAdmin(S.company.logo ? h('img', { class: 'home-logo', src: S.company.logo, alt: '', draggable: false }) : h('div', { class: 'wordmark' }, h('span', null, 'Friseurmobil'), h('b', null, 'Kasse'))),
      S.staff.length ? [
        h('div', { class: 'profiles' }, S.staff.map((p) => h('div', { class: 'profile' },
          h('button', { class: 'pbtn', onclick: () => loginStaff(p) }, avatarEl(p), h('span', { class: 'pname' }, p.name)),
          h('div', { class: 'stars', title: 'Rang ' + sc[p.id].rank }, starsText(sc[p.id].stars)),
          h('button', { class: 'link small', onclick: () => loginStaff(p, 'profile') }, 'Mein Profil'))))]
        : h('button', { class: 'btn big', onclick: () => { S.user = null; S.group = 'root'; S.page = 0; go('sale'); } }, icon('play'), 'Verkauf starten'),
      h('button', { class: 'btn outline', onclick: () => go('sales') }, icon('list'), 'Verkäufe vom ' + dShort(Date.now())),
      warns.length ? h('button', { class: 'warnbtn' + (alarm ? ' alarm' : ''), onclick: () => info('Hinweise', warns.join('\n\n')) }, icon('warn'), warns.length + (warns.length === 1 ? ' Hinweis' : ' Hinweise')) : null),
    footHidden() ? h('button', { class: 'admin-corner', 'aria-label': 'Administration', onclick: openAdmin }, icon('lock')) : tabbar('home'));
};
/* Fußleiste nur an der Hauptkasse ausblenden – weitere Geräte (Laptop) zeigen sie immer.
   Ist sie ausgeblendet, bleibt oben rechts ein dezentes Schloss für die Administration (mit Admin-PIN);
   bei aktivem geführtem Zugriff wird der Rand des Bildschirms ohnehin gesperrt. */
function footHidden() { return !!S.ops.hideFoot && !(typeof Sync !== 'undefined' && Sync.isMember()); }
/* Logo zwei Sekunden festhalten öffnet die Administration (nötig, wenn die Fußleiste ausgeblendet ist) */
function holdForAdmin(el) {
  let t = 0;
  const stop = () => { clearTimeout(t); t = 0; };
  el.addEventListener('pointerdown', () => { stop(); t = setTimeout(() => { t = 0; openAdmin(); }, 2000); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((e) => el.addEventListener(e, stop));
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  return el;
}
tabbar = function (active) {
  return h('nav', { class: 'tabbar' },
    h('button', { class: active === 'home' ? 'on' : '', onclick: () => go('home') }, icon('play'), 'Verkauf'),
    h('button', { class: 'hermes', 'aria-label': 'Hermes-Hilfe', onclick: () => go('help') }, h('img', { src: 'img/hermes.jpg', alt: 'Hermes-Hilfe' })),
    h('button', { class: active === 'admin' ? 'on' : '', onclick: openAdmin }, icon('lock'), 'Administration'),
    tabStatEl(),
    h('span', { class: 'tab-ver' }, h('span', null, 'Version ' + APP_VERSION), h('span', null, 'Kasse ' + S.register.kasseId)));
};

/* ---------- Mein Profil ---------- */
async function viewProfile() {
  const p = currentStaff();
  if (!p) { S.view = 'home'; return viewHome(); }
  const recs = await DB.all('receipts'), sc = staffScores(recs)[p.id];
  const sh = S.shifts.find((x) => x.staffId === p.id && x.day === dISO(Date.now()));
  const mine = S.parked.filter((x) => x.staffId === p.id);
  const kv = (a, b) => h('div', { class: 'row' }, h('span', { class: 'grow' }, a), h('span', { class: 'muted' }, b));
  return h('div', { class: 'page' },
    h('div', { class: 'bar' }, h('button', { class: 'link', onclick: () => { S.user = null; go('home'); } }, 'Fertig'), h('h2', null, 'Mein Profil'), h('button', { class: 'link strong', onclick: () => { S.cart = newCart(); S.group = 'root'; S.page = 0; go('sale'); } }, 'Zum Verkauf')),
    h('div', { class: 'page-body narrow' },
      h('div', { class: 'card pad center' }, avatarEl(p, 'lg'), h('h2', { class: 'pname-big' }, p.name), h('div', { class: 'stars big' }, starsText(sc.stars)),
        h('p', { class: 'muted' }, 'Rang ' + sc.rank + ' von ' + S.staff.length + ' · ' + sc.count + ' Verkäufe · ' + fmt(sc.rev) + ' in den letzten 30 Tagen'),
        h('div', { class: 'btnrow' },
          h('button', { class: 'link', onclick: async () => { const d = await pickImage(400); if (d) { p.img = d; await saveStaff(); render(); } } }, 'Profilbild ändern'),
          h('button', { class: 'link', onclick: async () => { const hsh = await setPinFlow(p.id, p.name); if (hsh) { p.pin = hsh; await saveStaff(); toast('PIN gespeichert'); render(); } } }, p.pin ? 'PIN ändern' : 'PIN festlegen'))),
      h('div', { class: 'card' },
        fText('Name', p.name, async (v) => { if (v) { p.name = v; await saveStaff(); render(); } }, { caps: 'words' })),
      h('div', { class: 'sect-title' }, 'ANWESENHEIT HEUTE'),
      h('div', { class: 'card' }, kv('Gekommen', sh ? dTime(sh.in) : '–'), kv('Gegangen', sh && sh.out ? dTime(sh.out) : 'noch da'), kv('Anwesend', sh ? hm(shiftMs(sh)) + ' Std.' : '–')),
      sh && !sh.out ? h('button', { class: 'btn outline block', onclick: async () => { sh.out = Date.now(); await saveShifts(); S.user = null; await go('home'); toast('Feierabend eingetragen – bis bald, ' + p.name); } }, 'Gehen (Feierabend eintragen)') : null,
      h('div', { class: 'sect-title' }, 'MEINE QUITTUNG'),
      h('div', { class: 'btnpair' },
        h('button', { class: 'btn', onclick: async () => { const x = await staffStatement(p, 'woche', recs); fileReady(x.name, x.blob); } }, 'Wochenquittung'),
        h('button', { class: 'btn', onclick: async () => { const x = await staffStatement(p, 'monat', recs); fileReady(x.name, x.blob); } }, 'Monatsquittung')),
      hint('Die Quittung zeigt Anwesenheit, Stunden, Verkäufe und Umsatz als PDF. Über „Teilen“ lässt sie sich drucken oder versenden.'),
      mine.length ? [h('div', { class: 'sect-title' }, 'MEINE GEPARKTEN VORGÄNGE'), h('div', { class: 'card' }, mine.map((x) => kv((x.name ? x.name + ' · ' : '') + dDate(x.ts) + ' ' + dTime(x.ts) + (x.delReq ? ' · Löschung beantragt' : ''), fmt(x.total))))] : null));
}

/* Wochen-/Monatsquittung eines Mitarbeiters als PDF */
async function staffStatement(p, mode, recs) {
  recs = (recs || await DB.all('receipts')).filter((r) => r.staffId === p.id);
  const now = new Date(), C = PDF_C;
  let a, b, title, period;
  if (mode === 'woche') { a = mondayOf(now); b = addDays(a, 7); title = 'Wochenquittung'; period = 'KW ' + kwOf(now) + ' / ' + a.getFullYear() + '  ·  ' + dDate(+a) + ' bis ' + dDate(+addDays(b, -1)); }
  else { a = new Date(now.getFullYear(), now.getMonth(), 1); b = new Date(now.getFullYear(), now.getMonth() + 1, 1); title = 'Monatsquittung'; period = MN[now.getMonth()] + ' ' + now.getFullYear(); }
  const days = [];
  for (let d = new Date(a); d < b; d = addDays(d, 1)) {
    const key = dISO(+d), sh = S.shifts.find((x) => x.staffId === p.id && x.day === key), rs = recs.filter((r) => dISO(bizTs(r)) === key);
    days.push({ d: new Date(d), sh, ms: sh ? shiftMs(sh) : 0, count: rs.filter((r) => r.type === 'sale').length, rev: rs.reduce((x, r) => x + r.total, 0) });
  }
  const tot = days.reduce((t, x) => ({ days: t.days + (x.sh ? 1 : 0), ms: t.ms + x.ms, count: t.count + x.count, rev: t.rev + x.rev }), { days: 0, ms: 0, count: 0, rev: 0 });
  const sc = staffScores(await DB.all('receipts'))[p.id] || { stars: 0, rank: 0 };
  const d = PDF.create(), L = 40, R = 555;
  d.rect(0, 0, 595.28, 104, C.dark); d.rect(0, 104, 595.28, 3, C.lime);
  const logo = await loadPdfLogo();
  if (logo) { const lw = Math.min(170, 62 * logo.w / logo.h); d.image(L, 21, lw, lw * logo.h / logo.w, logo.bytes, logo.w, logo.h); }
  d.text(R, 46, title, { size: 22, bold: true, color: '#ffffff', align: 'right' });
  d.text(R, 66, p.name, { size: 13, color: '#d6d6da', align: 'right' });
  d.text(R, 83, period, { size: 9, color: '#9a9a9f', align: 'right' });
  d.text(L, 125, [S.company.name, S.company.street, (S.company.zip + ' ' + S.company.city).trim()].filter(Boolean).join('  ·  '), { size: 8, color: C.mute });
  const kp = [['ANWESENHEITSTAGE', String(tot.days)], ['STUNDEN', hm(tot.ms)], ['VERKÄUFE', String(tot.count)], ['UMSATZ', fmt(tot.rev)], ['BEWERTUNG', sc.stars + ' von 5 Sternen']];
  const kw = (R - L - 32) / 5;
  kp.forEach(([l, v], i) => { const x = L + i * (kw + 8); d.rect(x, 138, kw, 54, C.soft, 7); d.text(x + 10, 155, l, { size: 6.8, color: C.mute }); d.text(x + 10, 178, d.fit(v, 13, kw - 16, true), { size: 13, bold: true, color: C.ink }); });
  let y = 214; const xs = [L + 6, 250, 320, 390, 460, R - 6];
  d.rect(L, y, R - L, 18, C.soft, 4); ['Tag', 'Gekommen', 'Gegangen', 'Stunden', 'Verkäufe', 'Umsatz'].forEach((t, i) => d.text(xs[i], y + 12, t, { size: 7.5, color: C.mute, align: i ? 'right' : 'left' })); y += 18;
  const rh = mode === 'woche' ? 20 : 15.5;
  days.forEach((x) => {
    const wd = (x.d.getDay() + 6) % 7, col = x.sh || x.count ? C.ink : '#b0b0b6';
    [WD[wd].slice(0, 2) + ', ' + dDate(+x.d), x.sh ? dTime(x.sh.in) : '–', x.sh ? (x.sh.out ? dTime(x.sh.out) : dTime(x.sh.last) + '*') : '–', x.sh ? hm(x.ms) : '–', x.count ? String(x.count) : '–', x.rev ? fmt(x.rev) : '–']
      .forEach((t, i) => d.text(xs[i], y + rh - 5, t, { size: 8.8, color: col, align: i ? 'right' : 'left' }));
    y += rh; d.line(L, y, R, y, { color: C.rule, width: 0.5 });
  });
  ['Summe', '', '', hm(tot.ms), String(tot.count), fmt(tot.rev)].forEach((t, i) => d.text(xs[i], y + 13, t, { size: 9, bold: true, color: C.ink, align: i ? 'right' : 'left' }));
  y += 28; d.text(L, y, '* kein Feierabend eingetragen: Ende = letzte Aktivität an der Kasse. Zeiten laut Anmeldung an der Kasse.', { size: 7, color: C.mute });
  d.line(L, 775, L + 200, 775, { color: '#8e8e93', width: 0.6 }); d.text(L, 786, 'Mitarbeiter/in', { size: 7.5, color: C.mute });
  d.line(R - 200, 775, R, 775, { color: '#8e8e93', width: 0.6 }); d.text(R - 200, 786, 'Geschäftsführung', { size: 7.5, color: C.mute });
  d.line(L, 806, R, 806, { color: C.rule, width: 0.5 });
  d.text(L, 819, 'erstellt am ' + dDate(Date.now()) + ', ' + dTime(Date.now()) + '  ·  Friseurmobil Kasse ' + APP_VERSION, { size: 7.5, color: C.mute });
  return { name: title + '_' + p.name.replace(/\s+/g, '-') + '_' + dISO(+a) + '.pdf', blob: d.blob() };
}

/* ---------- Parken ---------- */
async function parkCart(name) {
  const c = S.cart;
  if (!c.items.length) return;
  const p = currentStaff();
  S.parked.push({ id: uid(), ts: Date.now(), name: name || '', staffId: S.user || '', staff: p ? p.name : '', cart: c, total: calcCart(c).total, delReq: null });
  await saveParked();
  S.cart = newCart(); S.group = 'root'; S.page = 0;
  if (S.staff.length) { S.user = null; S.view = 'home'; }
  await render();
  toast('Geparkt' + (name ? ': ' + name : '') + ' – noch nicht abgerechnet');
}
function showParked() {
  let close;
  const rows = S.parked.slice().sort((a, b) => b.ts - a.ts).map((p) => {
    const own = !S.staff.length || p.staffId === S.user;
    return h('div', { class: 'row parked' },
      h('div', { class: 'grow' }, h('strong', null, (p.name ? p.name + ' · ' : '') + fmt(p.total) + ' · ' + p.cart.items.map((i) => i.name).join(', ')),
        h('div', { class: 'muted small' }, dDate(p.ts) + ' ' + dTime(p.ts) + (p.staff ? ' · ' + p.staff : '') + (p.delReq ? ' · Löschung beantragt: ' + p.delReq.reason : ''))),
      own ? [h('button', { class: 'link strong', onclick: async () => { close(); S.cart = p.cart; S.parked = S.parked.filter((x) => x !== p); await saveParked(); render(); } }, 'Fortsetzen'),
        !p.delReq && h('button', { class: 'link danger-link', onclick: async () => {
          const r = await promptText('Grund für die Löschung (Pflicht)', '', 'z. B. Kunde gegangen'); if (!r) return;
          p.delReq = { reason: r, ts: Date.now(), by: (currentStaff() || {}).name || '' }; await saveParked(); close(); toast('Löschung beantragt – Freigabe in der Administration');
        } }, 'Löschen beantragen')] : h('span', { class: 'muted small' }, 'anderes Profil'));
  });
  const el = h('div', { class: 'picker' },
    h('div', { class: 'dlg-head' }, h('span', null, 'Geparkte Vorgänge'), h('button', { class: 'dlg-x', onclick: () => close() }, icon('x'))),
    h('div', { class: 'picker-list' }, rows.length ? rows : h('p', { class: 'empty' }, 'Keine geparkten Vorgänge. Geparkt wird im Bezahlfenster über das „P“ neben dem Haken.')),
    h('p', { class: 'hint pad' }, 'Geparkte Vorgänge können nur abgerechnet werden. Eine Löschung muss mit Grund beantragt und in der Administration freigegeben werden.'));
  close = modal(el, { size: 'medium' });
}
async function viewApprovals() {
  const list = S.parked.slice().sort((a, b) => b.ts - a.ts);
  const log = await DB.getSetting('parkLog', []);
  return h('div', { class: 'page' },
    h('div', { class: 'bar' }, h('button', { class: 'link', onclick: () => go('admin') }, 'Fertig'), h('h2', null, 'Freigaben – geparkte Vorgänge'), h('span', { class: 'bar-r' }, list.length + ' offen')),
    h('div', { class: 'page-body narrow' },
      list.length ? h('div', { class: 'card' }, list.map((p) => h('div', { class: 'row parked' },
        h('div', { class: 'grow' }, h('strong', null, (p.name ? p.name + ' · ' : '') + fmt(p.total) + ' · ' + p.cart.items.map((i) => i.name).join(', ')),
          h('div', { class: 'muted small' }, dDate(p.ts) + ' ' + dTime(p.ts) + (p.staff ? ' · ' + p.staff : '')),
          p.delReq && h('div', { class: 'small reqline' }, 'Löschung beantragt' + (p.delReq.by ? ' von ' + p.delReq.by : '') + ': ' + p.delReq.reason)),
        p.delReq ? [h('button', { class: 'link danger-link', onclick: async () => {
          if (!await confirmBox('Löschung freigeben?', 'Der geparkte Vorgang über ' + fmt(p.total) + ' wird endgültig entfernt. Die Freigabe wird protokolliert.', 'Freigeben und löschen', true)) return;
          log.push({ ts: Date.now(), parkedTs: p.ts, staff: p.staff, total: p.total, items: p.cart.items.map((i) => i.name), reason: p.delReq.reason, by: p.delReq.by });
          await DB.setSetting('parkLog', log); S.parked = S.parked.filter((x) => x !== p); await saveParked(); render();
        } }, 'Freigeben'), h('button', { class: 'link', onclick: async () => { p.delReq = null; await saveParked(); render(); } }, 'Ablehnen')] : h('span', { class: 'muted small' }, 'wartet auf Abrechnung'))))
        : h('p', { class: 'empty' }, 'Keine geparkten Vorgänge.'),
      log.length ? [h('div', { class: 'sect-title' }, 'PROTOKOLL FREIGEGEBENER LÖSCHUNGEN'), h('div', { class: 'card' }, log.slice().reverse().slice(0, 50).map((x) => h('div', { class: 'row' }, h('div', { class: 'grow' }, h('span', null, fmt(x.total) + ' · ' + x.items.join(', ')), h('div', { class: 'muted small' }, 'freigegeben ' + dDate(x.ts) + ' ' + dTime(x.ts) + ' · ' + (x.staff || 'ohne Profil') + ' · Grund: ' + x.reason)))))] : null));
}

/* ---------- Administration (mit Dashboard und Freigaben) ---------- */
viewAdmin = async function () {
  const open = await DB.byIndex('receipts', 'closingId', 0);
  const day = open.length ? Math.min(...open.map((r) => r.ts)) : Date.now();
  const req = S.parked.filter((p) => p.delReq).length;
  const T = (ic, cls, label, fn, badge) => h('button', { class: 'atile', onclick: fn }, h('span', { class: 'acirc ' + cls }, icon(ic), badge ? h('i', { class: 'abadge' }, String(badge)) : null), h('span', { class: 'albl ' + cls }, label));
  return h('div', { class: 'admin' },
    h('div', { class: 'agrid five' },
      T('cal', 'c1', 'Dashboard\nKalender', () => { S.dash = S.dash || { mode: 'monat', ref: Date.now() }; go('dashboard'); }),
      T('grid', 'c1', 'Produkte\nbearbeiten', () => go('products')),
      T('pct', 'c2', 'Rabatte\nbearbeiten', () => go('discounts')),
      T('keys', 'c3', 'Verkaufsansicht\nbearbeiten', () => { S.edGroup = 'root'; S.edPage = 0; S.moving = null; go('layout'); }),
      T('cal', 'c4', dDate(day) + '\nTagesabschluss\ndurchführen', doClosing),
      T('book', 'c5', 'Berichte', () => go('reports')),
      T('lock', 'c5', 'Freigaben', () => go('approvals'), req || (S.parked.length ? S.parked.length : 0)),
      T('drive', 'c6', 'Sicherung', () => go('backup')),
      T('shield', 'c7', 'Finanzprüfung', () => go('audit')),
      T('gear', 'c8', 'Einstellungen', () => go('settings'))),
    tabbar('admin'));
};

/* ---------- Umsatz nachtragen ----------
   Für Tage, an denen ohne Kasse (z. B. auf dem Tageszettel) kassiert wurde. Der Beleg wird ganz normal mit der
   echten Uhrzeit gebucht (nichts wird rückdatiert) und kommt in den nächsten Tagesabschluss. Zusätzlich trägt er
   den nachgetragenen Tag (forDay) und einen Vermerk; Dashboard, Kalender, Rangfolge und Quittungen zählen ihn
   für diesen Tag und Mitarbeiter. */
async function viewBackfill() {
  const B = S.bf || (S.bf = { day: dISO(addDays(new Date(), -1)), staffId: (S.staff[0] || {}).id || '' });
  const today = dISO(Date.now());
  const recs = (await DB.all('receipts')).filter((r) => dISO(bizTs(r)) === B.day).sort((a, b) => a.ts - b.ts);
  const sum = recs.reduce((t, r) => t + r.total, 0);
  const who = S.staff.find((p) => p.id === B.staffId);
  const start = (lump) => {
    if (!B.day || B.day >= today) { toast('Bitte einen vergangenen Tag wählen'); return; }
    if (S.staff.length && B.staffId && !who) { toast('Bitte einen Mitarbeiter wählen'); return; }
    let cents = 0;
    if (lump) { cents = Math.round(parseFloat(String(B.lump || '').replace(/[^0-9,.]/g, '').replace(',', '.')) * 100); if (!(cents > 0)) { toast('Bitte die Tagessumme eingeben'); return; } }
    S.backfill = { day: B.day }; S.user = who ? who.id : null; S.cart = newCart(); S.group = 'root'; S.page = 0;
    // Sammelnachtrag: ein Posten über die ganze Tagessumme, 19 % (Dienstleistungen), mit Herkunftsvermerk
    if (lump) { S.cart.items.push({ pid: '', name: 'Tagesumsatz ohne Aufschlüsselung', price: cents, vat: 19, qty: 1, disc: null }); S.cart.notes.push('Tagessumme laut Abendzählung, keine Einzelbelege'); B.lump = ''; }
    go('sale');
  };
  return h('div', { class: 'page' },
    h('div', { class: 'bar' }, h('button', { class: 'link', onclick: () => go('dashboard') }, 'Zurück'), h('h2', null, 'Umsatz nachtragen'), h('button', { class: 'link strong', onclick: () => go('bfimport') }, 'Tageszettel-Liste')),
    h('div', { class: 'page-body' },
      h('div', { class: 'card' },
        fText('Tag', B.day, (v) => { B.day = v; render(); }, { type: 'date' }),
        S.staff.length ? fSeg('Mitarbeiter', S.staff.map((p) => ({ v: p.id, l: p.name })).concat([{ v: '', l: 'Unbekannt' }]), B.staffId, (v) => { B.staffId = v; render(); }) : null),
      h('div', { class: 'bf-actions' },
        h('button', { class: 'btn', onclick: () => start(false) }, icon('play'), 'Einzelne Kunden nachtragen'),
        h('div', { class: 'bf-lump' }, h('input', { type: 'text', inputMode: 'decimal', placeholder: 'Nur Tagessumme, z. B. 100', value: B.lump || '', oninput: (e) => { B.lump = e.target.value; } }),
          h('button', { class: 'btn outline', onclick: () => start(true) }, icon('plus'), 'Tagessumme nachtragen'))),
      h('div', { class: 'sect-title' }, 'SCHON GEBUCHT AM ' + dDate(B.day + 'T12:00:00') + ' (ALLE MITARBEITER) · ' + recs.length + ' BELEGE · ' + fmt(sum)),
      recs.length ? h('div', { class: 'card' }, recs.map((r) => recRow(r, render))) : h('p', { class: 'empty' }, 'Für diesen Tag ist hier noch nichts gebucht.'),
      hint('Einzelne Kunden: wie gewohnt jeden Kunden als eigenen Verkauf eintippen. Tagessumme: wenn nur die Abendzählung bekannt ist; sie wird als ein Posten „Tagesumsatz ohne Aufschlüsselung“ (19 %) mit Vermerk gebucht, Mitarbeiter dann auf „Unbekannt“. Jeder Nachtrag bekommt die heutige Uhrzeit, kommt in den Tagesabschluss von heute und zählt im Dashboard für den gewählten Tag.')));
}

/* ---------- Tageszettel-Liste übernehmen ----------
   Mehrere Tageszettel auf einmal nachtragen. Format (eine Zeile je Tag und Mitarbeiter):
     27 = Herren Haarschnitt + Bart - 2 € Rabatt      (Legende: Betrag = Produkte, Rabatt)
     01.12.2026 | Name | 17 17 12                        (jeder Betrag = ein Kunde = ein Beleg)
     01.12.2026 | Produkte | 2,00                       (Produkte/Getränke ohne Mitarbeiter)
     01.12.2026 | Tagessumme | 100                      (nur Tagessumme bekannt)
   Beträge ohne Legende werden als „Leistung laut Tageszettel“ (19 %) gebucht. Tage, an denen für denselben
   Mitarbeiter schon etwas gebucht ist, werden übersprungen (antippen = trotzdem buchen). */
const bfNorm = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9äöüß€]+/g, '');
const bfCents = (t) => { const m = String(t).trim().replace(/€/g, '').replace(',', '.'); return /^\d+(\.\d{1,2})?$/.test(m) ? Math.round(parseFloat(m) * 100) : NaN; };
function bfRecipe(text) {
  // „Herren Haarschnitt + Bart - 2 € Rabatt“ → Warenkorb; null wenn ein Name nicht gefunden wird
  const cart = newCart(); let missing = [];
  const parts = (' + ' + text).split(/\s([+-])\s/).slice(1);
  for (let i = 0; i < parts.length; i += 2) {
    const sign = parts[i], name = parts[i + 1].trim();
    if (sign === '+') { const p = S.products.find((x) => bfNorm(x.name) === bfNorm(name) || (x.bon && bfNorm(x.bon) === bfNorm(name))); if (!p) { missing.push(name); continue; } cart.items.push({ pid: p.id, name: p.bon || p.name, price: p.price, vat: p.vat, qty: 1, disc: null }); }
    else { const d = S.discounts.find((x) => bfNorm(x.name) === bfNorm(name) || (x.bon && bfNorm(x.bon) === bfNorm(name))); if (!d || d.type === 'ask') { missing.push(name); continue; } const disc = { name: d.bon || d.name, type: d.type, value: d.value }; if (d.single && cart.items.length) cart.items[0].disc = disc; else cart.saleDisc = disc; }
  }
  return { cart, missing };
}
function bfParse(text) {
  const legend = {}, groups = [], errors = [];
  const today = dISO(Date.now());
  String(text || '').split(/\n/).forEach((raw, n) => {
    const line = raw.replace(/#.*$/, '').trim(); if (!line) return;
    let m = line.match(/^(\d+(?:[.,]\d{1,2})?)\s*€?\s*=\s*(.+)$/);
    if (m) { legend[bfCents(m[1])] = m[2].trim(); return; }
    const cols = line.split('|').map((x) => x.trim());
    m = cols[0] && cols[0].match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/);
    if (cols.length !== 3 || !m) { errors.push('Zeile ' + (n + 1) + ' nicht verstanden: ' + line); return; }
    const y = m[3].length === 2 ? '20' + m[3] : m[3], day = y + '-' + pad2(+m[2]) + '-' + pad2(+m[1]);
    if (day >= today) { errors.push('Zeile ' + (n + 1) + ': ' + cols[0] + ' liegt nicht in der Vergangenheit.'); return; }
    const who = bfNorm(cols[1]);
    const kind = who === 'tagessumme' ? 'lump' : (who === 'produkte' || who === 'getränke' || who === 'produktegetränke') ? 'prod' : who === 'unbekannt' ? 'unknown' : 'staff';
    const staff = kind === 'staff' ? S.staff.find((p) => bfNorm(p.name) === who) : null;
    if (kind === 'staff' && !staff) { errors.push('Zeile ' + (n + 1) + ': Mitarbeiter „' + cols[1] + '“ gibt es in der Kasse nicht.'); return; }
    const amounts = cols[2].split(/\s+/).filter(Boolean).map(bfCents);
    if (!amounts.length || amounts.some((a) => !(a > 0))) { errors.push('Zeile ' + (n + 1) + ': Beträge nicht lesbar: ' + cols[2]); return; }
    groups.push({ day, kind, staffId: staff ? staff.id : '', staffName: staff ? staff.name : kind === 'prod' ? 'Produkte/Getränke' : kind === 'lump' ? 'Tagessumme' : 'Unbekannt', amounts });
  });
  // Belege vorbereiten
  for (const g of groups) {
    g.carts = g.amounts.map((a) => {
      let label = '';
      if (g.kind === 'lump') { const c = newCart(); c.items.push({ pid: '', name: 'Tagesumsatz ohne Aufschlüsselung', price: a, vat: 19, qty: 1, disc: null }); c.notes.push('Tagessumme laut Abendzählung, keine Einzelbelege'); return { cart: c, a, label: 'Tagessumme' }; }
      if (g.kind !== 'prod' && legend[a]) {
        const r = bfRecipe(legend[a]);
        if (!r.missing.length && r.cart.items.length && r.cart.items.every((i) => i.price != null) && calcCart(r.cart).total === a) return { cart: r.cart, a, label: legend[a] };
        label = 'Legende passt nicht (' + (r.missing.length ? 'nicht gefunden: ' + r.missing.join(', ') : 'Summe ≠ ' + fmt(a)) + ')';
      }
      const c = newCart(); c.items.push({ pid: '', name: g.kind === 'prod' ? 'Produkte/Getränke laut Tageszettel' : 'Leistung laut Tageszettel', price: a, vat: 19, qty: 1, disc: null });
      return { cart: c, a, label: label || (g.kind === 'prod' ? 'Produkt/Getränk' : 'ohne Zuordnung'), generic: true };
    });
    g.sum = g.amounts.reduce((t, a) => t + a, 0);
  }
  return { legend, groups, errors };
}
async function viewBfImport() {
  const kv = (x, y) => h('div', { class: 'row' }, h('span', { class: 'grow' }, x), h('span', { class: 'muted' }, y));
  const I = S.bfi || (S.bfi = { text: '', force: {} });
  const P = bfParse(I.text);
  const recs = await DB.all('receipts');
  P.groups.forEach((g, i) => {
    g.key = g.day + '|' + g.kind + '|' + g.staffId;
    g.existing = recs.filter((r) => dISO(bizTs(r)) === g.day && (g.kind === 'staff' ? r.staffId === g.staffId : g.kind === 'lump' || !r.staffId)).length;
    g.on = !g.existing || !!I.force[g.key];
  });
  const todo = P.groups.filter((g) => g.on), nRec = todo.reduce((t, g) => t + g.amounts.length, 0), total = todo.reduce((t, g) => t + g.sum, 0);
  const book = async () => {
    if (P.errors.length) { info('Bitte erst korrigieren', P.errors.join('\n')); return; }
    if (!nRec) { toast('Nichts zu buchen'); return; }
    if (!await ask('Tageszettel buchen?', nRec + ' Belege über zusammen ' + fmt(total) + ' werden als Nachtrag gebucht (Zahlart Bar, heutige Uhrzeit, Vermerk „Nachtrag laut Tageszettel“).', [{ label: 'Jetzt buchen', value: true, cls: 'strong' }, { label: 'Abbrechen', value: false }])) return;
    let done = 0;
    try {
      for (const g of todo) for (const x of g.carts) {
        const c = calcCart(x.cart);
        const rec = { ts: Date.now(), type: 'sale', kasse: S.register.kasseId, closingId: 0, staffId: g.staffId, staff: g.kind === 'staff' ? g.staffName : '',
          lines: c.lines.map((l) => ({ pid: l.pid, name: l.name, qty: l.qty, price: l.price, vat: l.vat, base: l.base, discount: l.discount, discName: l.disc ? l.disc.name : '', saleShare: l.saleShare, gross: l.gross })),
          saleDisc: x.cart.saleDisc ? { name: x.cart.saleDisc.name, amount: c.saleDiscount } : null,
          notes: x.cart.notes.concat(['Nachtrag laut Tageszettel', 'Nachtrag für den ' + dDate(g.day + 'T12:00:00') + ' (gebucht am ' + dDate(Date.now()) + ')']),
          total: c.total, vatRows: c.vatRows, payments: [{ method: 'Bar', amount: c.total }], given: null, change: null, tse: null, forDay: g.day };
        await saveReceipt(rec); done++;
      }
    } catch (e) { info('Fehler beim Buchen', done + ' von ' + nRec + ' Belegen wurden gebucht, dann trat ein Fehler auf: ' + (e.message || e) + '\n\nBitte NICHT einfach nochmal buchen: Die schon gebuchten Tage werden beim nächsten Prüfen als „schon gebucht“ angezeigt und übersprungen.'); render(); return; }
    I.force = {}; toast(done + ' Belege nachgetragen · ' + fmt(total)); render();
  };
  const ta = h('textarea', { class: 'bfi-text', rows: 7, placeholder: 'Liste hier einfügen', value: I.text });
  ta.addEventListener('change', () => { I.text = ta.value; render(); });
  const legendRows = Object.keys(P.legend).map(Number).sort((a, b) => b - a).map((a) => { const r = bfRecipe(P.legend[a]); const ok = !r.missing.length && r.cart.items.every((i) => i.price != null) && calcCart(r.cart).total === a; return kv(fmt(a) + ' = ' + P.legend[a], ok ? '✓' : '✗ ' + (r.missing.length ? 'nicht gefunden: ' + r.missing.join(', ') : 'Summe passt nicht')); });
  return h('div', { class: 'page' },
    h('div', { class: 'bar' }, h('button', { class: 'link', onclick: () => go('backfill') }, 'Zurück'), h('h2', null, 'Tageszettel-Liste übernehmen'),
      h('button', { class: 'link strong', onclick: book }, nRec ? nRec + ' Belege buchen · ' + fmt(total) : 'Buchen')),
    h('div', { class: 'page-body' },
      h('div', { class: 'card' }, h('div', { class: 'row' }, ta)),
      P.errors.length ? h('div', { class: 'card pad bfi-err' }, P.errors.map((e) => h('div', null, e))) : null,
      P.groups.length ? [h('div', { class: 'sect-title' }, 'VORSCHAU · ANTIPPEN = TAG AUSLASSEN / TROTZDEM BUCHEN'),
        h('div', { class: 'card' }, P.groups.map((g) => h('button', { class: 'row tap' + (g.on ? '' : ' bfi-off'), onclick: () => { if (g.existing) I.force[g.key] = !I.force[g.key]; else I.force[g.key] = false; render(); } },
          h('span', { class: 'lbl wide' }, dDate(g.day + 'T12:00:00')), h('span', { class: 'grow' }, g.staffName + ' · ' + g.amounts.length + (g.amounts.length === 1 ? ' Posten' : ' Posten') + (g.carts.some((x) => x.generic) ? ' · ' + g.carts.filter((x) => x.generic).length + ' ohne Zuordnung' : '')),
          h('span', { class: 'muted' }, g.existing ? (g.on ? 'schon ' + g.existing + ' gebucht · trotzdem' : 'schon ' + g.existing + ' gebucht · wird übersprungen') : ''), h('strong', { class: 'amt' }, fmt(g.sum)))))] : null,
      legendRows.length ? [h('div', { class: 'sect-title' }, 'LEGENDE'), h('div', { class: 'card' }, legendRows)] : null,
      hint('Jede Zahl ist ein Kunde und wird ein eigener Beleg (Zahlart Bar, heutige Uhrzeit, kommt in den heutigen Tagesabschluss, zählt im Dashboard beim Tag und Mitarbeiter). Beträge ohne Legende werden als „Leistung laut Tageszettel“ mit 19 % gebucht.')));
}

/* ---------- Dashboard mit Kalender ---------- */
function barsEl(rows) {
  const top = Math.max(1, ...rows.map((r) => r.v)), best = rows.reduce((a, r, i) => (r.v > rows[a].v ? i : a), 0);
  return h('div', { class: 'bars' }, rows.map((r, i) => h('div', { class: 'bar-col' + (r.on ? ' tap' : ''), onclick: r.on || null },
    h('div', { class: 'bar-val' }, i === best && r.v > 0 ? fmt(r.v) : ''),
    h('div', { class: 'bar-fill', style: { height: (r.v > 0 ? Math.max(3, Math.round(130 * r.v / top)) : 0) + 'px' } }),
    h('div', { class: 'bar-lab' }, r.label))));
}
async function viewDashboard() {
  const D = S.dash || (S.dash = { mode: 'monat', ref: Date.now() });
  const ref = new Date(D.ref), mode = D.mode;
  const recs = await DB.all('receipts');
  let a, b, pa, title;
  if (mode === 'tag') { a = startOfDay(ref); b = addDays(a, 1); pa = addDays(a, -1); title = WD[(a.getDay() + 6) % 7] + ', ' + dDate(+a); }
  else if (mode === 'woche') { a = mondayOf(ref); b = addDays(a, 7); pa = addDays(a, -7); title = 'KW ' + kwOf(a) + ' · ' + dDate(+a) + ' bis ' + dDate(+addDays(b, -1)); }
  else if (mode === 'monat') { a = new Date(ref.getFullYear(), ref.getMonth(), 1); b = new Date(ref.getFullYear(), ref.getMonth() + 1, 1); pa = new Date(ref.getFullYear(), ref.getMonth() - 1, 1); title = MN[a.getMonth()] + ' ' + a.getFullYear(); }
  else { a = new Date(ref.getFullYear(), 0, 1); b = new Date(ref.getFullYear() + 1, 0, 1); pa = new Date(ref.getFullYear() - 1, 0, 1); title = String(a.getFullYear()); }
  const step = (n) => { const x = new Date(ref); if (mode === 'tag') x.setDate(x.getDate() + n); else if (mode === 'woche') x.setDate(x.getDate() + 7 * n); else if (mode === 'monat') x.setMonth(x.getMonth() + n, 1); else x.setFullYear(x.getFullYear() + n); D.ref = +x; render(); };
  const inR = (r, x, y) => bizTs(r) >= +x && bizTs(r) < +y;
  const cur = recs.filter((r) => inR(r, a, b)), prev = recs.filter((r) => inR(r, pa, a));
  const sum = (l) => l.reduce((t, r) => t + r.total, 0), cnt = (l) => l.filter((r) => r.type === 'sale').length;
  const rev = sum(cur), prevRev = sum(prev), n = cnt(cur);
  const shifts = S.shifts.filter((s) => s.day >= dISO(+a) && s.day < dISO(+b));
  const delta = prevRev > 0 ? Math.round(100 * (rev - prevRev) / prevRev) : null;
  const byDay = {}; recs.forEach((r) => { const k = dISO(bizTs(r)); (byDay[k] || (byDay[k] = { rev: 0, n: 0 })); byDay[k].rev += r.total; if (r.type === 'sale') byDay[k].n++; });
  const shByDay = {}; S.shifts.forEach((s) => { (shByDay[s.day] || (shByDay[s.day] = [])).push(s); });
  const openDay = (d) => { D.mode = 'tag'; D.ref = +d; render(); };
  const staffDot = (s) => { const p = S.staff.find((x) => x.id === s.staffId) || { name: s.name, color: COLORS[0] }; return avatarEl(p, 'dot'); };
  const kpi = (l, v, sub) => h('div', { class: 'kpi' }, h('label', null, l), h('strong', null, v), sub && h('small', { class: sub.cls || '' }, sub.t));
  const kpis = h('div', { class: 'kpis' },
    kpi('Umsatz', fmt(rev), delta == null ? { t: 'kein Vorzeitraum' } : { t: (delta >= 0 ? '▲ +' : '▼ ') + delta + ' % zum Vorzeitraum', cls: delta >= 0 ? 'up' : 'down' }),
    kpi('Verkäufe', String(n), { t: 'Vorzeitraum: ' + cnt(prev) }),
    kpi('Ø Bon', n ? fmt(Math.round(rev / n)) : '–'),
    kpi('Anwesenheit', hm(shifts.reduce((t, s) => t + shiftMs(s), 0)) + ' Std.', { t: new Set(shifts.map((s) => s.staffId)).size + ' Mitarbeiter · ' + shifts.length + ' Einsätze' }));
  let body;
  if (mode === 'monat') {
    const first = mondayOf(a), cells = [h('div', { class: 'cal-h kw' }, 'KW')].concat(WD.map((w, i) => h('div', { class: 'cal-h' + (i === 5 ? ' sa' : i === 6 ? ' so' : '') }, w)));
    for (let d = new Date(first); d < b; d = addDays(d, 7)) {
      cells.push(h('div', { class: 'cal-kw', onclick: ((x) => () => { D.mode = 'woche'; D.ref = +x; render(); })(new Date(d)) }, String(kwOf(d))));
      for (let i = 0; i < 7; i++) {
        const x = addDays(d, i), k = dISO(+x), out = x.getMonth() !== a.getMonth(), info = byDay[k], sh = shByDay[k] || [];
        cells.push(h('button', { class: 'cal-d' + (out ? ' out' : '') + (i === 5 ? ' sa' : i === 6 ? ' so' : '') + (k === dISO(Date.now()) ? ' today' : ''), onclick: () => openDay(x) },
          h('b', null, String(x.getDate())), h('span', { class: 'cal-rev' }, info && info.rev ? fmt(info.rev) : ''), h('span', { class: 'cal-dots' }, sh.slice(0, 5).map(staffDot))));
      }
    }
    body = [h('div', { class: 'cal' }, cells), h('div', { class: 'sect-title' }, 'UMSATZENTWICKLUNG IM MONAT'), h('div', { class: 'card pad' }, barsEl(Array.from({ length: Math.round((b - a) / 864e5) }, (_, i) => { const x = addDays(a, i); return { label: String(i + 1), v: (byDay[dISO(+x)] || { rev: 0 }).rev, on: () => openDay(x) }; })))];
  } else if (mode === 'woche') {
    body = [h('div', { class: 'week' }, WD.map((w, i) => { const x = addDays(a, i), k = dISO(+x), info = byDay[k] || { rev: 0, n: 0 }, sh = shByDay[k] || [];
      return h('button', { class: 'wday' + (i === 5 ? ' sa' : i === 6 ? ' so' : ''), onclick: () => openDay(x) }, h('label', null, w.slice(0, 2) + ' ' + pad2(x.getDate()) + '.' + pad2(x.getMonth() + 1) + '.'), h('strong', null, fmt(info.rev)), h('small', null, info.n + ' Verkäufe'),
        h('div', { class: 'wstaff' }, sh.length ? sh.map((s) => h('div', null, staffDot(s), h('span', null, dTime(s.in) + '–' + (s.out ? dTime(s.out) : dTime(s.last) + '*')))) : h('em', null, 'niemand'))); })),
      h('div', { class: 'sect-title' }, 'UMSATZ NACH WOCHENTAG'), h('div', { class: 'card pad' }, barsEl(WD.map((w, i) => ({ label: w.slice(0, 2), v: (byDay[dISO(+addDays(a, i))] || { rev: 0 }).rev, on: () => openDay(addDays(a, i)) }))))];
  } else if (mode === 'jahr') {
    const months = MN.map((m, i) => { const x = new Date(a.getFullYear(), i, 1), y = new Date(a.getFullYear(), i + 1, 1); const l = recs.filter((r) => inR(r, x, y)); return { label: m.slice(0, 3), v: sum(l), n: cnt(l), on: () => { D.mode = 'monat'; D.ref = +x; render(); }, full: m }; });
    body = [h('div', { class: 'card pad' }, barsEl(months)), h('div', { class: 'year' }, months.map((m) => h('button', { class: 'wday', onclick: m.on }, h('label', null, m.full), h('strong', null, fmt(m.v)), h('small', null, m.n + ' Verkäufe'))))];
  } else {
    const hours = []; let lo = 24, hi = 0; const timed = cur.filter((r) => !r.forDay); timed.forEach((r) => { const x = new Date(r.ts).getHours(); lo = Math.min(lo, x); hi = Math.max(hi, x); });
    if (!timed.length) { lo = 9; hi = 18; } lo = Math.max(0, Math.min(lo, hi - 7)); hi = Math.min(23, Math.max(hi, lo + 7));
    for (let x = lo; x <= hi; x++) hours.push({ label: pad2(x), v: 0 }); timed.forEach((r) => { hours[new Date(r.ts).getHours() - lo].v += r.total; });
    const st = {}; cur.forEach((r) => { const k = r.staff || 'Ohne Profil'; (st[k] || (st[k] = { n: 0, rev: 0 })); st[k].rev += r.total; if (r.type === 'sale') st[k].n++; });
    const tr = (c, cls) => h('div', { class: 'trow ' + (cls || '') }, c.map((t, i) => h('span', { class: i ? 'num' : 'grow' }, t)));
    body = [h('div', { class: 'sect-title' }, 'UMSATZ NACH UHRZEIT'), h('div', { class: 'card pad' }, barsEl(hours)),
      h('div', { class: 'sect-title' }, 'ANWESENHEIT'), h('div', { class: 'card' }, tr(['Mitarbeiter', 'Gekommen', 'Gegangen', 'Stunden', 'Umsatz'], 'th'),
        shifts.length ? shifts.map((s) => tr([s.name, dTime(s.in), s.out ? dTime(s.out) : dTime(s.last) + '*', hm(shiftMs(s)), fmt((st[s.name] || { rev: 0 }).rev)])) : h('p', { class: 'empty' }, 'Keine Anmeldung an diesem Tag.')),
      shifts.some((s) => !s.out) ? hint('* kein Feierabend eingetragen: Ende = letzte Aktivität an der Kasse.') : null,
      h('div', { class: 'sect-title' }, 'BUCHUNGEN'), cur.length ? h('div', { class: 'card' }, cur.slice().sort((x, y) => x.id - y.id).map((r) => recRow(r, render))) : h('p', { class: 'empty' }, 'Keine Verkäufe an diesem Tag.'),
];
  }
  const seg = h('div', { class: 'seg small' }, [['tag', 'Tag'], ['woche', 'KW'], ['monat', 'Monat'], ['jahr', 'Jahr']].map(([v, l]) => h('button', { class: mode === v ? 'on' : '', onclick: () => { D.mode = v; render(); } }, l)));
  return h('div', { class: 'page dash' },
    h('div', { class: 'bar' }, h('button', { class: 'link', onclick: () => go('admin') }, 'Fertig'), seg,
      h('div', { class: 'dash-nav' }, h('button', { class: 'link big', 'aria-label': 'Zurück', onclick: () => step(-1) }, '‹'), h('h2', null, title), h('button', { class: 'link big', 'aria-label': 'Weiter', onclick: () => step(1) }, '›')),
      h('div', { class: 'dash-act' },
        mode === 'tag' && +a < +startOfDay(Date.now()) ? h('button', { class: 'link strong', onclick: () => { S.bf = { day: dISO(+a), staffId: (S.bf && S.bf.staffId) || (S.staff[0] || {}).id || '' }; go('backfill'); } }, '+ Nachtragen') : null,
        h('button', { class: 'link', onclick: () => { D.ref = Date.now(); render(); } }, 'Heute'))),
    h('div', { class: 'page-body' }, kpis, body));
}

/* ---------- Hermes-Hilfe (vorbereitet) ---------- */
function viewHelp() {
  const topics = ['Paket annehmen', 'Paket an Kunden ausgeben', 'Retoure annehmen', 'Pakete scannen und einbuchen', 'Übergabe an den Fahrer', 'Störungen und Sonderfälle'];
  return h('div', { class: 'page' },
    h('div', { class: 'bar' }, h('button', { class: 'link', onclick: () => go('home') }, 'Fertig'), h('h2', null, 'Hermes-Hilfe'), h('span')),
    h('div', { class: 'page-body narrow' },
      h('div', { class: 'card pad center' }, h('img', { class: 'help-logo', src: 'img/hermes.jpg', alt: '' }), h('p', null, 'Erklärvideos Schritt für Schritt'), h('p', { class: 'muted' }, 'Dieser Bereich ist vorbereitet. Die Videos werden später ergänzt.')),
      h('div', { class: 'card' }, topics.map((t) => h('div', { class: 'row' }, icon('play'), h('span', { class: 'grow' }, t), h('span', { class: 'muted' }, 'Video folgt'))))));
}

/* ---------- Verkaufsansicht: Kachel festhalten und verschieben ---------- */
function enableLayoutDrag(grid, page, isRoot) {
  const max = isRoot ? SLOTS : SLOTS - 1;
  const idxAt = (x, y) => { const g = $('.grid.edit'); const el = document.elementFromPoint(x, y); const t = el && el.closest('.tile'); return t && g && t.parentNode === g ? [...g.children].indexOf(t) : -1; };
  grid.addEventListener('contextmenu', (e) => e.preventDefault());
  grid.addEventListener('pointerdown', (e) => {
    const t = e.target.closest('.tile'); if (!t) return;
    const from = [...grid.children].indexOf(t);
    if (from < 0 || from >= max || !page[from]) return;
    const sx = e.clientX, sy = e.clientY;
    let timer = 0;
    const cancel = () => { clearTimeout(timer); document.removeEventListener('pointermove', pre); document.removeEventListener('pointerup', cancel); document.removeEventListener('pointercancel', cancel); };
    const pre = (ev) => { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 12) cancel(); };
    document.addEventListener('pointermove', pre); document.addEventListener('pointerup', cancel); document.addEventListener('pointercancel', cancel);
    timer = setTimeout(() => { cancel(); start(from, t, sx, sy); }, 380);
  });
  function start(from, t, x, y) {
    const r = t.getBoundingClientRect(), ghost = t.cloneNode(true), orig = page.slice(0, max);
    ghost.className = 'tile ghost';
    Object.assign(ghost.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', pointerEvents: 'none', zIndex: 80 });
    document.body.append(ghost);
    const ox = x - r.left, oy = y - r.top; let cur = from;
    const mark = () => { const g = $('.grid.edit'); if (g && g.children[cur]) g.children[cur].classList.add('moving'); };
    const preview = async (to) => { const p = orig.slice(); const it = p.splice(from, 1)[0]; p.splice(to, 0, it); for (let i = 0; i < max; i++) page[i] = p[i]; await render(); mark(); };
    mark();
    const move = (ev) => { ghost.style.left = (ev.clientX - ox) + 'px'; ghost.style.top = (ev.clientY - oy) + 'px'; const i = idxAt(ev.clientX, ev.clientY); if (i >= 0 && i < max && i !== cur) { cur = i; preview(i); } };
    const up = async () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); ghost.remove(); S.dragEnd = Date.now(); await saveLayout(); render(); };
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  }
}

/* ---------- Etikett 100 x 50 mm ---------- */
function printLabel(r) {
  const c = S.company;
  const el = h('div', { class: 'label' },
    h('div', { class: 'lab-l' }, h('strong', null, c.name), h('div', null, c.street + ', ' + c.zip + ' ' + c.city), c.taxNo && h('div', null, 'St.-Nr. ' + c.taxNo),
      h('div', { class: 'lab-items' }, r.lines.map((l) => h('div', { class: 'r-row' }, h('span', null, l.qty + ' x ' + l.name + (l.discount ? ' (-' + num(l.discount) + ')' : '')), h('span', null, num(l.gross + (l.saleShare || 0))))),
        r.saleDisc && r.saleDisc.amount ? h('div', { class: 'r-row' }, h('span', null, r.saleDisc.name), h('span', null, '-' + num(r.saleDisc.amount))) : null)),
    h('div', { class: 'lab-r' }, h('div', { class: 'lab-total' }, fmt(r.total)),
      r.vatRows.map((v) => h('div', null, 'inkl. ' + String(v.rate).replace('.', ',') + ' % USt. ' + fmt(v.tax))),
      h('div', null, r.payments.map((p) => p.method + ' ' + fmt(p.amount)).join(' · ')),
      r.given != null && r.change ? h('div', null, 'Gegeben ' + fmt(r.given) + ' · Rückgeld ' + fmt(r.change)) : null,
      h('div', null, 'Beleg ' + r.nr + ' · Kasse ' + r.kasse), h('div', null, dDate(r.ts) + ' ' + dTime(r.ts) + (r.staff ? ' · ' + r.staff : '')),
      h('div', { class: 'lab-tse' }, r.tse && r.tse.signed ? 'TSE ' + r.tse.txNumber + '/' + r.tse.signatureCounter : 'TSE: nicht angebunden'), c.footer && h('div', null, c.footer.split('\n')[0])));
  const st = h('style', { id: 'pagesize' }, '@page { size: 100mm 50mm; margin: 2mm; }');
  document.head.append(st);
  $('#print').replaceChildren(el);
  window.print();
  setTimeout(() => st.remove(), 1500);
}

/* ---------- Bildschirmschoner: einstellbar unter Administration › Einstellungen › Bildschirmschoner ---------- */
let idleTimer = 0, idleUrl = null;
async function showIdle(test) {
  if ($('#idle')) return;
  if (!test && (!S.ops.idleOn || $('#modals').children.length && S.view !== 'home')) { armIdle(); return; }
  let media = null;
  try { media = await DB.getSetting('idleMedia', null); } catch (e) { media = null; }
  if (idleUrl) { URL.revokeObjectURL(idleUrl); idleUrl = null; }
  let el;
  if (media && media.blob && /^image\//.test(media.type)) { idleUrl = URL.createObjectURL(media.blob); el = h('img', { src: idleUrl, alt: '' }); }
  else {
    if (media && media.blob) idleUrl = URL.createObjectURL(media.blob);
    el = h('video', { src: idleUrl || 'media/idle.mp4', autoplay: true, loop: true, muted: true, playsInline: true });
    el.setAttribute('playsinline', ''); el.setAttribute('muted', '');
  }
  el.className = 'idle-media ' + (S.ops.idleFit === 'contain' ? 'contain' : 'cover');
  const o = h('div', { id: 'idle' }, el, S.ops.idleHint ? h('span', null, 'Zum Fortfahren tippen') : null);
  /* Der erste Tipp beendet nur den Bildschirmschoner. Er wird vollständig abgefangen,
     damit darunter nichts ausgelöst wird; erst nach kurzer Sperre ist die Kasse wieder bedienbar. */
  let closing = false;
  const swallow = (e) => { e.stopPropagation(); if (e.cancelable) e.preventDefault(); };
  const end = (e) => {
    swallow(e);
    if (closing) return; closing = true;
    if (el.pause) el.pause();
    o.classList.add('closing');
    setTimeout(() => {
      o.remove(); armIdle();
      if (!test && S.ops.idleHome && S.view === 'sale' && !S.backfill && !S.cart.items.length && S.staff.length) { S.user = null; go('home'); }
    }, 450);
  };
  ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchmove'].forEach((ev) => o.addEventListener(ev, swallow, { passive: false }));
  o.addEventListener('touchend', end, { passive: false });
  o.addEventListener('click', end);
  document.body.append(o);
  if (el.play) { const pr = el.play(); if (pr && pr.catch) pr.catch(() => {}); }
}
function armIdle() {
  clearTimeout(idleTimer);
  if (S.ops && S.ops.idleOn === false) return;
  idleTimer = setTimeout(() => showIdle(false), Math.max(15, (S.ops && S.ops.idleSec) || 60) * 1000);
}
['pointerdown', 'keydown', 'touchstart'].forEach((ev) => document.addEventListener(ev, armIdle, { passive: true }));
armIdle();

/* Einstellungsseite für den Bildschirmschoner */
async function idleSettingsEl() {
  const o = S.ops, save = async (full) => { await DB.setSetting('ops', o); armIdle(); if (full) render(); };
  let media = null; try { media = await DB.getSetting('idleMedia', null); } catch (e) { media = null; }
  const pick = () => {
    const inp = h('input', { type: 'file', accept: 'video/mp4,video/quicktime,video/*,image/*' });
    inp.addEventListener('change', async () => {
      const f = inp.files[0]; if (!f) return;
      if (f.size > 60 * 1048576) return info('Datei zu groß', 'Bitte ein Video oder Bild mit höchstens 60 MB wählen. Kurze Videos (10 bis 20 Sekunden) laufen am flüssigsten.');
      try { await DB.setSetting('idleMedia', { blob: f, type: f.type || 'video/mp4', name: f.name, size: f.size }); toast('Eigenes Motiv gespeichert'); render(); }
      catch (e) { info('Speichern nicht möglich', 'Das Motiv konnte nicht gespeichert werden: ' + (e.message || e)); }
    });
    inp.click();
  };
  const times = [[30, '30 Sek.'], [60, '1 Min.'], [120, '2 Min.'], [300, '5 Min.'], [600, '10 Min.']];
  return h('div', null,
    h('div', { class: 'card' }, fToggle('Bildschirmschoner einschalten', o.idleOn, (v) => { o.idleOn = v; save(true); })),
    o.idleOn ? [
      h('div', { class: 'sect-title' }, 'STARTET NACH'),
      h('div', { class: 'card' }, fSeg('', times.map(([v, l]) => ({ v, l })), o.idleSec, (v) => { o.idleSec = v; save(true); })),
      hint('So lange muss die Kasse unberührt bleiben, bis der Bildschirmschoner startet.'),
      h('div', { class: 'sect-title' }, 'DARSTELLUNG'),
      h('div', { class: 'card' },
        fSeg('', [{ v: 'cover', l: 'Vollbild ohne Rand' }, { v: 'contain', l: 'Ganzes Motiv mit Rand' }], o.idleFit, (v) => { o.idleFit = v; save(true); }),
        fToggle('Hinweis „Zum Fortfahren tippen“ anzeigen', o.idleHint, (v) => { o.idleHint = v; save(); }),
        fToggle('Danach zurück zur Profilauswahl', o.idleHome, (v) => { o.idleHome = v; save(); })),
      hint('„Vollbild ohne Rand“ schneidet das Motiv an den Seiten etwas ab. „Zurück zur Profilauswahl“ gilt nur, wenn kein Verkauf begonnen wurde.'),
      h('div', { class: 'sect-title' }, 'MOTIV'),
      h('div', { class: 'card' },
        h('div', { class: 'row' }, h('span', { class: 'grow' }, media ? 'Eigenes Motiv: ' + (media.name || 'Datei') : 'Mitgeliefertes Friseurmobil-Logo-Video'), media && h('span', { class: 'muted' }, (media.size / 1048576).toFixed(1).replace('.', ',') + ' MB')),
        h('button', { class: 'row tap', onclick: pick }, h('span', { class: 'grow link-text' }, 'Eigenes Video oder Bild wählen …')),
        media && h('button', { class: 'row tap', onclick: async () => { await DB.setSetting('idleMedia', null); toast('Wieder das mitgelieferte Video'); render(); } }, h('span', { class: 'grow link-text' }, 'Zurück zum mitgelieferten Video'))),
      hint('Ein eigenes Motiv wird nur auf diesem iPad gespeichert und ist nicht in der Sicherung enthalten.'),
      h('button', { class: 'btn block', onclick: () => showIdle(true) }, 'Jetzt ansehen (Vorschau)')] : hint('Der Bildschirmschoner ist ausgeschaltet. Der Bildschirm bleibt dann so lange an, wie es am iPad unter Einstellungen › Anzeige & Helligkeit › Automatische Sperre eingestellt ist.'));
}

window.EXTRA_VIEWS = { backfill: viewBackfill, bfimport: viewBfImport, profile: viewProfile, dashboard: viewDashboard, help: viewHelp, approvals: viewApprovals };

/* ---------- Startseiten-Designs ---------- */
const THEMES = [
  ['hell', 'Hell (klassisch)', '#f2f2f7'],
  ['schwarz', 'Schwarz', '#000'],
  ['feuer', 'Feuer', 'radial-gradient(120px 70px at 50% 0%, rgba(255,92,10,.75), transparent 75%), #070505'],
  ['glas', 'Glas', 'radial-gradient(90px 70px at 15% 20%, rgba(143,212,0,.6), transparent 70%), radial-gradient(90px 70px at 90% 30%, rgba(0,170,200,.55), transparent 70%), radial-gradient(110px 60px at 55% 110%, rgba(120,70,255,.5), transparent 70%), #05070c'],
  ['gold', 'Gold', 'repeating-linear-gradient(115deg, rgba(212,175,95,.35) 0 1px, transparent 1px 12px), linear-gradient(180deg, #17130c, #000)']
];
function tabStatEl() {
  const cl = typeof Cloud !== 'undefined' ? Cloud.state() : {};
  const bad = !DB.demo && cl.connected && cl.lastError;
  const sy = typeof Sync !== 'undefined' ? Sync.state() : {};
  const cloudTxt = DB.demo ? 'Übungsmodus' : sy.on && sy.role === 'member' ? (sy.lastError ? 'Abgleich gestört' : 'Abgleich aktiv') : (cl.connected ? (cl.lastError ? 'Cloud-Sicherung gestört' : 'Cloud-Sicherung aktiv') : 'Cloud-Sicherung aus') + (sy.on ? (sy.lastError ? ' · Abgleich gestört' : ' · Abgleich aktiv') : '');
  return h('span', { class: 'tab-stat' + (bad ? ' bad' : '') }, h('span', null, h('b'), 'Kasse bereit'), h('span', null, cloudTxt));
}
function themeSettingsEl() {
  const cur = S.ops.theme || 'hell';
  return h('div', null,
    h('div', { class: 'card pad' }, h('div', { class: 'th-pick' }, THEMES.map(([k, l, bg]) =>
      h('button', { class: 'th-opt' + (cur === k ? ' on' : ''), onclick: async () => { S.ops.theme = k; await DB.setSetting('ops', S.ops); render(); } }, h('i', { style: { background: bg } }), h('span', null, l))))),
    h('button', { class: 'btn block', onclick: () => go('home') }, 'Startseite ansehen'),
    hint('Das gewählte Design gilt für die ganze Kasse: Startseite, Verkauf, Bezahlfenster und Administration. Belege und PDF-Berichte bleiben hell, damit sie gedruckt gut lesbar sind.'));
}

/* ---------- Vollbild (Versuch) ---------- */
document.addEventListener('pointerup', () => {
  try {
    const on = S.ops && S.ops.fullscreen, el = document.documentElement;
    const cur = document.fullscreenElement || document.webkitFullscreenElement;
    if (on && !cur) { const f = el.requestFullscreen || el.webkitRequestFullscreen; if (f) { const r = f.call(el); if (r && r.catch) r.catch(() => {}); } }
    else if (!on && cur) { const x = document.exitFullscreen || document.webkitExitFullscreen; if (x) { const r = x.call(document); if (r && r.catch) r.catch(() => {}); } }
  } catch (e) { /* nicht unterstützt */ }
}, true);

/* ---------- Übungsmodus ---------- */
async function adminPinOk() {
  const ap = await DB.getSetting('adminPin', '');
  if (!ap) return true;
  const pin = await pinPad('Admin-PIN'); if (pin == null) return false;
  if (await pinHash('admin', pin) !== ap) { toast('Falsche PIN'); return false; }
  return true;
}
async function demoBegin() {
  if (!DB.demo) {
    if (S.cart && S.cart.items && S.cart.items.length) return info('Erst den Verkauf abschließen', 'In der Kasse liegt noch ein offener Verkauf. Bitte erst abschließen, parken oder leeren.');
    if (!await confirmBox('Übungsmodus starten?', 'Die Kasse wechselt in den Übungsmodus. Produkte, Rabatte, Mitarbeiter und Einstellungen werden übernommen, die Belegliste ist leer.\n\nAlles, was im Übungsmodus gebucht wird, zählt nicht und wird beim Beenden gelöscht. Die echten Verkäufe bleiben unberührt.', 'Übungsmodus starten')) return;
  } else if (!await confirmBox('Übungsdaten zurücksetzen?', 'Alle Übungsbelege werden gelöscht und der Stand der echten Kasse wird neu übernommen.', 'Zurücksetzen', true)) return;
  try { await DB.demoStart(); } catch (e) { return info('Nicht möglich', 'Der Übungsmodus konnte nicht gestartet werden: ' + (e.message || e)); }
  location.reload();
}
async function demoEnd() {
  if (!await adminPinOk()) return;
  if (!await confirmBox('Übungsmodus beenden?', 'Alle Übungsbelege und Änderungen aus dem Übungsmodus werden gelöscht. Danach arbeitet die Kasse wieder mit den echten Daten.', 'Beenden und zur echten Kasse', true)) return;
  await DB.demoStop();
  location.reload();
}
function demoSettingsEl() {
  if (!DB.demo) return h('div', null,
    h('div', { class: 'card pad center' }, h('p', null, 'Der Übungsmodus ist ausgeschaltet. Die Kasse bucht echte Verkäufe.'),
      h('button', { class: 'btn big', onclick: demoBegin }, 'Übungsmodus starten')),
    hint('Zum Einarbeiten und Testen: Im Übungsmodus kann alles ausprobiert werden – kassieren, stornieren, parken, Tagesabschluss, Berichte, Produkte ändern. Nichts davon gelangt in die echten Umsätze, in Berichte oder in die Cloud-Sicherung.'),
    hint('Solange der Übungsmodus läuft, steht oben ein orangefarbener Balken. Belege tragen die Nummer „ÜB-…“ und den Vermerk „Übungsbeleg“. Beim Beenden wird alles Geübte gelöscht.'));
  return h('div', null,
    h('div', { class: 'card pad center' }, h('p', null, h('b', null, 'Der Übungsmodus ist eingeschaltet.')), h('p', { class: 'muted' }, 'Verkäufe zählen nicht. Die echten Daten sind unberührt und in dieser Zeit nicht sichtbar.'),
      h('button', { class: 'btn big', onclick: demoEnd }, 'Übungsmodus beenden'),
      h('p', null, h('button', { class: 'link', onclick: demoBegin }, 'Übungsdaten zurücksetzen'))),
    hint('Echte Kunden bitte nicht im Übungsmodus kassieren: Diese Verkäufe wären nach dem Beenden verloren.'));
}
if (DB.demo) {
  document.documentElement.classList.add('demo');
  document.body.append(h('div', { id: 'demobar' }, h('span', null, h('b', null, 'ÜBUNGSMODUS'), ' · Verkäufe zählen nicht'), h('button', { onclick: demoEnd }, 'Beenden')));
}

boot();

/* ---------- 1.9.4: Schutz vor getrenntem Speicher und vor unbemerkt ausgefallener Sicherung ---------- */
/* Auf iPad/iPhone hat der Safari-Tab einen anderen Speicher als die App auf dem Home-Bildschirm.
   Wer dort kassiert, bucht in eine zweite, leere Kasse – die Verkäufe fehlen dann in der echten Kasse. */
function browserTab() {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const app = window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;
  return ios && !app && !DB.demo && !(typeof Sync !== 'undefined' && Sync.isMember());
}
function tabGuardEl() {
  return h('div', { class: 'home' }, h('div', { class: 'home-main tabguard' },
    h('div', { class: 'wordmark' }, h('span', null, 'Friseurmobil'), h('b', null, 'Kasse')),
    h('h2', null, 'Hier bitte nicht kassieren'),
    h('p', null, 'Die Kasse ist gerade im Safari-Browser geöffnet. Verkäufe, die hier gebucht werden, landen NICHT in der richtigen Kasse.'),
    h('p', null, h('b', null, 'Bitte Safari schließen und die Kasse über das Symbol „Kasse“ auf dem Home-Bildschirm öffnen.')),
    h('button', { class: 'link', onclick: async () => { if (!await adminPinOk()) return; sessionStorage.setItem('fmTabOk', '1'); render(); } }, 'Trotzdem hier benutzen (Admin-PIN)')));
}
function updBackupBar() {
  const a = typeof Cloud !== 'undefined' && !DB.demo ? Cloud.alarm() : '';
  let el = $('#bkbar');
  document.documentElement.classList.toggle('bkwarn', !!a);
  if (!a) { if (el) el.remove(); return; }
  if (!el) { el = h('div', { id: 'bkbar', onclick: () => info('Sicherung fehlt', a) }); document.body.append(el); }
  el.textContent = '⚠ Keine Sicherung seit über 2 Stunden – Internet prüfen (antippen für Details)';
}
setInterval(updBackupBar, 30000);
setTimeout(updBackupBar, 5000);
