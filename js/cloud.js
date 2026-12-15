/* Cloud-Sicherung in Google Drive über den Vermittlungsdienst "kasse-drive".
   Solange CLOUD_URL leer ist, ist die Funktion nicht eingerichtet und bleibt ausgeschaltet. */
'use strict';
const CLOUD_URL = 'https://iqbjxzcybtdytmnovlpj.supabase.co/functions/v1/kasse-drive'; // z. B. https://PROJEKT.supabase.co/functions/v1/kasse-drive  (wird bei der Einrichtung eingetragen)
const Cloud = (() => {
  let st = { deviceId: '', key: '', connected: false, email: '', lastUpload: 0, lastTry: 0, lastError: '', dirty: false };
  let timer = 0, busy = false;
  const rnd = () => { const a = new Uint8Array(24); crypto.getRandomValues(a); return [...a].map((x) => x.toString(16).padStart(2, '0')).join(''); };
  const save = () => DB.setSetting('cloud', st);
  const ready = () => !!CLOUD_URL && !DB.demo; // im Übungsmodus wird nie etwas hochgeladen
  /* Weitere Geräte im Geräte-Abgleich sichern nicht selbst in Drive – das macht die Hauptkasse mit dem gemeinsamen Stand. */
  const member = () => typeof Sync !== 'undefined' && Sync.isMember();
  async function load() {
    st = Object.assign(st, await DB.getSetting('cloud', {}));
    if (!st.deviceId) { st.deviceId = rnd(); st.key = rnd(); await save(); }
    DB.onChange = () => dirty(); // jede Änderung (Produkte, Preise, Mitarbeiter, Einstellungen, Design, Belege …) wird gesichert
    if (st.dirty) setTimeout(() => sync(false), 3000);
  }
  async function call(route, body) {
    const r = await fetch(CLOUD_URL + '/' + route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ device: st.deviceId, key: st.key }, body || {})) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || ('Fehler ' + r.status));
    return j;
  }
  async function check() {
    if (!ready()) return st;
    try { const j = await call('status'); st.connected = !!j.connected; st.email = j.email || ''; if (j.lastUpload) st.lastUpload = Math.max(st.lastUpload, Date.parse(j.lastUpload)); await save(); } catch (e) { /* offline: Stand bleibt */ }
    return st;
  }
  function authUrl() { return CLOUD_URL + '/auth?device=' + st.deviceId + '&key=' + st.key; }
  async function payload() {
    const data = await DB.exportAll();
    data.settings = data.settings.filter((x) => x.key !== 'idleMedia' && x.key !== 'cloud');
    return JSON.stringify({ app: 'friseurmobil-kasse', format: 1, version: APP_VERSION, exported: new Date().toISOString(), data });
  }
  /* Hochladen: aktueller Stand + eine Tageskopie, damit ältere Stände erhalten bleiben */
  /* Dateiname je Gerät: Zwei Installationen (z. B. Home-Bildschirm-App und Safari-Tab) überschreiben sich
     sonst gegenseitig die Sicherung – genau das ist am 08.12.2026 passiert. */
  const fileTag = () => 'Kasse-' + S.register.kasseId + '-' + String(st.deviceId).slice(0, 4);
  async function sync(force) {
    if (!ready() || member() || busy || (!st.dirty && !force)) return false;
    /* War das Gerät schon einmal verbunden, nach einem Fehler selbst wieder prüfen, statt dauerhaft aufzugeben. */
    if (!st.connected) { if (!st.email) return false; await check(); if (!st.connected) return false; }
    /* navigator.onLine ist auf älteren iPads unzuverlässig: einfach versuchen, ohne Netz scheitert der Aufruf sofort. */
    busy = true; st.lastTry = Date.now();
    try {
      const k = fileTag();
      const content = await payload();
      await call('upload', { name: k + '-aktuell.json', daily: k + '-' + dISO(Date.now()) + '.json', content });
      /* 1.9.8: Zu jedem Tagesabschluss eine eigene Datei „…-Tagesabschluss-JJJJ-MM-TT.json“. Klappt es nicht (kein Internet),
         bleibt sie vorgemerkt und wird beim nächsten erfolgreichen Hochladen nachgeholt. */
      for (const day of (st.closePending || []).slice()) {
        await call('upload', { name: k + '-Tagesabschluss-' + day + '.json', content });
        st.closePending = st.closePending.filter((x) => x !== day); st.lastClosingBackup = Date.now();
      }
      st.dirty = false; st.lastUpload = Date.now(); st.lastError = '';
    } catch (e) { st.lastError = String(e.message || e); if (/nicht verbunden/.test(st.lastError)) st.connected = false; }
    busy = false; await save();
    return !st.lastError;
  }
  /* Nach einem Tagesabschluss aufrufen: merkt die Sicherungsdatei für den abgeschlossenen Tag vor und lädt hoch. */
  function closed(days) { if (!ready() || member()) return; st.closePending = Array.from(new Set((st.closePending || []).concat(days))); dirty(); }
  /* Nach jeder Änderung aufrufen: merkt vor und lädt kurz danach hoch */
  function dirty() { if (!ready() || member()) return; if (!st.dirty) st.dirtySince = Date.now(); st.dirty = true; save(); clearTimeout(timer); timer = setTimeout(() => sync(false), 4000); }
  /* Einmalige, benannte Sicherung (z. B. vor dem Einrichten des Geräte-Abgleichs). Liefert true bei Erfolg. */
  async function snapshot(label) {
    if (!ready() || !st.connected || !navigator.onLine) return false;
    try {
      const name = (fileTag() + '-' + label + '-' + dISO(Date.now()) + '-' + dTime(Date.now()).replace(':', '')).replace(/[^A-Za-z0-9 ._-]/g, '_') + '.json';
      await call('upload', { name, content: await payload() });
      return true;
    } catch (e) { return false; }
  }
  async function restoreList() { return (await call('list')).files || []; }
  async function restore(fileId) {
    const j = JSON.parse((await call('download', { fileId })).content);
    if (!j || j.app !== 'friseurmobil-kasse' || !j.data || !Array.isArray(j.data.receipts)) throw new Error('Die Datei ist keine Sicherung der Friseurmobil Kasse.');
    await DB.replaceAll(j.data); await save();
    return j;
  }
  async function disconnect() { try { await call('disconnect'); } catch (e) { /* egal */ } st.connected = false; st.email = ''; await save(); }
  function warnings() {
    if (DB.demo || member()) return [];
    if (!ready()) return ['Die Cloud-Sicherung in Google Drive ist noch nicht eingerichtet. Bis dahin liegen alle Daten nur auf diesem iPad.'];
    if (!st.connected) return ['Die Cloud-Sicherung ist nicht verbunden (Administration › Einstellungen › Cloud-Sicherung).'];
    const w = [];
    if (st.lastError) w.push('VORSICHT: Die letzte Cloud-Sicherung ist fehlgeschlagen: ' + st.lastError);
    const a = alarm(); if (a) w.push('VORSICHT: ' + a);
    return w;
  }
  /* Roter Hinweis an der Kasse: Es gibt Änderungen (z. B. Verkäufe), die seit mehr als 2 Stunden nicht gesichert werden konnten. */
  function alarm() {
    if (!ready() || member() || !st.email || !st.dirty) return '';
    const since = Math.max(st.lastUpload || 0, st.dirtySince || 0);
    if (Date.now() - since < 2 * 3600e3) return '';
    const hrs = Math.floor((Date.now() - (st.lastUpload || since)) / 3600e3);
    return 'Seit ' + (st.lastUpload ? hrs + ' Stunden' : 'längerer Zeit') + ' keine Sicherung in Google Drive' + (st.lastError ? ' (' + st.lastError + ')' : '') + '. Verkäufe sind auf diesem iPad gespeichert, aber nicht gesichert. Bitte Internet (Router) prüfen.';
  }
  window.addEventListener('online', () => sync(false));
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ready()) { check().then(() => sync(false)); } });
  setInterval(() => sync(false), 5 * 60000);
  return { call, closed, snapshot, load, check, authUrl, sync, dirty, restoreList, restore, disconnect, warnings, alarm, ready, state: () => st };
})();

