// Lyra Studio: yapay zekâyla uygulama/oyun, sunum (PowerPoint + PDF) ve PDF belge üretimi.
// Sunumlar tek bir tasarım motoruyla çizilir: arka plan katmanı (degrade, ışık, fotoğraf) + düzenlenebilir metinler.
// Önizleme ve PDF bu motorun tuvaliyle, PowerPoint ise aynı yerleşimle gerçek metin kutularıyla üretilir.
import { API, isApp, invoke, store, headers, HttpError, postJson } from './api.js';

let ctx = { toast: () => {}, chime: { play() {} }, tier: () => 0, spend: () => {} };
export function initStudio(c) { ctx = Object.assign(ctx, c); }

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ------------------------------------------------------------------ kütüphaneler (gerektiğinde yüklenir)
const libs = {};
function lib(name, file, global) {
  if (window[global]) return Promise.resolve(window[global]);
  if (!libs[name]) libs[name] = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = new URL('../vendor/' + file, import.meta.url).href;
    s.onload = () => res(window[global]); s.onerror = () => rej(new Error('Kütüphane yüklenemedi: ' + name));
    document.head.appendChild(s);
  });
  return libs[name];
}
const PptxLib = () => lib('pptx', 'pptxgen.bundle.js', 'PptxGenJS');
const PdfLib = () => lib('pdf', 'jspdf.umd.min.js', 'jspdf').then(x => x.jsPDF);

// ------------------------------------------------------------------ temalar
const THEMES = {
  obsidian: { name: 'Obsidyen Altın', bg: ['#0b0a10', '#16121f'], glow: '#e8c27a', glow2: '#6a5cff', ink: '#f6f1e6', dim: '#b8ad9a', accent: '#e8c27a', dark: true },
  aurora: { name: 'Aurora', bg: ['#060818', '#151245'], glow: '#4fd8ff', glow2: '#b45cff', ink: '#f2f4ff', dim: '#a9b2d6', accent: '#7fe3ff', dark: true },
  ocean: { name: 'Okyanus', bg: ['#04141f', '#0a3550'], glow: '#38d1c4', glow2: '#2b7bff', ink: '#effbff', dim: '#9fc4cf', accent: '#5ee0d2', dark: true },
  ember: { name: 'Kor', bg: ['#140806', '#3a1210'], glow: '#ff7a45', glow2: '#ffcf5a', ink: '#fff4ec', dim: '#d6b1a2', accent: '#ff9a5c', dark: true },
  ivory: { name: 'Fildişi', bg: ['#f7f3ea', '#ece4d4'], glow: '#c99a4a', glow2: '#8a6cff', ink: '#1d1a16', dim: '#6c6458', accent: '#a8741f', dark: false },
  arctic: { name: 'Kutup', bg: ['#f4f8fc', '#e3edf7'], glow: '#3c8dff', glow2: '#2cd4c2', ink: '#0f1a2a', dim: '#5a6b80', accent: '#2f6fe0', dark: false },
};
const W = 1920, H = 1080;
const FD = '"Outfit", "Segoe UI", sans-serif', FB = '"Manrope", "Segoe UI", sans-serif';
const PPT_FD = 'Segoe UI Semibold', PPT_FB = 'Segoe UI';
const TRANS = ['fade', 'push', 'wipe', 'cover', 'fade', 'split'];

// ------------------------------------------------------------------ görseller: Wikimedia Commons (lisanslı, kaynak yazılır)
const imgCache = new Map();
async function photo(q) {
  q = String(q || '').trim();
  if (!q) return null;
  if (imgCache.has(q)) return imgCache.get(q);
  const p = (async () => {
    const u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=1600&gsrsearch=' + encodeURIComponent(q + ' filetype:bitmap');
    const j = await (await fetch(u)).json();
    const pages = Object.values((j.query && j.query.pages) || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
    for (const pg of pages) {
      const ii = pg.imageinfo && pg.imageinfo[0];
      if (!ii || !ii.thumburl || ii.width < 900 || ii.width < ii.height * 0.9) continue; // yatay ve yeterince büyük
      const md = ii.extmetadata || {};
      const strip = v => String((v && v.value) || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      const lic = strip(md.LicenseShortName);
      if (!/cc|public domain|pd/i.test(lic)) continue;
      const blob = await (await fetch(ii.thumburl)).blob();
      const url = URL.createObjectURL(blob);
      const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
      return { img, credit: `Fotoğraf: ${strip(md.Artist).slice(0, 40) || 'Wikimedia'} · ${lic} · Wikimedia Commons` };
    }
    return null;
  })().catch(() => null);
  imgCache.set(q, p);
  return p;
}

// ------------------------------------------------------------------ çizim yardımcıları
function cover(g, img, x, y, w, h) {
  const r = Math.max(w / img.width, h / img.height);
  const iw = img.width * r, ih = img.height * r;
  g.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
}
function glow(g, x, y, r, color, a) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, hexA(color, a)); gr.addColorStop(1, hexA(color, 0));
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
}
function hexA(h, a) { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }

// Metin kutusu: hem tuvale hem PowerPoint'e aynı ölçüyle yazılır
function T(x, y, w, h, text, o = {}) { return Object.assign({ x, y, w, h, text, size: 40, font: 'body', color: null, bold: false, align: 'left', valign: 'top', spacing: 0, line: 1.25 }, o); }

