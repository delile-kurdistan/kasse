/* Friseurmobil Kasse – Motivation (1.9.8):
   Erfolgs-Animation nach jedem Verkauf und „Meine Woche“ im Profil.
   Wird vor team.js geladen; alle Hilfsfunktionen (startOfDay, staffScores …) werden erst beim Aufruf gebraucht. */
'use strict';

/* ---------- Meine Woche (Profil) ---------- */
function myWeekEl(p, recs, sc) {
  const mine = recs.filter((r) => r.staffId === p.id);
  const a = mondayOf(new Date()), todayIdx = (new Date().getDay() + 6) % 7;
  const dayStat = (d) => { const k = dISO(+d), rs = mine.filter((r) => dISO(bizTs(r)) === k); return { n: Math.max(0, rs.filter((r) => r.type === 'sale').length - rs.filter((r) => r.type === 'storno').length), rev: rs.reduce((t, r) => t + r.total, 0) }; };
  const days = WD.map((w, i) => Object.assign({ w, d: addDays(a, i) }, dayStat(addDays(a, i))));
  const prev = WD.map((w, i) => dayStat(addDays(a, i - 7)));
  const sum = (l, upto) => l.slice(0, upto).reduce((t, x) => ({ n: t.n + x.n, rev: t.rev + x.rev }), { n: 0, rev: 0 });
  const cur = sum(days, 7), prevSame = sum(prev, todayIdx + 1);
  const ms = S.shifts.filter((x) => x.staffId === p.id && x.day >= dISO(+a) && x.day < dISO(+addDays(a, 7))).reduce((t, x) => t + shiftMs(x), 0);
  const top = Math.max(1, ...days.map((x) => x.n));
  const best = days.reduce((b, x) => (x.n > b.n ? x : b), { n: 0 });
  const diff = cur.n - prevSame.n;
  const step = starStep(), inStep = sc.auto >= 5 ? step : sc.count % step;
  const kpi = (l, v) => h('div', { class: 'kpi' }, h('label', null, l), h('strong', null, v));
  const ranks = Object.values(staffScores(recs)).sort((x, y) => (x.rank || 99) - (y.rank || 99));
  return h('div', null,
    h('div', { class: 'sect-title' }, 'MEINE WOCHE · KW ' + kwOf(new Date())),
    h('div', { class: 'card pad' },
      h('div', { class: 'kpis four' }, kpi('Kunden', String(cur.n)), kpi('Umsatz', fmt(cur.rev)), kpi('Ø pro Kunde', cur.n ? fmt(Math.round(cur.rev / cur.n)) : '–'), kpi('Stunden', hm(ms))),
      h('div', { class: 'wk-bars' }, days.map((x, i) => h('div', { class: 'wk-col' + (i === todayIdx ? ' today' : '') + (i > todayIdx ? ' future' : '') },
        h('span', { class: 'wk-n' }, x.n ? String(x.n) : ''), h('i', { style: { height: (x.n ? Math.max(6, Math.round(90 * x.n / top)) : 2) + 'px' } }), h('span', { class: 'wk-l' }, x.w.slice(0, 2))))),
      h('p', { class: 'wk-note' },
        diff > 0 ? '▲ ' + diff + ' Kunden mehr als letzte Woche bis ' + WD[todayIdx] + '. Weiter so!'
          : diff < 0 ? 'Letzte Woche waren es bis ' + WD[todayIdx] + ' ' + prevSame.n + ' Kunden. Da geht noch was!'
            : cur.n ? 'Genau so viele Kunden wie letzte Woche bis ' + WD[todayIdx] + '.' : 'Diese Woche noch keine Kunden. Der erste kommt bestimmt gleich!',
        best.n ? h('span', null, ' Bester Tag: ' + best.w + ' mit ' + best.n + ' Kunden.') : null)),
    h('div', { class: 'sect-title' }, 'MEINE STERNE'),
    h('div', { class: 'card pad' },
      h('div', { class: 'star-row' }, sc.stars ? h('span', { class: 'stars big' }, starsText(sc.stars)) : h('span', { class: 'muted' }, 'Noch kein Stern'),
        h('span', { class: 'muted' }, sc.count + ' Kunden im ' + monthName())),
      sc.auto < 5 ? [h('div', { class: 'progress' }, h('i', { style: { width: Math.round(100 * inStep / step) + '%' } })),
        h('p', { class: 'wk-note' }, 'Noch ' + sc.next + (sc.next === 1 ? ' Kunde' : ' Kunden') + ' bis zum ' + (sc.auto + 1) + '. Stern.')]
        : h('p', { class: 'wk-note' }, 'Alle 5 Sterne verdient. Ganz stark!')),
    hint('Je ' + step + ' Kunden im Monat gibt es einen Stern, höchstens 5. Gezählt wird vom 1. bis zum letzten Tag des Monats, am 1. geht es für alle wieder bei null los.'),
    S.staff.length > 1 ? [h('div', { class: 'sect-title' }, 'RANGLISTE · ' + monthName().toUpperCase()),
      h('div', { class: 'card' }, ranks.map((x) => { const q = S.staff.find((y) => y.id === x.id) || {}; return h('div', { class: 'row' + (x.id === p.id ? ' me' : '') },
        h('span', { class: 'rk' }, x.rank ? (x.rank <= 3 ? ['🥇', '🥈', '🥉'][x.rank - 1] : x.rank + '.') : '–'), avatarEl(q, 'sm'), h('span', { class: 'grow' }, q.name || ''),
        h('span', { class: 'stars' }, starsText(x.stars)), h('span', { class: 'muted rk-n' }, x.count + (x.count === 1 ? ' Kunde' : ' Kunden'))); }))] : null);
}

