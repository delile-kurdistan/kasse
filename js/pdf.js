/* Minimaler PDF-Erzeuger ohne Fremdbibliothek (A4, Helvetica, Text + Linien).
   Koordinaten: Punkt (1/72 Zoll), Ursprung oben links. */
'use strict';
const PDF = (() => {
  const W = 595.28, H = 841.89;
  // Zeichenbreiten Helvetica für ASCII 32..126 (in 1/1000 der Schriftgröße)
  const WIDTHS = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  const BASE = { 'ä': 'a', 'ö': 'o', 'ü': 'u', 'Ä': 'A', 'Ö': 'O', 'Ü': 'U', 'ß': 's', 'é': 'e', 'è': 'e', 'ç': 'c', 'Ç': 'C', 'ê': 'e', 'î': 'i', 'û': 'u', 'Ş': 'S', 'ş': 's' };
  const MAP = { '€': 0x80, '–': 0x96, '—': 0x97, '„': 0x84, '“': 0x93, '”': 0x94, '‚': 0x82, '‘': 0x91, '’': 0x92, '…': 0x85, '•': 0x95 };

  function code(ch) {
    if (MAP[ch] !== undefined) return MAP[ch];
    const c = ch.charCodeAt(0);
    if (c <= 255) return c;
    if (BASE[ch]) return BASE[ch].charCodeAt(0);
    return 63; // ?
  }
  function esc(s) {
    let o = '';
    for (const ch of String(s)) {
      const c = code(ch);
      if (c === 40 || c === 41 || c === 92) o += '\\' + String.fromCharCode(c);
      else if (c < 32 || c > 126) o += '\\' + c.toString(8).padStart(3, '0');
      else o += String.fromCharCode(c);
    }
    return o;
  }
  function textWidth(s, size, bold) {
    let w = 0;
    for (const ch of String(s)) {
      let c = ch.charCodeAt(0);
      if (ch === '€') { w += 556; continue; }
      if (BASE[ch]) c = BASE[ch].charCodeAt(0);
      w += (c >= 32 && c <= 126) ? WIDTHS[c - 32] : 556;
    }
    return w * size / 1000 * (bold ? 1.06 : 1);
  }
  const n = (v) => (Math.round(v * 100) / 100).toString();

  function create() {
    const pages = [[]];
    let cur = pages[0];
    const doc = {
      width: W, height: H,
      addPage() { cur = []; pages.push(cur); return doc; },
      pageCount() { return pages.length; },
      page(i) { cur = pages[i]; return doc; },
      textWidth,
      text(x, y, s, o) {
        o = o || {};
        const size = o.size || 10;
        let tx = x;
        if (o.align === 'right') tx = x - textWidth(s, size, o.bold);
        else if (o.align === 'center') tx = x - textWidth(s, size, o.bold) / 2;
        const g = o.gray != null ? o.gray : 0;
        cur.push(`BT /${o.bold ? 'F2' : 'F1'} ${n(size)} Tf ${n(g)} g ${n(tx)} ${n(H - y)} Td (${esc(s)}) Tj ET`);
        return doc;
      },
      line(x1, y1, x2, y2, o) {
        o = o || {};
        cur.push(`${n(o.width || 0.5)} w ${n(o.gray != null ? o.gray : 0.6)} G ${n(x1)} ${n(H - y1)} m ${n(x2)} ${n(H - y2)} l S`);
        return doc;
      },
      rect(x, y, w, h, gray) {
        cur.push(`${n(gray)} g ${n(x)} ${n(H - y - h)} ${n(w)} ${n(h)} re f`);
        return doc;
      },
      /* Liefert das fertige PDF als Blob. Die Datei enthält nur ASCII,
         deshalb entspricht die Zeichenlänge der Bytelänge. */
      blob() {
        const objs = [];
        const kids = [];
        objs[0] = null; // 1: Catalog
        objs[1] = null; // 2: Pages
        objs[2] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
        objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
        pages.forEach((ops, i) => {
          const stream = ops.join('\n');
          const pageNo = objs.length + 1;
          kids.push(pageNo + ' 0 R');
          objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(W)} ${n(H)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageNo + 1} 0 R >>`);
          objs.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
        });
        objs[0] = '<< /Type /Catalog /Pages 2 0 R >>';
        objs[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pages.length} >>`;
        let out = '%PDF-1.4\n';
        const offs = [];
        objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
        const xref = out.length;
        out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
        offs.forEach((o) => { out += String(o).padStart(10, '0') + ' 00000 n \n'; });
        out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
        return new Blob([out], { type: 'application/pdf' });
      }
    };
    return doc;
  }
  return { create, textWidth };
})();