// Her düzen: arka planı çizer, metin kutularını döndürür
async function layout(s, th, i, n) {
  const texts = [];
  let credit = '';
  const im = s.image ? await photo(s.image) : null;
  if (im) credit = im.credit;
  const bg = g => {
    const lg = g.createLinearGradient(0, 0, W, H);
    lg.addColorStop(0, th.bg[0]); lg.addColorStop(1, th.bg[1]);
    g.fillStyle = lg; g.fillRect(0, 0, W, H);
    glow(g, W * .82, H * .1, 900, th.glow2, th.dark ? .28 : .14);
    glow(g, W * .1, H * .95, 800, th.glow, th.dark ? .22 : .12);
    // ince çerçeve ve sayfa numarası çizgisi
    g.strokeStyle = hexA(th.accent, th.dark ? .18 : .25); g.lineWidth = 2;
    g.strokeRect(48, 48, W - 96, H - 96);
  };
  const L = s.layout || 'bullets';
  let draw = bg;
  if (L === 'cover' || L === 'closing') {
    draw = g => {
      bg(g);
      if (im) {
        g.save(); g.globalAlpha = th.dark ? .55 : .35; cover(g, im.img, 0, 0, W, H); g.restore();
        const sh = g.createLinearGradient(0, 0, W, 0);
        sh.addColorStop(0, hexA(th.bg[0], .96)); sh.addColorStop(.55, hexA(th.bg[0], .7)); sh.addColorStop(1, hexA(th.bg[0], .15));
        g.fillStyle = sh; g.fillRect(0, 0, W, H);
      }
      glow(g, 300, 380, 520, th.glow, .25);
      g.fillStyle = th.accent; g.fillRect(150, 300, 120, 6);
    };
    texts.push(T(150, 340, 1300, 330, s.title || '', { size: L === 'cover' ? 104 : 92, font: 'display', bold: true, line: 1.05 }));
    if (s.subtitle) texts.push(T(150, 690, 1200, 150, s.subtitle, { size: 40, color: th.dim, line: 1.3 }));
    if (s.kicker) texts.push(T(150, 230, 1000, 60, s.kicker.toUpperCase(), { size: 24, color: th.accent, spacing: 6, bold: true }));
  } else if (L === 'section') {
    draw = g => {
      bg(g);
      g.font = `700 420px ${FD}`; g.fillStyle = hexA(th.accent, th.dark ? .08 : .1); g.textAlign = 'right';
      g.fillText(String(s.number || i).padStart(2, '0'), W - 120, H - 140); g.textAlign = 'left';
      g.fillStyle = th.accent; g.fillRect(150, 470, 90, 6);
    };
    if (s.kicker) texts.push(T(150, 400, 1100, 60, s.kicker.toUpperCase(), { size: 24, color: th.accent, spacing: 6, bold: true }));
    texts.push(T(150, 500, 1300, 260, s.title || '', { size: 88, font: 'display', bold: true, line: 1.05 }));
  } else if (L === 'split' || (L === 'bullets' && im)) {
    draw = g => {
      bg(g);
      if (im) {
        g.save(); rr(g, 1060, 120, 740, 840, 36); g.clip(); cover(g, im.img, 1060, 120, 740, 840);
        const sh = g.createLinearGradient(0, 600, 0, 960); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.35)');
        g.fillStyle = sh; g.fillRect(1060, 120, 740, 840); g.restore();
        g.strokeStyle = hexA(th.accent, .5); g.lineWidth = 2; rr(g, 1060, 120, 740, 840, 36); g.stroke();
      }
    };
    const tw = im ? 860 : 1500; // fotoğraf yoksa metin tüm genişliği kullanır
    texts.push(T(140, 150, tw, 220, s.title || '', { size: 64, font: 'display', bold: true, line: 1.08 }));
    if (s.bullets && s.bullets.length) texts.push(T(140, 400, tw, 560, s.bullets.slice(0, 6), { size: im ? 34 : 38, line: 1.45, bullets: true }));
    else texts.push(T(140, 400, tw, 560, s.text || '', { size: im ? 36 : 44, line: 1.5, color: th.dim }));
  } else if (L === 'stats') {
    const st = (s.stats || []).slice(0, 4);
    const cw = (W - 300 - (st.length - 1) * 40) / Math.max(1, st.length);
    draw = g => {
      bg(g);
      st.forEach((_, k) => {
        const x = 150 + k * (cw + 40);
        g.fillStyle = hexA(th.dark ? '#ffffff' : '#000000', th.dark ? .05 : .04); rr(g, x, 430, cw, 440, 32); g.fill();
        g.strokeStyle = hexA(th.accent, .35); g.lineWidth = 2; rr(g, x, 430, cw, 440, 32); g.stroke();
        glow(g, x + cw / 2, 560, 260, th.glow, .18);
      });
    };
    texts.push(T(150, 150, 1600, 200, s.title || '', { size: 64, font: 'display', bold: true }));
    st.forEach((x, k) => {
      const px = 150 + k * (cw + 40);
      texts.push(T(px + 30, 480, cw - 60, 190, String(x.value || ''), { size: st.length > 3 ? 88 : 110, font: 'display', bold: true, color: th.accent, align: 'center' }));
      texts.push(T(px + 30, 690, cw - 60, 150, String(x.label || ''), { size: 30, color: th.dim, align: 'center', line: 1.3 }));
    });
  } else if (L === 'quote') {
    draw = g => {
      bg(g);
      g.font = `700 400px Georgia, serif`; g.fillStyle = hexA(th.accent, .22); g.fillText('“', 110, 560);
    };
    texts.push(T(330, 360, 1380, 400, `${s.quote || s.title || ''}`, { size: 64, font: 'display', line: 1.2 }));
    if (s.by) texts.push(T(330, 790, 1200, 80, '— ' + s.by, { size: 32, color: th.accent }));
  } else if (L === 'timeline') {
    const st = (s.steps || []).slice(0, 5);
    const gap = (W - 360) / Math.max(1, st.length - 1 || 1);
    draw = g => {
      bg(g);
      g.strokeStyle = hexA(th.accent, .5); g.lineWidth = 4; g.beginPath(); g.moveTo(180, 560); g.lineTo(W - 180, 560); g.stroke();
      st.forEach((_, k) => {
        const x = st.length === 1 ? W / 2 : 180 + k * gap;
        glow(g, x, 560, 80, th.glow, .5);
        g.fillStyle = th.accent; g.beginPath(); g.arc(x, 560, 16, 0, 7); g.fill();
      });
    };
    texts.push(T(150, 150, 1600, 200, s.title || '', { size: 64, font: 'display', bold: true }));
    st.forEach((x, k) => {
      const cx = st.length === 1 ? W / 2 : 180 + k * gap, w = Math.min(360, gap - 20 || 360);
      texts.push(T(cx - w / 2, 610, w, 70, String(x.when || ''), { size: 34, font: 'display', bold: true, color: th.accent, align: 'center' }));
      texts.push(T(cx - w / 2, 690, w, 260, String(x.what || ''), { size: 26, color: th.dim, align: 'center', line: 1.35 }));
    });
  } else if (L === 'columns') {
    const cols = (s.columns || []).slice(0, 3);
    const cw = (W - 300 - (cols.length - 1) * 40) / Math.max(1, cols.length);
    draw = g => {
      bg(g);
      cols.forEach((_, k) => {
        const x = 150 + k * (cw + 40);
        g.fillStyle = hexA(th.dark ? '#ffffff' : '#000000', th.dark ? .045 : .035); rr(g, x, 400, cw, 520, 28); g.fill();
        g.fillStyle = th.accent; g.fillRect(x + 40, 440, 60, 5);
      });
    };
    texts.push(T(150, 150, 1600, 200, s.title || '', { size: 64, font: 'display', bold: true }));
    cols.forEach((c, k) => {
      const x = 150 + k * (cw + 40);
      texts.push(T(x + 40, 470, cw - 80, 110, String(c.head || ''), { size: 38, font: 'display', bold: true, line: 1.1 }));
      texts.push(T(x + 40, 590, cw - 80, 310, String(c.text || ''), { size: 27, color: th.dim, line: 1.45 }));
    });
  } else { // bullets
    draw = g => { bg(g); g.fillStyle = th.accent; g.fillRect(150, 330, 80, 5); };
    texts.push(T(150, 150, 1600, 170, s.title || '', { size: 68, font: 'display', bold: true }));
    texts.push(T(150, 380, 1600, 580, (s.bullets || []).slice(0, 6), { size: 38, line: 1.5, bullets: true }));
  }
  // altbilgi: sayfa ve kaynak
  if (L !== 'cover') texts.push(T(W - 300, H - 110, 200, 40, `${i + 1} / ${n}`, { size: 20, color: th.dim, align: 'right' }));
  if (credit) texts.push(T(150, H - 110, 1300, 40, credit, { size: 16, color: th.dim }));
  return { draw, texts };
}

// tuvale metin (satır kaydırma, madde imleri)
function wrap(g, text, w) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      const t = line ? line + ' ' + word : word;
      if (g.measureText(t).width > w && line) { out.push(line); line = word; } else line = t;
    }
    out.push(line);
  }
  return out;
}
function drawText(g, t, th) {
  const fam = t.font === 'display' ? FD : FB;
  let size = t.size;
  const items = Array.isArray(t.text) ? t.text : [t.text];
  const indent = t.bullets ? size * 1.1 : 0;
  // sığmazsa küçült
  let lines;
  for (let k = 0; k < 8; k++) {
    g.font = `${t.bold ? 700 : 500} ${size}px ${fam}`;
    lines = items.map(x => wrap(g, x, t.w - indent));
    const hh = lines.reduce((a, l) => a + l.length, 0) * size * t.line + (t.bullets ? (items.length - 1) * size * .45 : 0);
    if (hh <= t.h || size < 14) break;
    size = Math.round(size * .9);
  }
  g.fillStyle = t.color || th.ink;
  g.textBaseline = 'top';
  if (t.spacing && 'letterSpacing' in g) g.letterSpacing = t.spacing + 'px';
  const total = lines.reduce((a, l) => a + l.length, 0) * size * t.line;
  let y = t.y + (t.valign === 'middle' ? (t.h - total) / 2 : 0);
  lines.forEach((ls, bi) => {
    if (t.bullets) { g.save(); g.fillStyle = th.accent; g.beginPath(); g.arc(t.x + size * .3, y + size * .62, size * .14, 0, 7); g.fill(); g.restore(); }
    for (const l of ls) {
      const x = t.align === 'center' ? t.x + t.w / 2 : t.align === 'right' ? t.x + t.w : t.x + indent;
      g.textAlign = t.align; g.fillText(l, x, y); y += size * t.line;
    }
    if (t.bullets) y += size * .45;
  });
  g.textAlign = 'left';
  if ('letterSpacing' in g) g.letterSpacing = '0px';
}

export async function renderSlide(deck, i, canvas, { textLayer = true } = {}) {
  const th = THEMES[deck.theme] || THEMES.obsidian;
  const c = canvas || document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  await document.fonts.ready;
  const L = await layout(deck.slides[i], th, i, deck.slides.length);
  L.draw(g);
  if (textLayer) for (const t of L.texts) drawText(g, t, th);
  return { canvas: c, texts: L.texts, th };
}