/* Einstellungsseite */
async function cloudSettingsEl() {
  const kv = (a, b) => h('div', { class: 'row' }, h('span', { class: 'grow' }, a), h('span', { class: 'muted' }, b));
  if (DB.demo) return h('div', null, h('div', { class: 'card pad center' }, h('p', null, 'Im Übungsmodus ist die Cloud-Sicherung ausgeschaltet.'), h('p', { class: 'muted' }, 'Übungsdaten werden nie in Google Drive gesichert.')));
  if (!Cloud.ready()) return h('div', null, h('div', { class: 'card pad center' }, h('p', null, 'Die Cloud-Sicherung in Google Drive ist vorbereitet, aber noch nicht eingerichtet.'), h('p', { class: 'muted' }, 'Es fehlen noch der Vermittlungsdienst und die Registrierung bei Google.')),
    hint('Bis zur Einrichtung liegen alle Daten nur auf diesem iPad. Bitte regelmäßig unter Administration › Sicherung von Hand sichern.'));
  const st = await Cloud.check();
  if (!st.connected) return h('div', null,
    h('div', { class: 'card pad center' }, h('p', null, 'Noch nicht mit Google Drive verbunden.'),
      h('a', { class: 'btn big', href: Cloud.authUrl(), target: '_blank', rel: 'noopener' }, 'Mit Google Drive verbinden')),
    hint('Es öffnet sich die Anmeldung bei Google. Nach der Bestätigung das Fenster schließen und hier auf „Verbindung prüfen“ tippen.'),
    h('button', { class: 'btn outline block', onclick: async () => { await Cloud.check(); render(); if (!Cloud.state().connected) toast('Noch nicht verbunden'); } }, 'Verbindung prüfen'));
  const restore = async () => {
    let files; try { files = await Cloud.restoreList(); } catch (e) { return info('Nicht möglich', String(e.message || e)); }
    const id = await pickList('Sicherung aus Google Drive wählen', files.map((f) => ({ label: f.name, value: f.id, right: String(f.modifiedTime || '').slice(0, 16).replace('T', ' ') })));
    if (!id) return;
    if (!await confirmBox('Sicherung einspielen?', 'ACHTUNG: Alle Daten auf diesem Gerät werden vollständig durch die gewählte Sicherung ersetzt.', 'Alles ersetzen', true)) return;
    try { const j = await Cloud.restore(id); await loadState(); S.cart = newCart(); await render(); toast('Wiederhergestellt: ' + j.data.receipts.length + ' Belege'); } catch (e) { info('Wiederherstellen fehlgeschlagen', String(e.message || e)); }
  };
  return h('div', null,
    h('div', { class: 'card' }, kv('Status', 'verbunden'), kv('Google-Konto', st.email || '–'), kv('Ordner in Google Drive', 'Friseurmobil Kasse'),
      kv('Letzte Sicherung', st.lastUpload ? dDate(st.lastUpload) + ' ' + dTime(st.lastUpload) : 'noch keine'), kv('Ungesicherte Änderungen', st.dirty ? 'ja – werden nachgeladen' : 'nein'), (st.closePending || []).length ? kv('Tagesabschluss-Sicherung', 'vorgemerkt: ' + st.closePending.join(', ')) : kv('Tagesabschluss-Sicherung', st.lastClosingBackup ? 'zuletzt ' + dDate(st.lastClosingBackup) + ' ' + dTime(st.lastClosingBackup) : 'noch keine'), st.lastError && kv('Letzter Fehler', st.lastError)),
    h('button', { class: 'btn block', onclick: async () => { const ok = await Cloud.sync(true); render(); toast(ok ? 'In Google Drive gesichert' : 'Sicherung fehlgeschlagen'); } }, 'Jetzt sichern'),
    h('button', { class: 'btn outline block', onclick: restore }, 'Aus Google Drive wiederherstellen'),
    hint('Nach jedem Verkauf, Storno und Tagesabschluss wird der aktuelle Stand automatisch hochgeladen, sobald das iPad online ist. Zusätzlich bleibt je Tag eine Kopie erhalten, und zu jedem Tagesabschluss gibt es eine eigene Datei „Tagesabschluss-Datum“. Eigene Bildschirmschoner-Motive sind nicht enthalten.'),
    h('button', { class: 'btn danger block', onclick: async () => { if (await confirmBox('Verbindung trennen?', 'Dieses iPad sichert dann nicht mehr in Google Drive. Die Dateien in Drive bleiben erhalten.', 'Trennen', true)) { await Cloud.disconnect(); render(); } } }, 'Verbindung trennen'));
}