/* ---------- Erfolgs-Animation nach jedem Verkauf ---------- */
const CHEERS = {
  korb: ['Swish! Nichts als Netz.', 'Treffer! Der Nächste kann kommen.', 'Und der ist drin!', 'Slam Dunk!'],
  jackpot: ['Jackpot! So läuft das.', 'Volltreffer, Kasse klingelt.', 'Dreimal die Sieben!', 'Hauptgewinn!'],
  alle: ['Läuft bei dir!', 'Sauber abgeliefert.', 'Fresh Cut, fresh Cash.', 'Das sitzt wie ein frischer Fade.', 'Kunde happy, Kasse happy.',
    'Champions League!', 'Schnipp, schnapp, Erfolg.', 'Wieder einer mit Style rausgegangen.', 'Boom! Das war stark.', 'Next Level.', 'Ganz großes Kino.', 'Mit Stil abkassiert.']
};
let lastCheer = '', lastKind = '';
async function celebrate(rec) {
  try {
    if (!rec || (S.ops && S.ops.celebrate === false && !rec.demoShow) || rec.type !== 'sale' || !(rec.total > 0)) return;
    if (document.querySelector('.celebrate')) return;
    const kinds = ['korb', 'jackpot', 'konfetti']; let kind; do { kind = kinds[Math.floor(Math.random() * kinds.length)]; } while (kind === lastKind); lastKind = kind;
    const pool = (CHEERS[kind] || []).concat(CHEERS.alle); let cheer; do { cheer = pool[Math.floor(Math.random() * pool.length)]; } while (cheer === lastCheer && pool.length > 1); lastCheer = cheer;
    const name = (rec.staff || '').split(' ')[0];
    let sub = '';
    if (rec.staffId && !rec.demoShow) {
      const recs = await DB.all('receipts'), today = dISO(Date.now());
      const mine = recs.filter((r) => r.staffId === rec.staffId && dISO(bizTs(r)) === today);
      const n = mine.filter((r) => r.type === 'sale').length - mine.filter((r) => r.type === 'storno').length;
      const sc = staffScores(recs)[rec.staffId], step = starStep();
      if (sc && sc.count > 0 && sc.count % step === 0 && sc.count / step <= 5) sub = 'Neuer Stern verdient! ' + starsText(sc.auto);
      else sub = 'Kunde Nr. ' + Math.max(1, n) + ' heute' + (sc && sc.auto < 5 ? ' · noch ' + sc.next + ' bis zum nächsten Stern' : '');
    } else if (rec.demoShow) sub = 'Kunde Nr. 5 heute · noch 3 bis zum nächsten Stern';
    let stage;
    if (kind === 'korb') {
      stage = h('div', { class: 'cb-stage korb' },
        h('div', { class: 'cb-hoop' }, h('div', { class: 'cb-board' }), h('div', { class: 'cb-rim' }), h('div', { class: 'cb-net' })),
        h('div', { class: 'cb-ballx' }, h('div', { class: 'cb-bally' }, h('div', { class: 'cb-ball' }))));
    } else if (kind === 'jackpot') {
      const sym = ['🍒', '💈', '✂️', '💰', '⭐', '🍋', '💈', '✂️', '7'];
      stage = h('div', { class: 'cb-stage jackpot' }, h('div', { class: 'cb-slot' }, [0, 1, 2].map((k) => h('div', { class: 'cb-reel' }, h('div', { class: 'cb-strip', style: { animationDelay: (k * 0.25) + 's' } }, sym.map((x) => h('span', null, x)))))),
        h('div', { class: 'cb-jp' }, 'JACKPOT'));
    } else {
      const cols = ['#ff3b30', '#ffcc00', '#34c759', '#0a84ff', '#af52de', '#ff9500', '#c8f000'];
      stage = h('div', { class: 'cb-stage konfetti' }, Array.from({ length: 46 }, (_, k) => h('i', { style: { left: (Math.random() * 100) + '%', background: cols[k % cols.length], animationDelay: (Math.random() * 0.5) + 's', animationDuration: (1.6 + Math.random() * 1.1) + 's', transform: 'rotate(' + Math.round(Math.random() * 360) + 'deg)' } })),
        h('div', { class: 'cb-amt' }, '+' + fmt(rec.total)));
    }
    const el = h('div', { class: 'celebrate', onclick: () => el.remove() }, stage,
      h('div', { class: 'cb-text' }, h('strong', null, cheer), name ? h('span', null, 'Stark, ' + name + '!') : null, sub ? h('small', null, sub) : null));
    document.body.append(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 2700);
  } catch (e) { console.warn('Animation', e); }
}