// ------------------------------------------------------------------ dışa aktarma
async function toPptx(deck) {
  const P = await PptxLib();
  const pptx = new P();
  pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 inç
  pptx.title = deck.title || 'Lyra sunumu';
  pptx.company = 'Lyra Studio';
  const k = 13.333 / W;
  for (let i = 0; i < deck.slides.length; i++) {
    const { canvas, texts, th } = await renderSlide(deck, i, null, { textLayer: false });
    const sl = pptx.addSlide();
    sl.background = { data: canvas.toDataURL('image/jpeg', .9) };
    for (const t of texts) {
      const base = { x: t.x * k, y: t.y * k, w: t.w * k, h: t.h * k, fontFace: t.font === 'display' ? PPT_FD : PPT_FB, fontSize: Math.round(t.size * k * 72 * .98),
        color: (t.color || th.ink).replace('#', ''), bold: !!t.bold, align: t.align, valign: t.valign || 'top', fit: 'shrink', margin: 0, lineSpacingMultiple: t.line * .92, charSpacing: t.spacing ? t.spacing / 2 : 0 };
      if (Array.isArray(t.text)) sl.addText(t.text.map(b => ({ text: String(b), options: { bullet: { code: '25CF' }, paraSpaceAfter: 10, breakLine: true } })), base);
      else sl.addText(String(t.text), base);
    }
    const n = deck.slides[i].notes; if (n) sl.addNotes(String(n));
  }
  // PowerPoint slayt geçişleri (her slayda farklı, akıcı)
  const buf = await pptx.write({ outputType: 'arraybuffer' });
  const zip = await window.JSZip.loadAsync(buf);
  const files = Object.keys(zip.files).filter(f => /^ppt\/slides\/slide\d+\.xml$/.test(f));
  for (const f of files) {
    const n = +f.match(/(\d+)\.xml$/)[1];
    const kind = deck.slides[n - 1] && deck.slides[n - 1].layout === 'section' ? 'push' : TRANS[(n - 1) % TRANS.length];
    const tr = { fade: '<p:fade/>', push: '<p:push dir="u"/>', wipe: '<p:wipe dir="r"/>', cover: '<p:cover dir="l"/>', split: '<p:split orient="vert" dir="out"/>' }[kind];
    let x = await zip.file(f).async('string');
    if (!x.includes('<p:transition')) {
      x = x.replace(/(<\/p:clrMapOvr>)/, `$1<p:transition spd="slow">${tr}</p:transition>`);
      if (!x.includes('<p:transition')) x = x.replace('</p:sld>', `<p:transition spd="slow">${tr}</p:transition></p:sld>`);
      zip.file(f, x);
    }
  }
  return zip.generateAsync({ type: 'uint8array', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
}
async function toPdf(deck, onProg) {
  const JsPDF = await PdfLib();
  const pdf = new JsPDF({ orientation: 'landscape', unit: 'px', format: [W, H], compress: true, hotfixes: ['px_scaling'] });
  for (let i = 0; i < deck.slides.length; i++) {
    onProg && onProg(i);
    const { canvas } = await renderSlide(deck, i);
    if (i) pdf.addPage([W, H], 'landscape');
    pdf.addImage(canvas.toDataURL('image/jpeg', .92), 'JPEG', 0, 0, W, H);
  }
  pdf.setProperties({ title: deck.title || 'Lyra', creator: 'Lyra Studio' });
  return new Uint8Array(pdf.output('arraybuffer'));
}

// A4 belge (rapor): kapak + bölümler, sayfalara akıtılır
const AW = 1240, AH = 1754;
async function toDocPdf(doc) {
  const JsPDF = await PdfLib();
  const th = THEMES[doc.theme] || THEMES.ivory;
  const pdf = new JsPDF({ unit: 'px', format: [AW, AH], compress: true, hotfixes: ['px_scaling'] });
  await document.fonts.ready;
  const pages = [];
  const newPage = () => { const c = document.createElement('canvas'); c.width = AW; c.height = AH; const g = c.getContext('2d'); g.fillStyle = th.dark ? th.bg[0] : '#fffdf8'; g.fillRect(0, 0, AW, AH); pages.push(c); return g; };
  // kapak
  let g = newPage();
  const lg = g.createLinearGradient(0, 0, AW, AH); lg.addColorStop(0, th.bg[0]); lg.addColorStop(1, th.bg[1]); g.fillStyle = lg; g.fillRect(0, 0, AW, AH);
  glow(g, AW * .8, AH * .15, 900, th.glow2, .3); glow(g, AW * .15, AH * .9, 800, th.glow, .25);
  const cim = doc.image ? await photo(doc.image) : null;
  if (cim) { g.save(); rr(g, 110, 700, AW - 220, 680, 30); g.clip(); cover(g, cim.img, 110, 700, AW - 220, 680); g.restore(); }
  g.fillStyle = th.accent; g.fillRect(110, 300, 110, 6);
  drawText(g, T(110, 330, AW - 220, 260, doc.title || '', { size: 84, font: 'display', bold: true, line: 1.05 }), th);
  if (doc.subtitle) drawText(g, T(110, 560, AW - 220, 120, doc.subtitle, { size: 34, color: th.dim }), th);
  if (cim) drawText(g, T(110, 1400, AW - 220, 30, cim.credit, { size: 15, color: th.dim }), th);
  drawText(g, T(110, AH - 140, AW - 220, 40, new Date().toLocaleDateString('tr-TR', { dateStyle: 'long' }) + ' · Lyra Studio', { size: 20, color: th.dim }), th);
  // içerik
  const ink = th.dark ? th.ink : '#1d1a16', dim = th.dark ? th.dim : '#4d473f';
  g = newPage(); let y = 130;
  const M = 120, CW = AW - M * 2;
  const put = async (kind, text) => {
    const sz = kind === 'h' ? 46 : 25, lh = kind === 'h' ? 1.15 : 1.6;
    g.font = `${kind === 'h' ? 700 : 500} ${sz}px ${kind === 'h' ? FD : FB}`;
    const lines = wrap(g, (kind === 'b' ? '•  ' : '') + text, CW - (kind === 'b' ? 20 : 0));
    const need = lines.length * sz * lh + (kind === 'h' ? 40 : 18);
    if (y + need > AH - 140) { g = newPage(); y = 130; g.font = `${kind === 'h' ? 700 : 500} ${sz}px ${kind === 'h' ? FD : FB}`; }
    if (kind === 'h') { g.fillStyle = th.accent; g.fillRect(M, y, 70, 5); y += 26; }
    g.fillStyle = kind === 'h' ? ink : dim; g.textBaseline = 'top';
    for (const l of lines) { g.fillText(l, M + (kind === 'b' ? 20 : 0), y); y += sz * lh; }
    y += kind === 'h' ? 14 : 18;
  };
  for (const sec of (doc.sections || []).slice(0, 20)) {
    await put('h', sec.heading || '');
    for (const p of (sec.paragraphs || [])) await put('p', p);
    for (const b of (sec.bullets || [])) await put('b', b);
    y += 24;
  }
  pages.forEach((c, i) => {
    const gg = c.getContext('2d');
    if (i) { gg.font = `500 18px ${FB}`; gg.fillStyle = dim; gg.textAlign = 'right'; gg.fillText(`${i + 1} / ${pages.length}`, AW - M, AH - 90); gg.textAlign = 'left'; gg.fillText(doc.title || '', M, AH - 90); }
    if (i) pdf.addPage([AW, AH]);
    pdf.addImage(c.toDataURL('image/jpeg', .92), 'JPEG', 0, 0, AW, AH);
  });
  pdf.setProperties({ title: doc.title || 'Lyra', creator: 'Lyra Studio' });
  return { bytes: new Uint8Array(pdf.output('arraybuffer')), pages };
}

// ------------------------------------------------------------------ paylaşım
/** Sunumu tek dosyalık, geçiş efektli bir web görüntüleyicisine çevirir (slaytlar resim olarak gömülür) */
async function deckViewer(deck, onProg) {
  const imgs = [];
  for (let i = 0; i < deck.slides.length; i++) {
    onProg && onProg(i);
    const { canvas } = await renderSlide(deck, i);
    const c = document.createElement('canvas'); c.width = 1600; c.height = 900;
    c.getContext('2d').drawImage(canvas, 0, 0, 1600, 900);
    imgs.push(c.toDataURL('image/jpeg', .84));
  }
  const notes = deck.slides.map(s => s.notes || '');
  const t = esc(deck.title || 'Lyra sunumu');
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t}</title>
<style>html,body{margin:0;height:100%;background:#050508;color:#eee;font:15px system-ui,sans-serif;overflow:hidden}
.st{position:fixed;inset:0;display:grid;place-items:center}.st img{position:absolute;max-width:100vw;max-height:100vh;width:auto;height:auto;aspect-ratio:16/9;opacity:0;transform:scale(1.02);transition:opacity .7s ease,transform .9s cubic-bezier(.2,.8,.2,1)}
.st img.on{opacity:1;transform:none}.nav{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);display:flex;gap:10px;align-items:center;padding:8px 14px;border-radius:999px;background:rgba(15,15,25,.7);backdrop-filter:blur(10px);opacity:.25;transition:opacity .3s}
.nav:hover{opacity:1}button{background:none;border:0;color:#fff;font-size:20px;cursor:pointer;padding:4px 10px}#n{min-width:60px;text-align:center;font-size:13px;opacity:.8}</style></head>
<body><div class="st">${imgs.map((d, i) => `<img src="${d}" alt="Slayt ${i + 1}"${i ? '' : ' class="on"'}>`).join('')}</div>
<div class="nav"><button id="p" aria-label="Önceki">‹</button><span id="n">1 / ${imgs.length}</span><button id="x" aria-label="Sonraki">›</button><button id="f" aria-label="Tam ekran">⤢</button></div>
<script>var I=document.querySelectorAll('.st img'),k=0,N=document.getElementById('n');function go(j){if(j<0||j>=I.length)return;I[k].classList.remove('on');k=j;I[k].classList.add('on');N.textContent=(k+1)+' / '+I.length}
document.getElementById('p').onclick=function(){go(k-1)};document.getElementById('x').onclick=function(){go(k+1)};document.getElementById('f').onclick=function(){document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen()};
document.onkeydown=function(e){if(['ArrowRight',' ','PageDown'].indexOf(e.key)>=0)go(k+1);if(['ArrowLeft','PageUp'].indexOf(e.key)>=0)go(k-1)};
var sx=0;document.addEventListener('touchstart',function(e){sx=e.touches[0].clientX});document.addEventListener('touchend',function(e){var d=e.changedTouches[0].clientX-sx;if(Math.abs(d)>40)go(k+(d<0?1:-1))});<\/script></body></html>`;
}
async function share(p, btn) {
  const old = btn.textContent; btn.disabled = true;
  try {
    let html;
    if (p.mode === 'app') { btn.textContent = 'Hazırlanıyor…'; html = p.code; }
    else html = await deckViewer(p.data, i => { btn.textContent = `Slayt ${i + 1}/${p.data.slides.length}`; });
    btn.textContent = 'Yükleniyor…';
    const r = await postJson('/share', { title: p.title || (p.data && p.data.title), kind: p.mode, html });
    p.shared = r.url; saveProject(p);
    try { await navigator.clipboard.writeText(r.url); } catch (e) { /* */ }
    shareModal(r.url);
  } catch (e) {
    ctx.toast(e instanceof HttpError && e.status === 401 ? 'Paylaşmak için giriş yap.' : e instanceof HttpError && e.status === 413 ? 'Proje paylaşmak için çok büyük.' : e instanceof HttpError && e.status === 429 ? 'Bugünlük paylaşım hakkın doldu.' : 'Paylaşılamadı: ' + (e.message || e), 4200);
  } finally { btn.disabled = false; btn.textContent = old; }
}
function shareModal(url) {
  const m = document.createElement('div'); m.className = 'st-share';
  m.innerHTML = `<div class="st-share-box"><div class="st-orb"></div><h3>Paylaşıma hazır</h3><p class="muted">Bağlantıyı alan herkes açabilir. 90 gün geçerli. Bağlantı panoya kopyalandı.</p>
    <div class="st-link"><input class="field" readonly value="${esc(url)}"><button class="btn" data-sh="copy">Kopyala</button></div>
    <div class="row" style="justify-content:center;gap:8px;margin-top:12px"><button class="btn ghost" data-sh="open">Aç</button><button class="btn ghost" data-sh="wa">WhatsApp'ta gönder</button><button class="btn ghost" data-sh="close">Kapat</button></div></div>`;
  document.body.appendChild(m);
  m.onclick = async e => {
    const a = e.target.dataset.sh;
    if (e.target === m || a === 'close') m.remove();
    if (a === 'copy') { try { await navigator.clipboard.writeText(url); ctx.toast('Kopyalandı.'); } catch (er) { m.querySelector('input').select(); } }
    if (a === 'open') isApp ? invoke('pc_action', { action: 'url', args: { url } }).catch(() => {}) : window.open(url, '_blank');
    if (a === 'wa') { const w = 'https://wa.me/?text=' + encodeURIComponent('Lyra Studio ile yaptım: ' + url); isApp ? invoke('pc_action', { action: 'url', args: { url: w } }).catch(() => {}) : window.open(w, '_blank'); }
  };
}

// ------------------------------------------------------------------ yapay zekâ
const SYS = {
  app: `Sen dünyanın en iyi oyun ve web uygulaması geliştiricilerinden birisin; aynı zamanda ödüllü bir arayüz tasarımcısısın. Kullanıcının isteğini, ondan beklenenin çok üstünde, profesyonel ve cilalı TEK DOSYALIK bir HTML uygulaması/oyunu olarak yaz.
Önce kafanda planla: konsept, ekranlar, mekanikler, durum yönetimi, kontroller, görsel kimlik (renk paleti, tipografi), sesler. Sonra eksiksiz kodu yaz.
Kalite çıtası:
- Tamamen çalışır ve hatasız; hiçbir yer "yapılacak" diye boş bırakılmaz, sahte/örnek veri yerine gerçek mantık.
- Tüm CSS ve JS aynı dosyada; dış kaynak YOK (CDN, resim, font dosyası, API yok). Görselleri SVG, CSS ve canvas ile çiz; sesleri WebAudio ile sentezle.
- Oyunlarda: başlangıç menüsü, nasıl oynanır, akıcı oyun döngüsü (requestAnimationFrame + delta time), artan zorluk/seviyeler, skor ve en yüksek skor (localStorage try/catch), duraklat (P/Esc), oyun sonu ekranı ve yeniden başlat; "oyun hissi" için parçacık efektleri, ekran sarsıntısı, yumuşak geçişler, ses efektleri ve hafif bir müzik/ambiyans (kapatılabilir).
- Telefonda da oynanabilsin: dokunmatik ekranda görünen kontroller (sanal yön tuşları/joystick, büyük aksiyon düğmeleri), ekran boyutuna göre ölçeklenen oyun alanı, çift dokunmada yakınlaşma olmasın.
- Uygulamalarda: gerçekten kullanışlı özellikler, boş/hata durumları, kalıcı veri (localStorage), klavye kısayolları, erişilebilirlik (odak, aria etiketleri).
- Görünüm: modern ve premium; özenli renk paleti, derinlik (gölge, ışık, cam efekti), mikro animasyonlar, düzgün boşluklar. Mobil ve masaüstüne uyumlu; dokunma + klavye + fare.
- Kod temiz ve düzenli: modüler fonksiyonlar, anlamlı adlar, kısa yorumlar.
- Arayüz metinleri Türkçe.
Yalnızca kodu \`\`\`html ... \`\`\` bloğu içinde döndür, başka açıklama yazma.`,
  deck: `Sen üst düzey bir sunum yazarı ve tasarımcısısın. Kullanıcının isteğine göre profesyonel bir sunumun içeriğini YALNIZCA JSON olarak döndür:
{"title":"...","theme":"obsidian|aurora|ocean|ember|ivory|arctic","slides":[ ... ]}
Slayt düzenleri (layout):
- {"layout":"cover","kicker":"kısa üst başlık","title":"...","subtitle":"...","image":"İngilizce fotoğraf arama terimi"}
- {"layout":"section","number":1,"kicker":"...","title":"..."}
- {"layout":"bullets","title":"...","bullets":["en fazla 6, her biri kısa ve güçlü"],"image":"isteğe bağlı İngilizce arama terimi"}
- {"layout":"split","title":"...","text":"2-3 cümle","image":"İngilizce arama terimi"}
- {"layout":"stats","title":"...","stats":[{"value":"%42","label":"kısa açıklama"}]} (2-4 adet, gerçekçi ve doğru rakamlar; emin değilsen rakam uydurma, nitel değer yaz)
- {"layout":"quote","quote":"...","by":"..."}
- {"layout":"timeline","title":"...","steps":[{"when":"2020","what":"..."}]} (3-5 adım)
- {"layout":"columns","title":"...","columns":[{"head":"...","text":"..."}]} (2-3 sütun)
- {"layout":"closing","title":"Teşekkürler","subtitle":"...","image":"..."}
Her slayda "notes" (konuşmacı notu, 1-3 cümle) ekle. Çeşitli düzenler kullan, aynı düzeni üst üste koyma. Fotoğraf terimleri somut ve görsel olsun (ör. "Istanbul Bosphorus sunset", "solar panels field"). Temayı konuya uygun seç. Metinler kullanıcının dilinde, kısa ve etkileyici.`,
  doc: `Sen profesyonel bir rapor yazarısın. Kullanıcının isteğine göre kapsamlı bir belgeyi YALNIZCA JSON olarak döndür:
{"title":"...","subtitle":"...","theme":"ivory|arctic|obsidian|aurora","image":"kapak için İngilizce fotoğraf arama terimi","sections":[{"heading":"...","paragraphs":["..."],"bullets":["..."]}]}
4-8 bölüm, akıcı ve bilgi dolu paragraflar. Emin olmadığın rakamları uydurma. Metinler kullanıcının dilinde.`,
};
async function gen(kind, prompt, prev, onChunk, signal, fix) {
  const tier = ctx.tier();
  // kod için en güçlü beyin: Max/Ultra'da Orion, diğerlerinde Nova
  const ef = EFF[effortOk(S.effort) ? S.effort : 'balanced'];
  const model = S.effort === 'max' && tier >= 3 ? 'orion'
    : S.effort === 'fast' ? (tier >= 1 && kind !== 'app' ? 'vega' : 'vega')
    : kind === 'app' ? (tier >= 3 ? 'orion' : tier >= 1 ? 'nova' : 'vega') : (tier >= 1 ? 'nova' : 'vega');
  const h = headers(model, kind === 'app' ? ef.think : (S.effort === 'fast' ? 'low' : S.effort === 'balanced' ? 'low' : 'high')); delete h['x-lyra-effort'];
  const contents = [];
  if (fix) {
    contents.push({ role: 'user', parts: [{ text: prompt }] });
    contents.push({ role: 'model', parts: [{ text: '```html\n' + fix.code + '\n```' }] });
    contents.push({ role: 'user', parts: [{ text: 'Bu kod çalıştırıldığında şu hatalar oluştu:\n' + fix.errors.join('\n').slice(0, 3000) + '\nHataların kök nedenini bul ve düzelt; özellikleri ve tasarımı koru. Kodun TAMAMINI yeniden ver.' }] });
  } else if (prev) {
    contents.push({ role: 'user', parts: [{ text: prev.prompt }] });
    contents.push({ role: 'model', parts: [{ text: kind === 'app' ? '```html\n' + prev.code + '\n```' : JSON.stringify(prev.data) }] });
    contents.push({ role: 'user', parts: [{ text: 'Şunu değiştir/ekle ve ' + (kind === 'app' ? 'kodun TAMAMINI yeniden ver' : 'JSON\'un tamamını yeniden ver') + ': ' + prompt }] });
  } else contents.push({ role: 'user', parts: [{ text: prompt }] });
  const body = { systemInstruction: { parts: [{ text: SYS[kind] }] }, contents, generationConfig: Object.assign({ maxOutputTokens: 32000, temperature: kind === 'app' ? .7 : .8 }, kind === 'app' ? {} : { responseMimeType: 'application/json' }) };
  let r;
  try { r = await fetch(API + '/gemini/models/gemini-3.8-flash:streamGenerateContent?alt=sse', { method: 'POST', headers: h, body: JSON.stringify(body), signal }); }
  catch (e) { if (e.name === 'AbortError') throw e; throw new HttpError(0, 'offline'); }
  if (!r.ok) throw new HttpError(r.status, await r.text());
  const reader = r.body.getReader(); const dec = new TextDecoder();
  let buf = '', out = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let nl;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
      if (!line.startsWith('data:')) continue;
      try {
        const j = JSON.parse(line.slice(5));
        for (const p of (j.candidates?.[0]?.content?.parts || [])) if (!p.thought && p.text) { out += p.text; onChunk && onChunk(out); }
      } catch (e) { /* */ }
    }
  }
  ctx.spend && ctx.spend(model);
  if (kind === 'app') {
    const m = out.match(/```html\s*([\s\S]*?)```/i) || out.match(/```\s*([\s\S]*?)```/) || [null, out];
    let code = (m[1] || '').trim();
    if (!/<html|<body|<canvas|<div|<script/i.test(code)) throw new Error('Kod üretilemedi, tekrar dene.');
    if (!/<!doctype/i.test(code)) code = '<!doctype html>\n' + code;
    return { code };
  }
  const jm = out.match(/\{[\s\S]*\}/);
  let data;
  try { data = JSON.parse(jm ? jm[0] : out); } catch (e) { throw new Error('İçerik okunamadı, tekrar dene.'); }
  if (kind === 'deck' && !(data.slides && data.slides.length)) throw new Error('Sunum oluşturulamadı, tekrar dene.');
  if (kind === 'deck' && !THEMES[data.theme]) data.theme = 'obsidian';
  return { data };
}

