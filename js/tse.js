/* TSE-Schnittstelle (Technische Sicherheitseinrichtung) – VORBEREITET, NICHT ANGEBUNDEN.
 *
 * Die Kasse ruft bei jedem Verkauf genau diese Methoden auf:
 *
 *   const tx  = await TSE.provider().startTransaction(entwurf);
 *   ... Beleg wird gespeichert ...
 *   const sig = await TSE.provider().finishTransaction(tx, beleg);
 *   beleg.tse = sig;   // wird am Beleg gespeichert und auf dem Bon ausgegeben
 *
 * Um eine echte TSE anzubinden, muss nur die Klasse FiskalyTse (oder eine neue
 * Provider-Klasse) fertig programmiert und in den Einstellungen ausgewählt werden.
 * Der Rest der App bleibt unverändert.
 *
 * Erwartetes Ergebnis von finishTransaction():
 *   {
 *     provider:          'fiskaly',
 *     signed:            true,
 *     serial:            '…',   // Seriennummer der TSE
 *     txNumber:          123,   // Transaktionsnummer
 *     signatureCounter:  456,   // Signaturzähler
 *     signature:         '…',   // Prüfwert
 *     start:             Zeitstempel (ms),
 *     end:               Zeitstempel (ms),
 *     qr:                '…'    // optional: Inhalt für den QR-Code auf dem Bon
 *   }
 *
 * HINWEIS: Die Cloud-TSE von fiskaly braucht beim Signieren eine Internetverbindung
 * und Zugangsdaten (API-Key/Secret). Zugangsdaten gehören nicht in öffentlichen
 * Code auf GitHub Pages – üblich ist ein kleiner eigener Server dazwischen.
 * Endpunkte und Felder bitte der aktuellen fiskaly-Dokumentation entnehmen.
 */
'use strict';
const TSE = (() => {

  /* Platzhalter: keine TSE. Verkäufe werden gespeichert, aber NICHT signiert. */
  class NoTse {
    constructor() { this.id = 'none'; this.name = 'Keine TSE'; }
    async init() { return true; }
    async status() { return { ok: false, state: 'nicht_konfiguriert', text: 'Die TSE ist nicht konfiguriert' }; }
    async startTransaction() { return { provider: 'none', start: Date.now() }; }
    async finishTransaction(tx) {
      return { provider: 'none', signed: false, hint: 'Keine TSE angebunden', start: tx.start, end: Date.now() };
    }
    async cancelTransaction() { return true; }
    async exportData() { throw new Error('Keine TSE angebunden – kein TSE-Export möglich.'); }
  }

  /* Gerüst für fiskaly (Cloud-TSE). Noch OHNE echte Anbindung. */
  class FiskalyTse {
    constructor(cfg) {
      this.id = 'fiskaly';
      this.name = 'fiskaly Cloud-TSE';
      this.cfg = cfg || {}; // { baseUrl, tssId, clientId } – baseUrl = eigener Server, der die Zugangsdaten hält
      this.token = null;
    }
    configured() {
      const c = this.cfg;
      return !!(c.baseUrl && c.tssId && c.clientId);
    }
    async init() {
      // TODO: Anmeldung (Token holen), TSS-Status prüfen, Client registrieren.
      throw new Error('fiskaly-Anbindung ist noch nicht programmiert.');
    }
    async status() {
      if (!this.configured()) return { ok: false, state: 'unvollstaendig', text: 'fiskaly: Angaben unvollständig' };
      return { ok: false, state: 'nicht_implementiert', text: 'fiskaly: Angaben hinterlegt, Anbindung noch nicht programmiert' };
    }
    async startTransaction(/* entwurf */) {
      // TODO: Transaktion bei der TSS starten (Status ACTIVE) und deren Kennung zurückgeben.
      throw new Error('fiskaly-Anbindung ist noch nicht programmiert.');
    }
    async finishTransaction(/* tx, beleg */) {
      // TODO: Transaktion mit processType "Kassenbeleg-V1" und
      //       processData = TSE.processData(beleg) abschließen (Status FINISHED),
      //       Antwort in das oben beschriebene Ergebnisformat umsetzen.
      throw new Error('fiskaly-Anbindung ist noch nicht programmiert.');
    }
    async cancelTransaction(/* tx */) {
      // TODO: Transaktion abbrechen (Status CANCELLED).
      throw new Error('fiskaly-Anbindung ist noch nicht programmiert.');
    }
    async exportData(/* von, bis */) {
      // TODO: TAR-Export der TSE auslösen und herunterladen.
      throw new Error('fiskaly-Anbindung ist noch nicht programmiert.');
    }
  }

  /* processData im Format "Kassenbeleg-V1":
     Beleg^<19%>_<7%>_<10,7%>_<5,5%>_<0%>^<Betrag>:<Bar|Unbar>
     Bitte vor Echtbetrieb gegen die aktuelle Dokumentation prüfen. */
  function processData(beleg) {
    const byRate = { 19: 0, 7: 0, 10.7: 0, 5.5: 0, 0: 0 };
    for (const v of beleg.vatRows || []) if (byRate[v.rate] !== undefined) byRate[v.rate] += v.gross;
    const f = (c) => (c / 100).toFixed(2);
    const vat = [19, 7, 10.7, 5.5, 0].map((r) => f(byRate[r])).join('_');
    let bar = 0, unbar = 0;
    for (const p of beleg.payments || []) { if (p.method === 'Bar') bar += p.amount; else unbar += p.amount; }
    const pay = [];
    if (bar || !unbar) pay.push(f(bar) + ':Bar');
    if (unbar) pay.push(f(unbar) + ':Unbar');
    return 'Beleg^' + vat + '^' + pay.join('_');
  }

  let current = new NoTse();
  function configure(cfg) {
    cfg = cfg || {};
    current = cfg.provider === 'fiskaly' ? new FiskalyTse(cfg.fiskaly) : new NoTse();
    return current;
  }
  function provider() { return current; }

  return { configure, provider, processData, NoTse, FiskalyTse };
})();
