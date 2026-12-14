/* Datenhaltung in IndexedDB – Friseurmobil Kasse */
'use strict';
const DB = (() => {
  const REAL = 'friseurmobil-kasse', TRAIN = 'friseurmobil-kasse-uebung';
  /* Übungsmodus: eigene Datenbank, damit keine Übungsbuchung die echten Daten berührt. */
  const demo = (() => { try { return localStorage.getItem('fmDemo') === '1'; } catch (e) { return false; } })();
  const NAME = demo ? TRAIN : REAL;
  const VERSION = 1;
  const STORES = ['products', 'discounts', 'receipts', 'closings', 'settings'];
  let dbp = null;
  /* Meldet jede Änderung an den Daten (für die automatische Cloud-Sicherung). */
  const QUIET = ['cloud', 'lastBackup', 'idleMedia', 'sync', '~del'];
  /* Geräte-Abgleich: diese Einstellungen gehören nur zu diesem Gerät und werden nie abgeglichen. */
  const LOCAL = ['cloud', 'lastBackup', 'idleMedia', 'sync', '~del'];
  const isLocal = (store, key) => store === 'settings' && (LOCAL.includes(key) || String(key).startsWith('~'));
  const api = { onChange: null, onSync: null, blockReplace: null };
  const changed = (store, key) => {
    if (!(store === 'settings' && QUIET.includes(key)) && api.onChange) { try { api.onChange(store, key); } catch (e) { /* egal */ } }
    if (!isLocal(store, key) && api.onSync) { try { api.onSync(store, key); } catch (e) { /* egal */ } }
  };
  /* Jede Änderung bekommt einen fortlaufenden Zeitstempel (_t). Daran erkennt der Geräte-Abgleich,
     was seit dem letzten Hochladen neu ist. _p markiert Datensätze, die von einem anderen Gerät kamen. */
  let clock = 0;
  const tick = () => (clock = Math.max(Date.now(), clock + 1));
  const stamp = (store, v) => { if (v && typeof v === 'object' && !isLocal(store, v.key)) { v._t = tick(); delete v._p; } return v; };

  /* Ältere iPads trennen die Datenbankverbindung manchmal, wenn die App lange im Hintergrund war
     („Connection to Indexed Database server lost“). Dann würde jedes Speichern scheitern.
     Deshalb wird die Verbindung vor jeder Benutzung kurz geprüft und bei Bedarf neu geöffnet. */
  async function open() {
    if (dbp) {
      try { const d = await dbp; d.transaction('settings'); return d; }
      catch (e) { console.warn('Datenbank neu verbinden', e); dbp = null; }
    }
    dbp = openDb(NAME);
    return dbp;
  }
  function openDb(name) {
    return new Promise((res, rej) => {
      const r = indexedDB.open(name, VERSION);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('products')) d.createObjectStore('products', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('discounts')) d.createObjectStore('discounts', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('receipts')) {
          const s = d.createObjectStore('receipts', { keyPath: 'id' });
          s.createIndex('closingId', 'closingId');
          s.createIndex('ts', 'ts');
        }
        if (!d.objectStoreNames.contains('closings')) d.createObjectStore('closings', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('settings')) d.createObjectStore('settings', { keyPath: 'key' });
      };
      r.onsuccess = () => { const d = r.result; d.onclose = () => { if (name === NAME) dbp = null; }; d.onversionchange = () => { d.close(); if (name === NAME) dbp = null; }; res(d); };
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('Datenbank ist blockiert'));
    });
  }

  function req(r) {
    return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  }
  function done(tx) {
    return new Promise((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error || new Error('Transaktion abgebrochen'));
    });
  }

  async function all(store) { const d = await open(); return req(d.transaction(store).objectStore(store).getAll()); }
  async function get(store, key) { const d = await open(); return req(d.transaction(store).objectStore(store).get(key)); }
  async function put(store, val) { const d = await open(); const tx = d.transaction(store, 'readwrite'); tx.objectStore(store).put(stamp(store, val)); await done(tx); changed(store, store === 'settings' ? val && val.key : val && val.id); }
  /* Löschen hinterlässt eine Löschmarke, damit der Abgleich das Löschen an die anderen Geräte weitergibt. */
  async function del(store, key) {
    const d = await open();
    const local = isLocal(store, key);
    const tx = d.transaction(local ? [store] : [store, 'settings'], 'readwrite');
    tx.objectStore(store).delete(key);
    if (!local) {
      const t = tick(), st = tx.objectStore('settings'), g = st.get('~del');
      g.onsuccess = () => { const list = ((g.result && g.result.value) || []).filter((x) => !(x.s === store && x.k === key)); list.push({ s: store, k: key, t }); st.put({ key: '~del', value: list }); };
    }
    await done(tx); changed(store, key);
  }
  async function byIndex(store, index, value) { const d = await open(); return req(d.transaction(store).objectStore(store).index(index).getAll(value)); }

  async function getSetting(key, fallback) { const r = await get('settings', key); return r ? r.value : fallback; }
  function setSetting(key, value) { return put('settings', { key, value }); }

  /* Beleg speichern: fortlaufende Nummer und Beleg in EINER Transaktion,
     damit keine Nummer doppelt oder lückenhaft vergeben wird. */
  async function addReceipt(rec) {
    const d = await open();
    const tx = d.transaction(['settings', 'receipts'], 'readwrite');
    const st = tx.objectStore('settings');
    const g = st.get('receiptSeq');
    g.onsuccess = () => {
      const n = ((g.result && g.result.value) || 0) + 1;
      st.put(stamp('settings', { key: 'receiptSeq', value: n }));
      rec.id = n;
      rec.nr = (demo ? 'ÜB-' : '') + new Date(rec.ts).getFullYear() + '-' + n;
      if (demo) rec.demo = true;
      tx.objectStore('receipts').put(stamp('receipts', rec));
    };
    await done(tx);
    changed('receipts', rec.id);
    return rec;
  }

  /* Tagesabschluss: Abschluss anlegen und die offenen Belege zuordnen – atomar.
     pick (optional) wählt aus den offenen Belegen die des abzuschließenden Tages aus. */
  async function closeDay(build, pick) {
    const d = await open();
    const tx = d.transaction(['settings', 'receipts', 'closings'], 'readwrite');
    const st = tx.objectStore('settings');
    const rs = tx.objectStore('receipts');
    let closing = null;
    const g = st.get('closingSeq');
    g.onsuccess = () => {
      const n = ((g.result && g.result.value) || 0) + 1;
      const q = rs.index('closingId').getAll(0);
      q.onsuccess = () => {
        const recs = pick ? pick(q.result) : q.result;
        closing = build(n, recs);
        if (!closing) { tx.abort(); return; }
        st.put(stamp('settings', { key: 'closingSeq', value: n }));
        tx.objectStore('closings').put(stamp('closings', closing));
        for (const r of recs) { r.closingId = n; rs.put(stamp('receipts', r)); }
      };
    };
    try { await done(tx); } catch (e) { if (!closing) return null; throw e; }
    changed('closings');
    return closing;
  }

  async function exportAll() {
    const data = {};
    for (const s of STORES) data[s] = await all(s);
    return data;
  }

  async function replaceAll(data) {
    if (api.blockReplace) { const why = api.blockReplace(); if (why) throw new Error(why); }
    const d = await open();
    const tx = d.transaction(STORES, 'readwrite');
    /* Gerätebezogene Einstellungen (Cloud-Zugang, Abgleich, Bildschirmschoner-Video) bleiben erhalten. */
    const g = tx.objectStore('settings').getAll();
    g.onsuccess = () => {
      const keep = g.result.filter((x) => isLocal('settings', x.key));
      for (const s of STORES) {
        const os = tx.objectStore(s);
        os.clear();
        for (const row of (data[s] || [])) if (!isLocal(s, row && row.key)) os.put(stamp(s, row));
      }
      for (const x of keep) tx.objectStore('settings').put(x);
    };
    await done(tx);
    changed('all');
  }

  /* ---- Geräte-Abgleich (wird von js/sync.js benutzt) ---- */
  /* Alle Datensätze in EINER Lesetransaktion holen. t0 ist der Zeitstempel beim Start:
     alles, was danach geändert wird, hat einen größeren Zeitstempel. */
  async function syncScan() {
    const d = await open();
    const tx = d.transaction(STORES);
    const t0 = clock = Math.max(Date.now(), clock + 1);
    const out = {};
    await Promise.all(STORES.map(async (s) => { out[s] = await req(tx.objectStore(s).getAll()); }));
    return { t0, data: out };
  }
  /* Vom Server geholte Datensätze übernehmen. decide(store, key, local) entscheidet je Datensatz,
     ob er übernommen wird (true) – lokale, noch nicht hochgeladene Änderungen bleiben so erhalten. */
  async function syncApply(rows, decide) {
    if (!rows.length) return 0;
    const d = await open();
    const tx = d.transaction(STORES, 'readwrite');
    let n = 0;
    for (const r of rows) {
      if (!STORES.includes(r.store) || isLocal(r.store, r.key)) continue;
      const os = tx.objectStore(r.store), k = parseKey(r.store, r.key);
      const g = os.get(k);
      g.onsuccess = () => {
        const v = decide(r, g.result);
        if (v === false) return;
        n++;
        if (r.deleted) os.delete(k);
        else { const val = v && v !== true ? v : r.value; val._p = 1; os.put(val); }
      };
    }
    await done(tx);
    return n;
  }
  /* Belege und Abschlüsse haben Zahlen als Schlüssel, alles andere Text. */
  function parseKey(store, key) { return (store === 'receipts' || store === 'closings') && /^\d+$/.test(String(key)) ? Number(key) : key; }
  /* Kompletten Datenbestand durch den Stand der Hauptkasse ersetzen (nur beim Koppeln eines neuen Geräts).
     Gerätebezogene Einstellungen (Cloud-Zugang, Abgleich, Bildschirmschoner-Video) bleiben. */
  async function syncAdopt(rows) {
    const d = await open();
    const tx = d.transaction(STORES, 'readwrite');
    const st = tx.objectStore('settings');
    const g = st.getAll();
    g.onsuccess = () => {
      const keep = g.result.filter((x) => isLocal('settings', x.key) && x.key !== '~del');
      for (const s of STORES) tx.objectStore(s).clear();
      for (const x of keep) st.put(x);
      for (const r of rows) if (!r.deleted && STORES.includes(r.store) && !isLocal(r.store, r.key) && r.value) { r.value._p = 1; tx.objectStore(r.store).put(r.value); }
    };
    await done(tx);
  }
  function syncSetClock(t) { clock = Math.max(clock, t || 0); }
  /* Beleg umnummerieren, wenn ein anderes Gerät dieselbe Nummer schon vergeben hat (nur beim Verkauf auf zwei Geräten ohne Internet). */
  async function syncRenumber(oldId) {
    const d = await open();
    const tx = d.transaction(['settings', 'receipts'], 'readwrite');
    const st = tx.objectStore('settings'), rs = tx.objectStore('receipts');
    let result = null;
    const g = st.get('receiptSeq');
    g.onsuccess = () => {
      const a = rs.getAll();
      a.onsuccess = () => {
        const all = a.result, rec = all.find((x) => x.id === oldId);
        if (!rec) return;
        const n = Math.max((g.result && g.result.value) || 0, ...all.map((x) => x.id)) + 1;
        st.put(stamp('settings', { key: 'receiptSeq', value: n }));
        const oldNr = rec.nr;
        rec.id = n; rec.nr = (rec.demo ? 'ÜB-' : '') + new Date(rec.ts).getFullYear() + '-' + n;
        rec.notes = (rec.notes || []).concat(['Nummer geändert (vorher ' + oldNr + '), weil ein anderes Gerät dieselbe Nummer vergeben hatte']);
        rs.delete(oldId);
        rs.put(stamp('receipts', rec));
        for (const x of all) {
          if (x === rec) continue;
          let ch = false;
          if (x.refId === oldId && x.ref === oldNr) { x.refId = n; x.ref = rec.nr; ch = true; }
          if (x.stornoBy === oldNr && rec.type === 'storno' && rec.refId === x.id) { x.stornoBy = rec.nr; ch = true; }
          if (ch) rs.put(stamp('receipts', x));
        }
        result = rec;
      };
    };
    await done(tx);
    return result;
  }

  /* Übungsmodus starten: Produkte, Rabatte, Mitarbeiter und Einstellungen aus der echten Kasse
     kopieren, Belege und Abschlüsse bleiben leer. Die echte Datenbank wird nur gelesen. */
  const SKIP = ['cloud', 'receiptSeq', 'closingSeq', 'parked', 'parkLog', 'shifts', 'lastBackup', 'tse'];
  async function demoStart() {
    const real = demo ? await openDb(REAL) : await open();
    const src = {};
    for (const s of ['products', 'discounts', 'settings']) src[s] = await req(real.transaction(s).objectStore(s).getAll());
    if (demo) real.close();
    const d = demo ? await open() : await openDb(TRAIN);
    const tx = d.transaction(STORES, 'readwrite');
    for (const s of STORES) tx.objectStore(s).clear();
    for (const s of ['products', 'discounts']) for (const row of src[s]) tx.objectStore(s).put(row);
    for (const row of src.settings) if (!SKIP.includes(row.key)) tx.objectStore('settings').put(row);
    await done(tx);
    if (!demo) d.close();
    localStorage.setItem('fmDemo', '1');
  }
  async function demoStop() {
    localStorage.removeItem('fmDemo');
    if (dbp) { try { (await dbp).close(); } catch (e) { /* egal */ } }
    await new Promise((res) => { const r = indexedDB.deleteDatabase(TRAIN); r.onsuccess = r.onerror = r.onblocked = () => res(); });
  }

  return Object.assign(api, { isLocal, syncScan, syncApply, syncAdopt, syncSetClock, syncRenumber, parseKey, demo, demoStart, demoStop, open, all, get, put, del, byIndex, getSetting, setSetting, addReceipt, closeDay, exportAll, replaceAll, STORES });
})();
