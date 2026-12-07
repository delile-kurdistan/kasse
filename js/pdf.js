/* Kleiner PDF-Erzeuger ohne Fremdbibliothek (A4, Helvetica).
   Kann: Text, Linien, farbige (abgerundete) Flächen, Ringsegmente für Diagramme, JPEG-Bilder.
   Koordinaten: Punkt (1/72 Zoll), Ursprung oben links. Die Datei enthält nur ASCII. */
'use strict';
const PDF = (() => {
  const W = 595.28, H = 841.89;
  // Zeichenbreiten Helvetica für ASCII 32..126 (in 1/1000 der Schriftgröße)
  const WIDTHS = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  const BASE = { 'ä': 'a', 'ö': 'o', 'ü': 'u', 'Ä': 'A', 'Ö': 'O', 'Ü': 'U', 'ß': 's', 'é': 'e', 'è': 'e', 'ç': 'c', 'Ç': 'C', 'ê': 'e', 'î': 'i', 'û': 'u', 'Ş': 'S', 'ş': 's', 'Ø': 'O', 'ø': 'o' };
  const MAP = { '€': 0x80, '–': 0x96, '—': 0x97, '„': 0x84, '“': 0x93, '”': 0x94, '‚': 0x82, '‘': 0x91, '’': 0x92, '…': 0x85, '•': 0x95 };

  function code(ch) {
    if (MAP[ch] !== undefined) return MAP[ch];
    const c = ch.charCodeAt(0);
    if (c <= 255) return c;
    if (BASE[ch]) return BASE[ch].charCodeAt(0);
    return 63;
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
      if (ch === '€' || ch === '–') { w += 556; continue; }
      if (ch === '…') { w += 1000; continue; }
      if (BASE[ch]) c = BASE[ch].charCodeAt(0);
      w += (c >= 32 && c <= 126) ? WIDTHS[c - 32] : 556;
    }
    return w * size / 1000 * (bold ? 1.06 : 1);
  }
  const n = (v) => (Math.round(v * 100) / 100).toString();
  /* Farbe: '#rrggbb' oder Grauwert 0..1 */
  function rgb(c) {
    if (typeof c === 'number') return [c, c, c];
    const h = String(c).replace('#', '');
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  }
  const fillOp = (c) => rgb(c).map(n).join(' ') + ' rg';
  const strokeOp = (c) => rgb(c).map(n).join(' ') + ' RG';

  function create() {
    const pages = [[]];
    const images = [];
    let cur = pages[0];
    const Y = (y) => H - y;
    /* Kreisbogen als Bezier-Stücke (Winkel im Bogenmaß, 0 = rechts, im Uhrzeigersinn auf dem Blatt) */
    function arc(cx, cy, r, a, b, move) {
      const parts = Math.max(1, Math.ceil(Math.abs(b - a) / (Math.PI / 2)));
      const d = (b - a) / parts;
      let out = '';
      for (let i = 0; i < parts; i++) {
        const a0 = a + i * d, a1 = a0 + d, k = 4 / 3 * Math.tan(d / 4);
        const p0 = [cx + r * Math.cos(a0), cy + r * Math.sin(a0)], p3 = [cx + r * Math.cos(a1), cy + r * Math.sin(a1)];
        const c1 = [p0[0] - k * r * Math.sin(a0), p0[1] + k * r * Math.cos(a0)], c2 = [p3[0] + k * r * Math.sin(a1), p3[1] - k * r * Math.cos(a1)];
        if (i === 0) out += `${n(p0[0])} ${n(Y(p0[1]))} ${move ? 'm' : 'l'} `;
        out += `${n(c1[0])} ${n(Y(c1[1]))} ${n(c2[0])} ${n(Y(c2[1]))} ${n(p3[0])} ${n(Y(p3[1]))} c `;
      }
      return out;
    }
    const doc = {
      width: W, height: H,
      addPage() { cur = []; pages.push(cur); return doc; },
      pageCount() { return pages.length; },
      page(i) { cur = pages[i]; return doc; },
      textWidth,
      /* Kürzt Text mit … auf eine Höchstbreite */
      fit(s, size, maxW, bold) {
        s = String(s);
        if (textWidth(s, size, bold) <= maxW) return s;
        while (s.length > 1 && textWidth(s + '…', size, bold) > maxW) s = s.slice(0, -1);
        return s.trimEnd() + '…';
      },
      text(x, y, s, o) {
        o = o || {};
        const size = o.size || 10;
        let tx = x;
        if (o.align === 'right') tx = x - textWidth(s, size, o.bold);
        else if (o.align === 'center') tx = x - textWidth(s, size, o.bold) / 2;
        const col = o.color != null ? o.color : (o.gray != null ? o.gray : 0);
        cur.push(`BT /${o.bold ? 'F2' : 'F1'} ${n(size)} Tf ${fillOp(col)} ${n(tx)} ${n(Y(y))} Td (${esc(s)}) Tj ET`);
        return doc;
      },
      line(x1, y1, x2, y2, o) {
        o = o || {};
        const col = o.color != null ? o.color : (o.gray != null ? o.gray : 0.6);
        cur.push(`${n(o.width || 0.5)} w ${strokeOp(col)} ${n(x1)} ${n(Y(y1))} m ${n(x2)} ${n(Y(y2))} l S`);
        return doc;
      },
      /* Fläche; radius rundet die Ecken ab */
      rect(x, y, w, h, color, radius) {
        if (w <= 0 || h <= 0) return doc;
        const r = Math.min(radius || 0, w / 2, h / 2);
        if (!r) { cur.push(`${fillOp(color)} ${n(x)} ${n(Y(y + h))} ${n(w)} ${n(h)} re f`); return doc; }
        const P = Math.PI;
        cur.push(fillOp(color) + ' ' + arc(x + w - r, y + r, r, -P / 2, 0, true) + arc(x + w - r, y + h - r, r, 0, P / 2) + arc(x + r, y + h - r, r, P / 2, P) + arc(x + r, y + r, r, P, 1.5 * P) + 'h f');
        return doc;
      },
      /* Ringsegment für Kreisdiagramme: Winkel im Bogenmaß, Start oben = -PI/2 */
      ring(cx, cy, rOuter, rInner, a0, a1, color) {
        if (a1 - a0 <= 0) return doc;
        cur.push(fillOp(color) + ' ' + arc(cx, cy, rOuter, a0, a1, true) + arc(cx, cy, rInner, a1, a0) + 'h f');
        return doc;
      },
      /* JPEG-Bild: bytes = Uint8Array einer JPEG-Datei, pw/ph = Pixelmaße */
      image(x, y, w, h, bytes, pw, ph) {
        let hex = '';
        for (let i = 0; i < bytes.length; i++) hex += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
        images.push({ hex: hex + '>', pw, ph });
        cur.push(`q ${n(w)} 0 0 ${n(h)} ${n(x)} ${n(Y(y + h))} cm /Im${images.length} Do Q`);
        return doc;
      },
      blob() {
        const objs = [];
        const kids = [];
        objs[0] = null; objs[1] = null;
        objs[2] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
        objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
        let xo = '';
        images.forEach((im, i) => {
          objs.push(`<< /Type /XObject /Subtype /Image /Width ${im.pw} /Height ${im.ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${im.hex.length} >>\nstream\n${im.hex}\nendstream`);
          xo += `/Im${i + 1} ${objs.length} 0 R `;
        });
        pages.forEach((ops) => {
          const stream = ops.join('\n');
          const pageNo = objs.length + 1;
          kids.push(pageNo + ' 0 R');
          objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(W)} ${n(H)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xo ? ' /XObject << ' + xo + '>>' : ''} >> /Contents ${pageNo + 1} 0 R >>`);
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