// Uygulama/oyun için kısa ama ayrıntılı tasarım planı (Derin ve Maksimum eforda)
async function planApp(prompt, signal) {
  const tier = ctx.tier();
  const h = headers(S.effort === 'max' && tier >= 3 ? 'orion' : 'nova', 'high'); delete h['x-lyra-effort'];
  const body = { systemInstruction: { parts: [{ text: 'Sen kıdemli bir oyun/uygulama tasarımcısısın. İsteği tek dosyalık HTML olarak yazacak geliştirici için kısa ama ayrıntılı bir tasarım planı çıkar: konsept ve hedef, ekranlar/akış, mekanikler ve kurallar (sayısal değerlerle), zorluk eğrisi, kontroller (klavye + dokunma), görsel kimlik (renk paleti hex, şekiller, efektler), ses tasarımı (WebAudio), "oyun hissi" detayları, veri/durum yapısı, kenar durumları. Maddeler halinde, en fazla 350 kelime, Türkçe. Kod yazma.' }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 3000, temperature: .8 } };
  const r = await fetch(API + '/gemini/models/gemini-3.8-flash:generateContent', { method: 'POST', headers: h, body: JSON.stringify(body), signal });
  if (!r.ok) return '';
  const j = await r.json();
  return (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('').trim().slice(0, 4000);
}

// ------------------------------------------------------------------ kod testi
const PROBE = `<script>(function(){try{window.localStorage.getItem('x')}catch(e){var M={};var S={getItem:function(k){return k in M?M[k]:null},setItem:function(k,v){M[k]=String(v)},removeItem:function(k){delete M[k]},clear:function(){M={}},key:function(i){return Object.keys(M)[i]||null},get length(){return Object.keys(M).length}};try{Object.defineProperty(window,'localStorage',{value:S,configurable:true});Object.defineProperty(window,'sessionStorage',{value:S,configurable:true})}catch(e2){}}})();(function(){function s(m){try{parent.postMessage({lyraProbe:1,err:String(m).slice(0,300)},'*')}catch(e){}}
window.addEventListener('error',function(e){s((e.message||'Hata')+(e.lineno?' (satır '+e.lineno+')':''))});
window.addEventListener('unhandledrejection',function(e){s('Promise: '+(e.reason&&e.reason.message||e.reason))});
var ce=console.error;console.error=function(){s([].slice.call(arguments).join(' '));ce.apply(console,arguments)};})();<\/script>`;
function withProbe(code) { return /<head[^>]*>/i.test(code) ? code.replace(/<head[^>]*>/i, m => m + PROBE) : PROBE + code; }
/** Kodu görünmez, korumalı bir çerçevede birkaç saniye çalıştırır; yakalanan hataları döndürür. */
function probe(code, ms = 3500) {
  return new Promise(res => {
    const errs = new Set();
    const f = document.createElement('iframe');
    f.setAttribute('sandbox', 'allow-scripts');
    f.style.cssText = 'position:fixed;left:-3000px;top:0;width:1024px;height:700px;opacity:0;pointer-events:none';
    const on = e => { if (e.source === f.contentWindow && e.data && e.data.lyraProbe) errs.add(e.data.err); };
    window.addEventListener('message', on);
    f.srcdoc = withProbe(code);
    document.body.appendChild(f);
    // ilk etkileşimi taklit et: çoğu oyun bir tuşa/tıklamaya basınca başlar
    setTimeout(() => { try { f.contentWindow.postMessage({ lyraKick: 1 }, '*'); } catch (e) { /* */ } }, 800);
    setTimeout(() => { window.removeEventListener('message', on); f.remove(); res([...errs].slice(0, 8)); }, ms);
  });
}

// ------------------------------------------------------------------ kaydetme
const slug = s => (String(s || 'Lyra').normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, ' ').slice(0, 50) || 'Lyra');
async function saveFile(name, bytes, mime) {
  if (window.LyraAndroid && window.LyraAndroid.saveFile) {
    let bin = ''; const CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return window.LyraAndroid.saveFile(name, btoa(bin), mime || 'application/octet-stream') || '';
  }
  if (isApp) {
    let bin = ''; const CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    const r = await invoke('pc_action', { action: 'studio_save', args: { name, b64: btoa(bin) } });
    return r.path;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes], { type: mime })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  return '';
}
const enc = s => new TextEncoder().encode(s);
async function openPath(path) { if (window.LyraAndroid && window.LyraAndroid.open && path) { window.LyraAndroid.open(path); return; } if (isApp && path) await invoke('pc_action', { action: 'open_path', args: { path } }).catch(() => {}); }

