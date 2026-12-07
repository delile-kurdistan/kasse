/* Datenhaltung in IndexedDB – Friseurmobil Kasse */
'use strict';
const DB = (() => {
  const NAME = 'friseurmobil-kasse';
  const VERSION = 1;
  const STORES = ['products', 'discounts', 'receipts', 'closings', 'settings'];
  let dbp = null;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(NAME, VERSION);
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
    return dbp;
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
  async function put(store, val) { const d = await open(); const tx = d.transaction(store, 'readwrite'); tx.objectStore(store).put(val); return done(tx); }
  async function del(store, key) { const d = await open(); const tx = d.transaction(store, 'readwrite'); tx.objectStore(store).delete(key); return done(tx); }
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
      rec.nr = new Date(rec.ts).getFullYear() + '-' + n;
      tx.objectStore('receipts').put(rec);
    };
    await done(tx);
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
    return done(tx);
  }

  return { open, all, get, put, del, byIndex, getSetting, setSetting, addReceipt, closeDay, exportAll, replaceAll, STORES };
})();
