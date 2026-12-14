/* Geräte-Abgleich – Friseurmobil Kasse
   Alle Geräte (iPad, Laptop …) zeigen denselben Stand: Produkte, Preise, Rabatte, Belege, Abschlüsse,
   Mitarbeiter, Design und alle Einstellungen. Jedes Gerät arbeitet weiter offline mit seiner eigenen
   Datenbank; sobald Internet da ist, werden Änderungen über den Vermittlungsdienst ausgetauscht.

   Sicherheitsregeln:
   - Die HAUPTKASSE (das iPad) legt den Abgleich an und lädt ihren kompletten Stand hoch. Vorher wird
     eine Sicherung in Google Drive abgelegt.
   - Ein weiteres Gerät übernimmt beim Koppeln den Stand der Hauptkasse. Sein eigener (leerer) Stand
     wird dabei NIE hochgeladen und kann die Hauptkasse also nicht überschreiben.
   - Danach wird nur hochgeladen, was auf einem Gerät tatsächlich geändert wurde.
   - Belege und Abschlüsse werden im Abgleich nie gelöscht und nie durch einen anderen Beleg ersetzt.
     Haben zwei Geräte ohne Internet dieselbe Belegnummer vergeben, bekommt der spätere eine neue Nummer.
   - Jede überschriebene Fassung bleibt auf dem Server im Verlauf erhalten. */