// ------------------------------------------------------------------ arayüz
const S = { mode: 'deck', busy: false, cur: null, slide: 0, ac: null, effort: (() => { try { return localStorage.getItem('lyra.studioEffort') || 'balanced'; } catch (e) { return 'balanced'; } })() };
// Studio çalışma eforu: model, düşünme derinliği, plan aşaması ve kendi kendini test/düzeltme turu sayısı
const EFF = {
  fast: { label: 'Hızlı', need: 0, desc: 'Birkaç saniyede taslak', think: 'low', rounds: 1, plan: false },
  balanced: { label: 'Dengeli', need: 0, desc: 'Kalite ve hız dengesi', think: 'high', rounds: 2, plan: false },
  deep: { label: 'Derin', need: 1, desc: 'Önce plan, sonra kod; 3 test turu', think: 'high', rounds: 3, plan: true },
  max: { label: 'Maksimum', need: 3, desc: 'Elysium: en güçlü beyin, en kapsamlı sonuç', think: 'high', rounds: 3, plan: true },
};
function effortOk(k) { return ctx.tier() >= EFF[k].need; }
const MODES = { deck: 'Sunum', app: 'Uygulama ve oyun', doc: 'PDF belge' };
const HINTS = {
  deck: ['Yapay zekânın geleceği üzerine 10 slaytlık yatırımcı sunumu', 'Güneş enerjisi: lise sınıfı için etkileyici bir sunum', 'Kafemizin açılışı için marka sunumu'],
  app: ['Neon ışıklı yılan oyunu', 'Dolar ve altın fiyatlarını gösteren şık bir hesap makinesi', 'Pomodoro zamanlayıcı, sesli ve animasyonlu'],
  doc: ['Elektrikli araçlar pazarı hakkında 5 sayfalık rapor', 'Tekstil dükkanı için iş planı', 'Uzaktan çalışmanın verimliliğe etkisi: kısa araştırma'],
};
function projects() { return store.get('studio.projects', []); }
function saveProject(p) {
  const all = projects().filter(x => x.id !== p.id);
  all.unshift(p);
  while (all.length > 24) all.pop();
  try { store.set('studio.projects', all); } catch (e) { store.set('studio.projects', all.slice(0, 8)); }
}

