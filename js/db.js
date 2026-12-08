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
  const QUIET = ['cloud', 'lastBackup', 'idleMedia'];
  const api = { onChange: null };
  const changed = (store, key) => { if (store === 'settings' && QUIET.includes(key)) return; if (api.onChange) { try { api.onChange(store, key); } catch (e) { /* egal */ } } };

  function open() { return dbp || (dbp = openDb(NAME)); }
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
      r.onsuccess = () => res(r.result);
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
  async function put(store, val) { const d = await open(); const tx = d.transaction(store, 'readwrite'); tx.objectStore(store).put(val); await done(tx); changed(store, val && val.key); }
  async function del(store, key) { const d = await open(); const tx = d.transaction(store, 'readwrite'); tx.objectStore(store).delete(key); await done(tx); changed(store, key); }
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
      st.put({ key: 'receiptSeq', value: n });
      rec.id = n;
      rec.nr = (demo ? 'ÜB-' : '') + new Date(rec.ts).getFullYear() + '-' + n;
      if (demo) rec.demo = true;
      tx.objectStore('receipts').put(rec);
    };
    await done(tx);
    changed('receipts');
    return rec;
  }

  /* Tagesabschluss: Abschluss anlegen und alle offenen Belege zuordnen – atomar. */
  async function closeDay(build) {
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
        const recs = q.result;
        closing = build(n, recs);
        if (!closing) { tx.abort(); return; }
        st.put({ key: 'closingSeq', value: n });
        tx.objectStore('closings').put(closing);
        for (const r of recs) { r.closingId = n; rs.put(r); }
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
    const d = await open();
    const tx = d.transaction(STORES, 'readwrite');
    for (const s of STORES) {
      const os = tx.objectStore(s);
      os.clear();
      for (const row of (data[s] || [])) os.put(row);
    }
    await done(tx);
    changed('all');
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

  return Object.assign(api, { demo, demoStart, demoStop, open, all, get, put, del, byIndex, getSetting, setSetting, addReceipt, closeDay, exportAll, replaceAll, STORES });
})();