'use strict';
const Sync = (() => {
  let st = { on: false, role: '', pushed: 0, cursor: 0, lastSync: 0, lastError: '', deferred: [] };
  let busy = false, timer = 0, loaded = false, refreshWanted = false;
  const save = () => DB.setSetting('sync', st);
  const call = (route, body) => Cloud.call(route, body);
  const isMember = () => !!st.on && st.role === 'member';
  const isMain = () => !!st.on && st.role === 'main';
  const keyOf = (store, v) => (store === 'settings' ? v.key : v.id);

  async function load() {
    if (loaded || DB.demo) return;
    loaded = true;
    st = Object.assign(st, await DB.getSetting('sync', {}));
    if (!Array.isArray(st.deferred)) st.deferred = [];
    DB.syncSetClock(st.pushed);
    DB.onSync = () => soon(2500);
    DB.blockReplace = () => (isMember() ? 'Auf diesem Gerät nicht möglich, weil es den Stand der Hauptkasse übernimmt. Bitte an der Hauptkasse (iPad) wiederherstellen.' : '');
    if (st.on) soon(1500);
  }
  function soon(ms) { if (!st.on || DB.demo) return; clearTimeout(timer); timer = setTimeout(run, ms || 2500); }

  /* Datensätze in Pakete von höchstens ~1,5 MB / 200 Stück aufteilen und hochladen. */
  async function upload(rows) {
    const conflicts = [];
    let pack = [], size = 0;
    const send = async () => { if (!pack.length) return; const j = await call('sync-push', { rows: pack }); (j.conflicts || []).forEach((c) => conflicts.push(c)); pack = []; size = 0; };
    for (const r of rows) {
      const n = JSON.stringify(r).length;
      if (pack.length && (size + n > 1.5e6 || pack.length >= 200)) await send();
      pack.push(r); size += n;
    }
    await send();
    return conflicts;
  }
  function changedRows(data, all) {
    const rows = [];
    for (const s of DB.STORES) for (const v of data[s]) {
      const k = keyOf(s, v);
      if (k == null || DB.isLocal(s, k)) continue;
      if (all || (!v._p && (v._t || 0) > st.pushed)) { const c = Object.assign({}, v); delete c._p; rows.push({ store: s, key: String(k), value: c }); }
    }
    if (!all) {
      const dels = ((data.settings.find((x) => x.key === '~del') || {}).value) || [];
      for (const x of dels) if (x.t > st.pushed) rows.push({ store: x.s, key: String(x.k), deleted: true });
    }
    return rows;
  }

  async function push() {
    const { t0, data } = await DB.syncScan();
    const rows = changedRows(data, false);
    if (rows.length) {
      const conflicts = await upload(rows);
      for (const c of conflicts) {
        if (c.store === 'receipts') { const r = await DB.syncRenumber(Number(c.key)); if (r) toast('Beleg ' + r.nr + ': Nummer wegen Doppelvergabe angepasst'); }
        else st.lastError = 'Konflikt bei ' + c.store + ' ' + c.key;
      }
    }
    st.pushed = Math.max(st.pushed, t0);
    return rows.length;
  }

  /* Entscheidet, ob ein Datensatz vom Server den lokalen ersetzt. */
  function decide(r, local) {
    if (!local) return !r.deleted;
    const unpushed = !local._p && (local._t || 0) > st.pushed;
    if (r.store === 'settings' && (r.key === 'receiptSeq' || r.key === 'closingSeq')) {
      // Zähler nie zurückdrehen: es gilt immer die höhere Nummer
      return r.value && Number(r.value.value) > Number(local.value) ? true : false;
    }
    if ((r.store === 'receipts' || r.store === 'closings') && r.value && r.value.ts !== local.ts) {
      if (unpushed) { st.deferred.push(r); return false; } // anderer Beleg mit gleicher Nummer: erst eigenen umnummerieren
      return true;
    }
    return !unpushed; // eigene, noch nicht hochgeladene Änderung hat Vorrang und wird gleich hochgeladen
  }

  async function pull() {
    let n = 0, more = true;
    const me = Cloud.state().deviceId;
    while (more) {
      const j = await call('sync-pull', { since: st.cursor });
      const rows = (j.rows || []).filter((r) => r.device_id !== me);
      n += await DB.syncApply(rows, decide);
      if (j.rows && j.rows.length) st.cursor = Math.max(st.cursor, ...j.rows.map((r) => Number(r.seq)));
      more = !!j.more;
      await save();
    }
    return n;
  }

  async function run() {
    if (!st.on || busy || DB.demo) return false;
    if (!navigator.onLine) return false;
    busy = true;
    let ok = true;
    try {
      st.lastError = '';
      await push();
      if (st.deferred.length) { const d = st.deferred; st.deferred = []; const n = await DB.syncApply(d, decide); if (n) refreshWanted = true; }
      const n = await pull();
      if (n) { refreshWanted = true; if (isMain()) Cloud.dirty(); }
      st.lastSync = Date.now();
    } catch (e) { st.lastError = String(e.message || e); ok = false; }
    busy = false;
    await save();
    if (st.deferred.length) soon(3000);
    if (refreshWanted) await refresh();
    return ok;
  }

  /* Bildschirm mit den neuen Daten auffrischen – aber nie mitten in einer Eingabe oder einem Dialog. */
  async function refresh() {
    const a = document.activeElement;
    if ($('#modals').children.length || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) { setTimeout(refresh, 3000); return; }
    refreshWanted = false;
    try { await loadState(); await render(); } catch (e) { console.warn(e); }
  }

  /* ---------- Einrichtung ---------- */
  async function status() { return call('sync-status'); }

  /* Dieses Gerät (iPad) wird Hauptkasse: kompletter Stand wird hochgeladen. Nichts wird lokal verändert. */
  async function found(progress) {
    progress('Sicherung in Google Drive …');
    const pre = await Cloud.snapshot('vor-Abgleich');
    if (!pre) throw new Error('Die Sicherung in Google Drive vor dem Abgleich ist fehlgeschlagen. Es wurde nichts verändert.');
    progress('Abgleich wird angelegt …');
    await call('sync-found');
    const { t0, data } = await DB.syncScan();
    const rows = changedRows(data, true);
    progress('Lade ' + rows.length + ' Datensätze hoch …');
    const conflicts = await upload(rows);
    if (conflicts.length) throw new Error('Unerwarteter Konflikt beim Hochladen (' + conflicts.length + ').');
    await call('sync-ready');
    Object.assign(st, { on: true, role: 'main', pushed: t0, cursor: 0, lastSync: Date.now(), lastError: '', deferred: [] });
    DB.syncSetClock(t0);
    await save();
    soon(500);
    return rows.length;
  }

  /* Weiteres Gerät: übernimmt den kompletten Stand der Hauptkasse. */
  async function join(code, progress) {
    if (code) {
      progress('Gerät wird gekoppelt …');
      await call('pair-join', { code });
      await Cloud.check();
    }
    const s = await status();
    if (!s.group || !s.group.ready) throw new Error('An der Hauptkasse ist der Geräte-Abgleich noch nicht eingerichtet.');
    if (s.isMain) throw new Error('Dieses Gerät ist selbst die Hauptkasse.');
    const local = await DB.all('receipts');
    if (local.length) {
      progress('Sichere die bisherigen Daten dieses Geräts in Google Drive …');
      if (!await Cloud.snapshot('Geraet-' + Cloud.state().deviceId.slice(0, 6) + '-vor-Kopplung')) throw new Error('Die Sicherung dieses Geräts ist fehlgeschlagen. Es wurde nichts verändert.');
    }
    progress('Hole den Stand der Hauptkasse …');
    const rows = [];
    let cursor = 0, more = true;
    while (more) {
      const j = await call('sync-pull', { since: cursor });
      (j.rows || []).forEach((r) => rows.push(r));
      if (j.rows && j.rows.length) cursor = Math.max(cursor, ...j.rows.map((r) => Number(r.seq)));
      more = !!j.more;
      progress('Hole den Stand der Hauptkasse … ' + rows.length);
    }
    if (!rows.some((r) => r.store === 'settings' && r.key === 'seeded' && !r.deleted)) throw new Error('Der Stand der Hauptkasse ist unvollständig. Es wurde nichts verändert.');
    progress('Übernehme ' + rows.length + ' Datensätze …');
    await DB.syncAdopt(rows);
    const now = Date.now();
    Object.assign(st, { on: true, role: 'member', pushed: now, cursor, lastSync: now, lastError: '', deferred: [] });
    DB.syncSetClock(now);
    await save();
    return rows.length;
  }
  async function pairCode() { return call('pair-create'); }

  function warnings() {
    if (!st.on || DB.demo) return [];
    if (st.lastError && Date.now() - (st.lastSync || 0) > 30 * 60e3) return ['Geräte-Abgleich gestört: ' + st.lastError + '. Die Daten bleiben auf diesem Gerät gespeichert und werden nachgereicht.'];
    return [];
  }

  window.addEventListener('online', () => soon(500));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) soon(300); });
  setInterval(() => { if (!document.hidden) run(); }, 20000);
  return { load, run, status, found, join, pairCode, warnings, isMember, isMain, state: () => st };
})();