export function openStudio(mode, prompt, auto) {
  let el = $('#studio');
  if (!el) {
    el = document.createElement('div'); el.id = 'studio'; el.className = 'studio';
    document.body.appendChild(el);
    el.addEventListener('click', onClick);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.id === 'stPrompt') go(); });
  }
  if (mode && MODES[mode]) S.mode = mode;
  render();
  el.hidden = false;
  const cine = studioIntro();
  el.classList.toggle('cine', cine);
  requestAnimationFrame(() => el.classList.add('in'));
  if (prompt) { $('#stPrompt').value = prompt; }
  if (auto && prompt) go();
  else setTimeout(() => $('#stPrompt') && $('#stPrompt').focus(), 60);
}
/** Sinematik açılış: altın ışıkla "Lyra Studio" yazısı belirir, ışık süzülür, perde açılır ve stüdyo gelir (~1,5 sn).
 *  Dokununca ya da bir tuşa basınca hemen geçer; "hareketi azalt" açıksa hiç oynamaz. */
function studioIntro() {
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const old = document.getElementById('stIntro'); if (old) old.remove();
  const d = document.createElement('div');
  d.id = 'stIntro'; d.className = 'sti'; d.setAttribute('aria-hidden', 'true');
  d.innerHTML = `<div class="sti-glow"></div><div class="sti-dust">${Array.from({ length: 26 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--y:${(i * 61) % 100}%;--d:${(i % 7) * .09}s;--s:${.6 + (i % 4) * .35}"></i>`).join('')}</div>
    <div class="sti-mark"><span class="sti-orb"></span><div class="sti-word"><b>LYRA</b><em>Studio</em></div></div><div class="sti-line"></div>`;
  document.body.appendChild(d);
  let gone = false;
  const end = () => { if (gone) return; gone = true; d.classList.add('out'); setTimeout(() => d.remove(), 650); removeEventListener('keydown', end, true); };
  d.addEventListener('pointerdown', end);
  addEventListener('keydown', end, true);
  setTimeout(end, 1500);
  return true;
}
function closeStudio() { if (window.LyraAndroid && window.LyraAndroid.close) { window.LyraAndroid.close(); return; } const el = $('#studio'); if (!el) return; el.classList.remove('in'); setTimeout(() => { el.hidden = true; }, 300); if (S.ac) S.ac.abort(); }

function render() {
  const el = $('#studio');
  const p = S.cur;
  el.innerHTML = `
  <div class="st-top">
    <div class="st-brand"><span class="st-orb"></span><b>Lyra</b> Studio</div>
    <div class="st-modes">${Object.entries(MODES).map(([k, v]) => `<button data-mode="${k}" class="${S.mode === k ? 'on' : ''}">${v}</button>`).join('')}${isApp ? '<button data-code="1" title="Proje klasöründe kod yazar, çalıştırır, düzeltir">Kod</button>' : ''}</div>
    <button class="icon-btn" data-act="close" aria-label="Kapat"><svg><use href="#i-x"/></svg></button>
  </div>
  <div class="st-body">
    <aside class="st-left">
      <label class="st-label" for="stPrompt">${S.mode === 'app' ? 'Ne yapalım?' : S.mode === 'deck' ? 'Sunum konusu' : 'Belge konusu'}</label>
      <textarea id="stPrompt" class="field" rows="5" maxlength="2000" placeholder="${esc(HINTS[S.mode][0])}"></textarea>
      <div class="st-hints">${HINTS[S.mode].map(h => `<button data-hint="${esc(h)}">${esc(h)}</button>`).join('')}</div>
      <div class="st-eff" role="radiogroup" aria-label="Çalışma eforu">${Object.entries(EFF).map(([k, e], i) => `<button class="st-effb ${S.effort === k ? 'on' : ''} ${effortOk(k) ? '' : 'locked'}" data-eff="${k}" style="--lv:${i}" title="${esc(e.desc)}"><b>${e.label}</b><small>${effortOk(k) ? esc(e.desc) : (e.need >= 3 ? 'Max ve Ultra' : 'Pro ve üstü')}</small></button>`).join('')}</div>
      <button class="btn st-go" data-act="go" ${S.busy ? 'disabled' : ''}>${S.busy ? 'Hazırlanıyor…' : p && p.mode === S.mode ? 'Yeniden oluştur' : 'Oluştur'}</button>
      ${p && p.mode === S.mode ? `<div class="st-edit"><label class="st-label" for="stEdit">Değişiklik iste</label>
        <div class="row"><input id="stEdit" class="field" maxlength="600" placeholder="${S.mode === 'app' ? 'Ör. rengini mor yap, skor tablosu ekle' : 'Ör. 3. slaydı kısalt, temayı açık yap'}"><button class="btn ghost" data-act="edit" ${S.busy ? 'disabled' : ''}>Uygula</button></div></div>` : ''}
      <div class="st-sec">Projelerim</div>
      <div class="st-list">${projects().filter(x => x.mode === S.mode).slice(0, 8).map(x => `<button data-open="${x.id}" class="${p && p.id === x.id ? 'on' : ''}"><b>${esc(x.title)}</b><span>${new Date(x.at).toLocaleDateString('tr-TR')}</span></button>`).join('') || '<p class="muted">Henüz proje yok.</p>'}</div>
    </aside>
    <section class="st-stage" id="stStage">${stage()}</section>
  </div>`;
  if (p && p.mode === 'deck' && S.mode === 'deck') showSlide(S.slide, null);
}
function stage() {
  const p = S.cur;
  if (S.busy) return `<div class="st-busy"><div class="st-spin"></div><h3>${S.mode === 'app' ? 'Lyra kodluyor' : S.mode === 'deck' ? 'Sunum tasarlanıyor' : 'Belge yazılıyor'}</h3><p id="stProg" class="muted">Başlıyor…</p><pre id="stLive"></pre><button class="btn ghost" data-act="cancel">Vazgeç</button></div>`;
  if (!p || p.mode !== S.mode) return `<div class="st-empty"><div class="st-hero-orb"></div><h2>${S.mode === 'app' ? 'Hayal et, Lyra kodlasın.' : S.mode === 'deck' ? 'Sahneye hazır sunumlar.' : 'Profesyonel belgeler, saniyeler içinde.'}</h2><p class="muted">${S.mode === 'app' ? 'Oyunlar, araçlar, mini uygulamalar. Önizle, değiştir, kaydet.' : S.mode === 'deck' ? 'Geçiş efektli, fotoğraflı PowerPoint ve PDF. Konuşmacı notlarıyla.' : 'Kapaklı, bölümlü, fotoğraflı A4 PDF raporlar.'}</p></div>`;
  if (p.mode === 'app') return `<div class="st-bar"><b>${esc(p.title)}</b><span class="grow"></span><button class="btn ghost" data-act="reload">Yeniden başlat</button><button class="btn ghost" data-act="code">Kodu kopyala</button><button class="btn ghost" data-act="share">Paylaş</button><button class="btn" data-act="save">${isApp ? 'Kaydet ve aç' : 'İndir'}</button></div>
    <iframe class="st-frame" id="stFrame" sandbox="allow-scripts allow-pointer-lock allow-modals" srcdoc="${esc(withProbe(p.code))}"></iframe>`;
  if (p.mode === 'deck') return `<div class="st-bar"><b>${esc(p.data.title || p.title)}</b><span class="muted">${p.data.slides.length} slayt · ${esc((THEMES[p.data.theme] || {}).name || '')}</span><span class="grow"></span>
    <select class="field st-theme" id="stTheme">${Object.entries(THEMES).map(([k, v]) => `<option value="${k}" ${p.data.theme === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select>
    <button class="btn ghost" data-act="present">Sun</button><button class="btn ghost" data-act="share">Paylaş</button><button class="btn ghost" data-act="pdf">PDF</button><button class="btn" data-act="pptx">PowerPoint</button></div>
    <div class="st-deck"><button class="st-nav" data-act="prev" aria-label="Önceki">‹</button><div class="st-slide"><canvas id="stCanvas"></canvas></div><button class="st-nav" data-act="next" aria-label="Sonraki">›</button></div>
    <div class="st-notes" id="stNotes"></div>
    <div class="st-thumbs" id="stThumbs">${p.data.slides.map((s, i) => `<button data-slide="${i}" class="${i === S.slide ? 'on' : ''}"><span>${i + 1}</span>${esc(s.title || s.quote || s.layout)}</button>`).join('')}</div>`;
  return `<div class="st-bar"><b>${esc(p.data.title || p.title)}</b><span class="muted">${(p.data.sections || []).length} bölüm</span><span class="grow"></span><button class="btn" data-act="docpdf">PDF oluştur</button></div>
    <div class="st-doc" id="stDoc"><h1>${esc(p.data.title)}</h1><p class="muted">${esc(p.data.subtitle || '')}</p>${(p.data.sections || []).map(s => `<h3>${esc(s.heading)}</h3>${(s.paragraphs || []).map(x => `<p>${esc(x)}</p>`).join('')}${(s.bullets || []).length ? `<ul>${s.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}`).join('')}</div>`;
}
let anim = 0;
async function showSlide(i, dir) {
  const p = S.cur; if (!p || p.mode !== 'deck') return;
  const n = p.data.slides.length;
  S.slide = Math.max(0, Math.min(n - 1, i));
  const c = $('#stCanvas'); if (!c) return;
  const my = ++anim;
  const off = document.createElement('canvas');
  await renderSlide(p.data, S.slide, off);
  if (my !== anim) return;
  const wrap = c.parentElement;
  if (dir) { wrap.classList.remove('tr-l', 'tr-r'); void wrap.offsetWidth; wrap.classList.add(dir > 0 ? 'tr-r' : 'tr-l'); }
  c.width = W; c.height = H; c.getContext('2d').drawImage(off, 0, 0);
  $$('#stThumbs button').forEach((b, k) => b.classList.toggle('on', k === S.slide));
  const nt = $('#stNotes'); if (nt) nt.textContent = p.data.slides[S.slide].notes ? 'Konuşmacı notu: ' + p.data.slides[S.slide].notes : '';
  // sonraki slaytların fotoğraflarını önceden yükle
  for (const s of p.data.slides) if (s.image) photo(s.image);
}
const $$ = s => [...document.querySelectorAll(s)];

async function go(edit) {
  if (S.busy) return;
  const prompt = (edit ? $('#stEdit') : $('#stPrompt')).value.trim();
  if (!prompt) return ctx.toast(edit ? 'Ne değişsin, yaz.' : 'Önce ne istediğini yaz.');
  const prev = edit && S.cur && S.cur.mode === S.mode ? S.cur : null;
  S.busy = true; S.ac = new AbortController(); render();
  ctx.chime.play('send', .3);
  const t0 = Date.now();
  try {
    const kind = S.mode;
    const ef = EFF[effortOk(S.effort) ? S.effort : 'balanced'];
    let full = prompt;
    // Derin/Maksimum: önce tasarım planı (mekanikler, ekranlar, görsel kimlik), sonra bu plana göre kod
    if (kind === 'app' && ef.plan && !prev) {
      const pr = $('#stProg'); if (pr) pr.textContent = 'Plan hazırlanıyor…';
      const plan = await planApp(prompt, S.ac.signal).catch(e => { if (e.name === 'AbortError') throw e; return ''; });
      if (plan) { full = prompt + '\n\nUygulanacak tasarım planı (eksiksiz uygula, daha da iyileştirebilirsin):\n' + plan; const lv = $('#stLive'); if (lv) lv.textContent = plan; }
    }
    const r = await gen(kind, full, prev, out => {
      const pr = $('#stProg'); if (pr) pr.textContent = `${Math.round(out.length / 1000 * 10) / 10} bin karakter · ${Math.round((Date.now() - t0) / 1000)} sn`;
      const lv = $('#stLive'); if (lv) { lv.textContent = out.slice(-1400); lv.scrollTop = lv.scrollHeight; }
    }, S.ac.signal);
    if (kind === 'app') {
      // Lyra kendi kodunu çalıştırır, hata varsa kendisi düzeltir (en fazla 2 tur)
      for (let round = 1; round <= ef.rounds; round++) {
        const pr = $('#stProg'); if (pr) pr.textContent = round === 1 ? 'Kod test ediliyor…' : 'Düzeltme test ediliyor…';
        const errs = await probe(r.code);
        if (!errs.length) break;
        if (pr) pr.textContent = `${errs.length} hata bulundu, düzeltiliyor…`;
        const fixed = await gen('app', prev ? prev.prompt + '\n+ ' + prompt : prompt, null, out => { const lv = $('#stLive'); if (lv) { lv.textContent = out.slice(-1400); lv.scrollTop = lv.scrollHeight; } }, S.ac.signal, { code: r.code, errors: errs });
        r.code = fixed.code;
      }
    }
    const title = kind === 'app' ? (r.code.match(/<title>([^<]{1,60})<\/title>/i) || [0, prompt.slice(0, 40)])[1] : (r.data.title || prompt.slice(0, 40));
    S.cur = Object.assign({ id: prev ? prev.id : 'p' + Date.now(), mode: kind, title, prompt: prev ? prev.prompt + '\n+ ' + prompt : prompt, at: Date.now() }, r);
    S.slide = 0;
    saveProject(S.cur);
    ctx.chime.play('done', .4);
  } catch (e) {
    if (e.name !== 'AbortError') ctx.toast(e instanceof HttpError && e.status === 429 ? 'Kullanım hakkın doldu.' : (e.message || 'Bir sorun oldu.'), 4200);
  } finally { S.busy = false; S.ac = null; render(); }
}

async function onClick(e) {
  const b = e.target.closest('button, [data-slide]');
  if (!b) return;
  const p = S.cur;
  if (b.dataset.code) { closeStudio(); import('./codeagent.js').then(m => { m.initCode(ctx); m.openCode(); }); return; }
  if (b.dataset.mode) { S.mode = b.dataset.mode; render(); return; }
  if (b.dataset.eff) { if (!effortOk(b.dataset.eff)) return ctx.toast(EFF[b.dataset.eff].need >= 3 ? 'Maksimum efor Max ve Ultra paketlerinde.' : 'Derin efor Pro ve üstü paketlerde.'); S.effort = b.dataset.eff; try { localStorage.setItem('lyra.studioEffort', S.effort); } catch (er) { /* */ } ctx.chime.play('send', .25); const keep = ($('#stPrompt') || {}).value; render(); if (keep && $('#stPrompt')) $('#stPrompt').value = keep; return; }
  if (b.dataset.hint) { $('#stPrompt').value = b.dataset.hint; $('#stPrompt').focus(); return; }
  if (b.dataset.open) { S.cur = projects().find(x => x.id === b.dataset.open) || null; S.slide = 0; render(); return; }
  if (b.dataset.slide) { showSlide(+b.dataset.slide, +b.dataset.slide > S.slide ? 1 : -1); return; }
  const a = b.dataset.act;
  if (a === 'close') return closeStudio();
  if (a === 'go') return go(false);
  if (a === 'edit') return go(true);
  if (a === 'cancel') { S.ac && S.ac.abort(); return; }
  if (a === 'prev') return showSlide(S.slide - 1, -1);
  if (a === 'next') return showSlide(S.slide + 1, 1);
  if (a === 'reload' && p) { const f = $('#stFrame'); if (f) f.srcdoc = withProbe(p.code); return; }
  if (a === 'code' && p) { try { await navigator.clipboard.writeText(p.code); ctx.toast('Kod kopyalandı.'); } catch (er) { ctx.toast('Kopyalanamadı.'); } return; }
  if (a === 'save' && p) {
    const path = await saveFile(slug(p.title) + '.html', enc(p.code), 'text/html').catch(er => { ctx.toast(er.message || String(er)); return null; });
    if (path) { ctx.toast('Kaydedildi: Belgeler ▸ Lyra Projeleri', 3200); openPath(path); }
    return;
  }
  if ((a === 'pptx' || a === 'pdf') && p) {
    b.disabled = true; const old = b.textContent; b.textContent = 'Hazırlanıyor…';
    try {
      const bytes = a === 'pptx' ? await toPptx(p.data) : await toPdf(p.data, i => { b.textContent = `Sayfa ${i + 1}/${p.data.slides.length}`; });
      const path = await saveFile(slug(p.data.title || p.title) + (a === 'pptx' ? '.pptx' : '.pdf'), bytes, a === 'pptx' ? 'application/vnd.openxmlformats-officedocument.presentationml.presentation' : 'application/pdf');
      ctx.toast(isApp ? 'Kaydedildi: Belgeler ▸ Lyra Projeleri' : 'İndirildi.', 3200); ctx.chime.play('done', .35);
      if (path) openPath(path);
    } catch (er) { ctx.toast('Oluşturulamadı: ' + (er.message || er), 4200); }
    b.disabled = false; b.textContent = old; return;
  }
  if (a === 'docpdf' && p) {
    b.disabled = true; b.textContent = 'Hazırlanıyor…';
    try {
      const { bytes } = await toDocPdf(p.data);
      const path = await saveFile(slug(p.data.title || p.title) + '.pdf', bytes, 'application/pdf');
      ctx.toast(isApp ? 'Kaydedildi: Belgeler ▸ Lyra Projeleri' : 'İndirildi.', 3200); if (path) openPath(path);
    } catch (er) { ctx.toast('Oluşturulamadı: ' + (er.message || er), 4200); }
    b.disabled = false; b.textContent = 'PDF oluştur'; return;
  }
  if (a === 'present' && p) return present(p.data);
  if (a === 'share' && p) return share(p, b);
}
document.addEventListener('change', e => {
  if (e.target.id === 'stTheme' && S.cur) { S.cur.data.theme = e.target.value; saveProject(S.cur); render(); }
});
document.addEventListener('keydown', e => {
  const el = $('#studio');
  if (!el || el.hidden || document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  if (e.key === 'ArrowRight') showSlide(S.slide + 1, 1);
  if (e.key === 'ArrowLeft') showSlide(S.slide - 1, -1);
  if (e.key === 'Escape' && !$('#stShow')) closeStudio();
});

// tam ekran sunum: geçiş efektli
async function present(deck) {
  const el = document.createElement('div'); el.id = 'stShow'; el.className = 'st-show';
  el.innerHTML = '<canvas></canvas><canvas></canvas><div class="st-show-hint">← → ile gez · Esc çık</div>';
  document.body.appendChild(el);
  try { await el.requestFullscreen(); } catch (e) { /* */ }
  const [a, b] = el.querySelectorAll('canvas');
  let i = 0, front = a;
  const show = async (k, dir) => {
    if (k < 0 || k >= deck.slides.length) return;
    i = k;
    const back = front === a ? b : a;
    await renderSlide(deck, i, back);
    back.className = 'enter ' + (dir < 0 ? 'from-l' : TRANS[i % TRANS.length]);
    front.className = 'leave';
    void back.offsetWidth; back.classList.add('go');
    front = back;
  };
  await renderSlide(deck, 0, a); a.className = 'enter go';
  const key = e => {
    if (e.key === 'Escape') return end();
    if (['ArrowRight', ' ', 'PageDown', 'Enter'].includes(e.key)) show(i + 1, 1);
    if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) show(i - 1, -1);
  };
  const end = () => { document.removeEventListener('keydown', key, true); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); el.remove(); };
  document.addEventListener('keydown', key, true);
  el.onclick = e => show(i + (e.clientX > innerWidth / 3 ? 1 : -1), e.clientX > innerWidth / 3 ? 1 : -1);
}

// sohbetten tanıma: "... sunum hazırla", "... oyunu yap", "... PDF rapor"
export { toPptx, toPdf, toDocPdf };
export function studioIntent(text) {
  const t = text.toLocaleLowerCase('tr');
  if (/\?\s*$/.test(t) || !/(yap|hazırla|oluştur|tasarla|yaz|kodla|üret)/.test(t)) return null;
  if (/(sunum|slayt|powerpoint|pptx)/.test(t)) return 'deck';
  if (/(pdf|rapor|belge|döküman|doküman)/.test(t)) return 'doc';
  if (/(oyun|uygulama|web sitesi|site|hesap makinesi|araç|html)/.test(t) && !/(bilgisayar(ım|da)|aç\b)/.test(t)) return 'app';
  return null;
}