/* ---------- Einstellungsseite „Geräte-Abgleich" ---------- */
async function syncSettingsEl() {
  const kv = (a, b) => h('div', { class: 'row' }, h('span', { class: 'grow' }, a), h('span', { class: 'muted' }, b));
  if (DB.demo) return h('div', null, h('div', { class: 'card pad center' }, h('p', null, 'Im Übungsmodus ist der Geräte-Abgleich ausgeschaltet.')));
  if (!Cloud.ready()) return h('div', null, h('div', { class: 'card pad center' }, h('p', null, 'Der Vermittlungsdienst ist nicht eingerichtet.')));
  const st = Sync.state();
  /* Fortschritt während Einrichtung */
  const busyBox = () => {
    const txt = h('p', null, 'Bitte warten …');
    const close = modal(h('div', { class: 'alert' }, h('h3', null, 'Geräte-Abgleich'), txt), { size: 'small', dismiss: false });
    return { set: (t) => { txt.textContent = t; }, close };
  };

  if (st.on) {
    const showCode = async () => {
      let j; try { j = await Sync.pairCode(); } catch (e) { return info('Nicht möglich', String(e.message || e)); }
      info('Kopplungscode: ' + j.code, 'Auf dem neuen Gerät die Kasse öffnen: Administration › Einstellungen › Geräte-Abgleich › „Mit Kopplungscode verbinden“ und diesen Code eingeben.\n\nDer Code gilt ' + j.minutes + ' Minuten und nur einmal.');
    };
    return h('div', null,
      h('div', { class: 'card' },
        kv('Status', 'eingeschaltet'),
        kv('Dieses Gerät', st.role === 'main' ? 'Hauptkasse' : 'weiteres Gerät (übernimmt den Stand der Hauptkasse)'),
        kv('Letzter Abgleich', st.lastSync ? dDate(st.lastSync) + ' ' + dTime(st.lastSync) : '–'),
        st.lastError && kv('Letzter Fehler', st.lastError)),
      h('button', { class: 'btn block', onclick: async () => { const ok = await Sync.run(); render(); toast(ok ? 'Abgeglichen' : (navigator.onLine ? 'Abgleich fehlgeschlagen' : 'Kein Internet – wird nachgeholt')); } }, 'Jetzt abgleichen'),
      st.role === 'main' && h('button', { class: 'btn outline block', onclick: showCode }, 'Weiteres Gerät koppeln (Code anzeigen)'),
      hint('Jede Änderung (Verkäufe, Stornos, Tagesabschlüsse, Produkte, Preise, Rabatte, Mitarbeiter, Design, Einstellungen) wird automatisch an alle gekoppelten Geräte verteilt, sobald Internet da ist. Ohne Internet arbeitet jedes Gerät normal weiter und holt den Abgleich später nach. Tagesabschlüsse und das Wiederherstellen von Sicherungen gehen nur an der Hauptkasse. Ein eigenes Bildschirmschoner-Video bleibt auf dem jeweiligen Gerät.'));
  }

  const cl = await Cloud.check();
  let s = null, err = '';
  if (cl.connected) { try { s = await Sync.status(); } catch (e) { err = String(e.message || e); } }

  const doFound = async () => {
    const recs = await DB.all('receipts');
    if (!await confirmBox('Dieses Gerät als Hauptkasse festlegen?', 'Der komplette Stand dieses Geräts (' + recs.length + ' Belege, ' + S.products.length + ' Produkte, Mitarbeiter, Design und alle Einstellungen) wird zur Grundlage für alle weiteren Geräte.\n\nAuf diesem Gerät wird dabei nichts gelöscht oder verändert. Vorher wird automatisch eine Sicherung in Google Drive abgelegt.', 'Als Hauptkasse festlegen')) return;
    const b = busyBox();
    try { const n = await Sync.found(b.set); b.close(); await info('Fertig', 'Hauptkasse eingerichtet. ' + n + ' Datensätze sind im Abgleich.\n\nJetzt kannst du weitere Geräte koppeln.'); render(); }
    catch (e) { b.close(); info('Einrichtung nicht abgeschlossen', String(e.message || e) + '\n\nDie Daten auf diesem Gerät sind unverändert.'); render(); }
  };
  const doJoin = async (code) => {
    const recs = await DB.all('receipts');
    if (!await confirmBox('Stand der Hauptkasse übernehmen?', 'Dieses Gerät bekommt den kompletten Stand der Hauptkasse (Verkäufe, Produkte, Preise, Mitarbeiter, Design, Einstellungen).' + (recs.length ? '\n\nDie ' + recs.length + ' Belege, die bisher nur auf DIESEM Gerät liegen, werden vorher in Google Drive gesichert und dann hier ersetzt.' : '') + '\n\nDie Hauptkasse selbst wird dabei nicht verändert.', 'Übernehmen')) return;
    const b = busyBox();
    try { const n = await Sync.join(code, b.set); b.close(); await loadState(); S.cart = newCart(); await info('Fertig', 'Dieses Gerät ist gekoppelt und hat ' + n + ' Datensätze von der Hauptkasse übernommen.'); await render(); Sync.run(); }
    catch (e) { b.close(); info('Kopplung nicht abgeschlossen', String(e.message || e)); render(); }
  };
  const withCode = async () => {
    const code = await promptText('Kopplungscode der Hauptkasse', '', 'z. B. ABCD-EFGH');
    if (code) doJoin(code);
  };

  const parts = [];
  if (err) parts.push(h('div', { class: 'card pad' }, h('p', null, 'Status nicht abrufbar: ' + err)));
  if (s && !s.group) {
    parts.push(h('div', { class: 'card pad center' }, h('p', null, 'Der Geräte-Abgleich ist noch nicht eingerichtet.'), h('p', { class: 'muted' }, 'Zuerst an der Hauptkasse (dem iPad im Laden) einrichten.')),
      h('button', { class: 'btn block', onclick: doFound }, 'Dieses Gerät als Hauptkasse festlegen'),
      hint('Nur am iPad im Laden tippen, auf dem die echten Daten liegen. Weitere Geräte werden danach mit einem Code gekoppelt.'));
  } else if (s && s.group && s.isMain) {
    parts.push(h('div', { class: 'card pad center' }, h('p', null, 'Die Einrichtung als Hauptkasse wurde unterbrochen.')), h('button', { class: 'btn block', onclick: doFound }, 'Einrichtung fortsetzen'));
  } else if (s && s.group) {
    parts.push(h('div', { class: 'card pad center' }, h('p', null, 'Eine Hauptkasse ist eingerichtet.')), h('button', { class: 'btn block', onclick: () => doJoin('') }, 'Stand der Hauptkasse übernehmen'));
  } else {
    parts.push(h('div', { class: 'card pad center' }, h('p', null, 'Dieses Gerät ist noch nicht gekoppelt.'), h('p', { class: 'muted' }, 'An der Hauptkasse unter Einstellungen › Geräte-Abgleich einen Kopplungscode anzeigen lassen.')),
      h('button', { class: 'btn block', onclick: withCode }, 'Mit Kopplungscode verbinden'));
  }
  if (s && s.group && !s.isMain) parts.push(h('button', { class: 'btn outline block', onclick: withCode }, 'Mit Kopplungscode verbinden'));
  return h('div', null, ...parts);
}
