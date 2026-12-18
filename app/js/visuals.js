// Gökyüzü, orb ve sinematik geçişler (yalnızca canvas, harici kütüphane yok)

// Telefon ve tabletlerde efektler hafifletilir: daha az yıldız, daha düşük kare hızı ve çözünürlük
export const MOBILE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse), (max-width: 900px)').matches;
const DPR = () => Math.min(MOBILE ? 1.5 : 2, window.devicePixelRatio || 1);
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

export const look = { a1: '#35c9e6', a2: '#7aa8ff', lite: false };

// ------------------------------------------------------------ gökyüzü
export function sky(canvas) {
  const g = canvas.getContext('2d');
  let w, h, stars = [], neb = null, nebKey = '';
  const resize = () => {
    const d = MOBILE ? 1 : DPR();
    w = canvas.width = innerWidth * d;
    h = canvas.height = innerHeight * d;
    nebKey = '';
    const n = Math.round(Math.min(MOBILE ? 90 : 220, (innerWidth * innerHeight) / (MOBILE ? 9000 : 7000)));
    stars = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, r: (Math.random() * 1.1 + .25) * d, p: Math.random() * 6.28, s: .4 + Math.random() * 1.4 }));
  };
  resize();
  addEventListener('resize', resize);
  let last = 0;
  const draw = t => {
    requestAnimationFrame(draw);
    if (document.hidden || t - last < (MOBILE ? 110 : 50)) return; // telefonda ~9 fps, masaüstünde ~20 fps
    last = t;
    // bulutsu bir kez çizilir, renk ya da boyut değişince yenilenir
    const key = look.a1 + look.a2 + w + 'x' + h;
    if (key !== nebKey) {
      nebKey = key;
      neb = document.createElement('canvas'); neb.width = w; neb.height = h;
      const ng = neb.getContext('2d');
      const a1 = rgb(look.a1), a2 = rgb(look.a2);
      const blob = (x, y, r, c, al) => { const gr = ng.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${c},${al})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); ng.fillStyle = gr; ng.fillRect(0, 0, w, h); };
      blob(w * .78, h * .1, Math.max(w, h) * .55, a2.join(','), .07);
      blob(w * .12, h * .95, Math.max(w, h) * .5, a1.join(','), .05);
    }
    g.clearRect(0, 0, w, h);
    g.drawImage(neb, 0, 0);
    if (look.lite) return;
    for (const s of stars) {
      const tw = .35 + .65 * (.5 + .5 * Math.sin(t / 1000 * s.s + s.p));
      g.globalAlpha = tw * .75;
      g.fillStyle = '#dfe8ff';
      g.beginPath();
      g.arc(s.x, s.y, s.r, 0, 6.283);
      g.fill();
    }
    g.globalAlpha = 1;
  };
  requestAnimationFrame(draw);
}

// ------------------------------------------------------------ orb
export class Orb {
  constructor(canvas) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.level = 0;
    this.state = 'idle';
    this.t0 = performance.now();
    const n = MOBILE ? 340 : 520;
    this.last = 0;
    this.pts = [];
    const ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const th = ga * i;
      this.pts.push([Math.cos(th) * r, y, Math.sin(th) * r, Math.random()]);
    }
    this.smooth = 0;
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }
  setLevel(v) { this.level = Math.max(0, Math.min(1, v)); }
  loop(t) {
    requestAnimationFrame(this.loop);
    const c = this.c;
    if (document.hidden || !c.isConnected || c.offsetParent === null) return;
    if (MOBILE && t - this.last < 32) return; // telefonda ~30 fps
    this.last = t;
    const d = DPR();
    const size = Math.round(c.clientWidth * d);
    if (c.width !== size) { c.width = size; c.height = size; }
    const g = this.g, W = size, cx = W / 2, cy = W / 2;
    this.smooth += (this.level - this.smooth) * .18;
    const lv = this.smooth;
    const busy = this.state === 'thinking';
    const sec = (t - this.t0) / 1000;
    const R = W * (.3 + lv * .035 + (busy ? .008 * Math.sin(sec * 5) : 0));
    g.clearRect(0, 0, W, W);
    const a1 = rgb(look.a1), a2 = rgb(look.a2);
    // dış hale
    const halo = g.createRadialGradient(cx, cy, R * .2, cx, cy, R * 1.65);
    halo.addColorStop(0, `rgba(${a1},${.22 + lv * .25})`);
    halo.addColorStop(.5, `rgba(${a2},${.08 + lv * .1})`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, W, W);
    // yörünge halkaları
    g.save();
    g.translate(cx, cy);
    g.lineWidth = Math.max(1, d * .8);
    for (let k = 0; k < 2; k++) {
      g.save();
      g.rotate(sec * (k ? -.09 : .06) + k * 1.2);
      g.scale(1, .28 + k * .1);
      g.strokeStyle = `rgba(${k ? a2 : a1},${.18 + lv * .2})`;
      g.beginPath();
      g.arc(0, 0, R * (1.32 + k * .14), 0, 6.283);
      g.stroke();
      g.restore();
    }
    g.restore();
    // parçacık küre
    const sp = busy ? .9 : .28 + lv * .5;
    const ry = sec * sp, rx = .35 + Math.sin(sec * .2) * .15;
    const cY = Math.cos(ry), sY = Math.sin(ry), cX = Math.cos(rx), sX = Math.sin(rx);
    g.globalCompositeOperation = 'lighter';
    for (const p of this.pts) {
      let [x, y, z, ph] = p;
      const wob = 1 + (lv * .12 + (busy ? .04 : .015)) * Math.sin(sec * 3 + ph * 12);
      x *= wob; y *= wob; z *= wob;
      const x1 = x * cY - z * sY, z1 = x * sY + z * cY;
      const y1 = y * cX - z1 * sX, z2 = y * sX + z1 * cX;
      const depth = (z2 + 1.2) / 2.2;
      const px = cx + x1 * R, py = cy + y1 * R;
      const col = mix(a1, a2, (y1 + 1) / 2);
      g.fillStyle = `rgba(${col},${.12 + depth * .75})`;
      const r = (0.6 + depth * 1.5) * d * (W / 520 / d * 2.2);
      g.beginPath();
      g.arc(px, py, r, 0, 6.283);
      g.fill();
    }
    // çekirdek
    const core = g.createRadialGradient(cx - R * .15, cy - R * .2, 0, cx, cy, R * .95);
    core.addColorStop(0, `rgba(255,255,255,${.35 + lv * .4})`);
    core.addColorStop(.25, `rgba(${a1},${.25 + lv * .25})`);
    core.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = core;
    g.beginPath();
    g.arc(cx, cy, R, 0, 6.283);
    g.fill();
    g.globalCompositeOperation = 'source-over';
  }
}

// ------------------------------------------------------------ sinematik katman
function overlayCanvas(el) {
  el.innerHTML = '<canvas></canvas><div class="ov-inner"><div class="ov-title"></div><div class="ov-sub"></div></div>';
  el.hidden = false;
  const c = el.querySelector('canvas');
  const d = DPR();
  c.width = innerWidth * d;
  c.height = innerHeight * d;
  return { c, g: c.getContext('2d'), d, title: el.querySelector('.ov-title'), sub: el.querySelector('.ov-sub') };
}

function letters(el, text, gap = 90, delay = 0) {
  el.innerHTML = [...text].map(ch => `<span>${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
  [...el.children].forEach((s, i) => setTimeout(() => s.classList.add('in'), delay + i * gap));
}

function finish(el, ms, done) {
  let over = false;
  const end = () => {
    if (over) return;
    over = true;
    el.style.transition = 'opacity .45s';
    el.style.opacity = '0';
    setTimeout(() => { el.hidden = true; el.style.opacity = ''; el.style.transition = ''; el.innerHTML = ''; done && done(); }, 460);
  };
  el.onclick = end;
  setTimeout(end, ms);
  return end;
}

/** Açılış: yıldızlar toplanıp Lir takımyıldızını çizer. */
export function intro(el, done) {
  const { c, g, d, title, sub } = overlayCanvas(el);
  const W = c.width, H = c.height, s = Math.min(W, H) * .5, ox = W / 2 - s / 2, oy = H * .5 - s * .62;
  const P = [[.5, .18], [.62, .1], [.56, .34], [.64, .54], [.48, .66], [.4, .48]].map(([x, y]) => [ox + x * s, oy + y * s]);
  const L = [[0, 1], [0, 2], [2, 3], [3, 4], [4, 5], [5, 2]];
  const parts = Array.from({ length: 160 }, (_, i) => ({ x: Math.random() * W, y: Math.random() * H, t: P[i % P.length], j: Math.random() }));
  const a1 = rgb(look.a1);
  const t0 = performance.now();
  title.style.fontSize = 'clamp(34px,6vw,72px)';
  setTimeout(() => letters(title, 'LYRA', 140), 1150);
  setTimeout(() => { sub.textContent = 'Kişisel yapay zekân'; sub.classList.add('in'); }, 1700);
  const draw = now => {
    if (el.hidden) return;
    const k = Math.min(1, (now - t0) / 1100);
    const e = 1 - Math.pow(1 - k, 3);
    g.fillStyle = `rgba(3,4,8,${.95})`;
    g.fillRect(0, 0, W, H);
    for (const p of parts) {
      const x = p.x + (p.t[0] - p.x) * e + Math.sin(now / 300 + p.j * 9) * (1 - e) * 8 * d;
      const y = p.y + (p.t[1] - p.y) * e;
      g.fillStyle = `rgba(220,232,255,${.3 + .5 * (1 - e)})`;
      g.fillRect(x, y, 1.6 * d, 1.6 * d);
    }
    const lk = Math.max(0, Math.min(1, (now - t0 - 700) / 700));
    g.strokeStyle = `rgba(${a1},${.7 * lk})`;
    g.lineWidth = 1.4 * d;
    for (const [a, b] of L) {
      g.beginPath();
      g.moveTo(P[a][0], P[a][1]);
      g.lineTo(P[a][0] + (P[b][0] - P[a][0]) * lk, P[a][1] + (P[b][1] - P[a][1]) * lk);
      g.stroke();
    }
    P.forEach(([x, y], i) => {
      const r = (i === 0 ? 5 : 3) * d * (.4 + .6 * e);
      const gr = g.createRadialGradient(x, y, 0, x, y, r * 6);
      gr.addColorStop(0, `rgba(255,255,255,${e})`);
      gr.addColorStop(.3, `rgba(${a1},${.6 * e})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r * 6, 0, 6.283);
      g.fill();
    });
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
  return finish(el, 3000, done);
}

const TIERS = {
  1: { name: 'PRO', sub: 'Orion açıldı', c1: '#7aa8ff', c2: '#2be0ff', ms: 2800 },
  2: { name: 'ELİT', sub: 'Hyper düşünme ve bilgisayar kontrolü açıldı', c1: '#b48cff', c2: '#ff6fd8', ms: 3000 },
  3: { name: 'MAX', sub: 'Kuantum gücü açıldı', c1: '#ffc857', c2: '#ffe9b0', ms: 4200 },
  4: { name: 'ULTRA', sub: 'Zirvedesin. Lyra tamamen senin.', c1: '#ffd98a', c2: '#7fe7ff', c3: '#b48cff', ms: 5000 },
};

/** Paket yükseldi: her pakete özel sinematik. Ultra en gösterişlisi. */
export function tierShow(el, tier, done) {
  const T = TIERS[tier] || TIERS[1];
  const { c, g, d, title, sub } = overlayCanvas(el);
  const W = c.width, H = c.height, cx = W / 2, cy = H / 2;
  const c1 = rgb(T.c1), c2 = rgb(T.c2);
  const ultra = tier >= 3, top = tier >= 4;
  const c3 = rgb(T.c3 || T.c2);
  const t0 = performance.now();
  const boom = ultra ? 900 : 350;
  const sparks = Array.from({ length: top ? 420 : ultra ? 260 : 140 }, () => ({ a: Math.random() * 6.283, v: (.3 + Math.random()) * (ultra ? 1.25 : 1), r: Math.random() }));
  title.style.color = '#fff';
  title.style.textShadow = `0 0 40px ${T.c1}`;
  setTimeout(() => letters(title, T.name, ultra ? 180 : 120), boom + 250);
  setTimeout(() => { sub.textContent = T.sub; sub.classList.add('in'); }, boom + 900);
  const draw = now => {
    if (el.hidden) return;
    const t = now - t0;
    g.fillStyle = `rgba(3,3,6,${ultra ? .9 : .82})`;
    g.fillRect(0, 0, W, H);
    if (t < boom) {
      // çekirdek nabız atarak büyür
      const k = t / boom;
      const r = (8 + 40 * k * k + Math.sin(t / 60) * 4 * k) * d;
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r * 4);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(.25, `rgba(${c1},.9)`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(cx, cy, r * 4, 0, 6.283);
      g.fill();
    } else {
      const k = (t - boom) / 1000;
      // ışık patlaması
      const flash = Math.max(0, 1 - k * 2.2);
      if (flash > 0) { g.fillStyle = `rgba(${c2},${flash * (ultra ? .55 : .3)})`; g.fillRect(0, 0, W, H); }
      // şok halkaları
      for (let i = 0; i < (top ? 5 : ultra ? 3 : 2); i++) {
        const kk = k - i * .18;
        if (kk <= 0) continue;
        const rr = kk * Math.max(W, H) * .55;
        g.strokeStyle = `rgba(${[c1, c2, c3][i % (top ? 3 : 2)]},${Math.max(0, .8 - kk * .6)})`;
        g.lineWidth = (ultra ? 3 : 2) * d * Math.max(.2, 1 - kk);
        g.beginPath();
        g.arc(cx, cy, rr, 0, 6.283);
        g.stroke();
      }
      // kıvılcımlar
      g.globalCompositeOperation = 'lighter';
      for (const s of sparks) {
        const dist = Math.pow(k, .6) * s.v * Math.min(W, H) * .5;
        const x = cx + Math.cos(s.a) * dist, y = cy + Math.sin(s.a) * dist * .9;
        g.fillStyle = `rgba(${top && s.r > .8 ? c3 : s.r > .5 ? c1 : c2},${Math.max(0, 1 - k * .55)})`;
        g.beginPath();
        g.arc(x, y, (1 + s.r * 1.8) * d, 0, 6.283);
        g.fill();
      }
      g.globalCompositeOperation = 'source-over';
      // merkez ışık
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, Math.min(W, H) * .35);
      gr.addColorStop(0, `rgba(${c1},${.28})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, W, H);
    }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
  return finish(el, T.ms, done);
}

/** Kişilik değişti: renk dalgası ve ad. */
export function personaShow(el, name, a1, a2, done) {
  const { c, g, d, title, sub } = overlayCanvas(el);
  const W = c.width, H = c.height, cx = W / 2, cy = H / 2;
  const c1 = rgb(a1), c2 = rgb(a2);
  const t0 = performance.now();
  title.style.textShadow = `0 0 40px ${a1}`;
  letters(title, name.toUpperCase(), 70, 150);
  const draw = now => {
    if (el.hidden) return;
    const k = (now - t0) / 900;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(3,4,8,.82)';
    g.fillRect(0, 0, W, H);
    const r = Math.min(1, k) * Math.hypot(W, H) * .6;
    const gr = g.createRadialGradient(cx, cy, r * .6, cx, cy, r);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(.7, `rgba(${c1},${.35 * Math.max(0, 1 - k * .7)})`);
    gr.addColorStop(1, `rgba(${c2},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
  sub.textContent = '';
  return finish(el, 1300, done);
}

/** Telefon bağlandı: iki nokta arasında ışık köprüsü ve "BAĞLANDI" */
export function linkShow(el, deviceName, done) {
  const { c, g, d, title, sub } = overlayCanvas(el);
  const W = c.width, H = c.height;
  const a1 = rgb(look.a1), a2 = rgb(look.a2);
  const L = [W * .28, H * .42], R = [W * .72, H * .42];
  const t0 = performance.now();
  title.style.fontSize = 'clamp(30px,5vw,60px)';
  title.style.textShadow = `0 0 40px ${look.a1}`;
  setTimeout(() => letters(title, 'BAĞLANDI', 80), 650);
  setTimeout(() => { sub.textContent = deviceName + ' · bu bilgisayar'; sub.classList.add('in'); }, 1100);
  const node = (x, y, k, col) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, 40 * d * k);
    gr.addColorStop(0, 'rgba(255,255,255,.95)');
    gr.addColorStop(.3, `rgba(${col},.75)`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, 40 * d * k, 0, 6.283);
    g.fill();
  };
  const draw = now => {
    if (el.hidden) return;
    const t = (now - t0) / 1000;
    g.fillStyle = 'rgba(3,4,8,.86)';
    g.fillRect(0, 0, W, H);
    const k = Math.min(1, t / .6);
    node(L[0], L[1], .6 + .4 * Math.sin(t * 6) * .2 + .4, a1);
    node(R[0], R[1], .6 + .4 * Math.cos(t * 6) * .2 + .4, a2);
    // köprü
    const gr = g.createLinearGradient(L[0], 0, R[0], 0);
    gr.addColorStop(0, `rgba(${a1},.9)`);
    gr.addColorStop(1, `rgba(${a2},.9)`);
    g.strokeStyle = gr;
    g.lineWidth = 2.4 * d;
    g.beginPath();
    g.moveTo(L[0], L[1]);
    g.lineTo(L[0] + (R[0] - L[0]) * k, L[1]);
    g.stroke();
    // akan ışık
    for (let i = 0; i < 6; i++) {
      const p = ((t * .9 + i / 6) % 1) * k;
      g.fillStyle = `rgba(255,255,255,${.9 - i * .1})`;
      g.beginPath();
      g.arc(L[0] + (R[0] - L[0]) * p, L[1], 2.6 * d, 0, 6.283);
      g.fill();
    }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
  return finish(el, 2600, done);
}

// ------------------------------------------------------------ sinematik açılışlar
// bigbang · constellation · goldring · nebula · hyperspace (klasik açılış: intro)
export const CINE = { classic: 'Klasik', bigbang: 'Big Bang', constellation: 'Takımyıldız', goldring: 'Altın Halka', nebula: 'Nebula', hyperspace: 'Hiperuzay' };
const GOLD = '232,194,122', VIO = '123,92,255', CYAN = '79,216,255';
function orbAt(g, x, y, r, a = 1) {
  const gl = g.createRadialGradient(x, y, 0, x, y, r * 3.2);
  gl.addColorStop(0, `rgba(${VIO},${.55 * a})`); gl.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 3.2, 0, 6.283); g.fill();
  const s = g.createRadialGradient(x - r * .35, y - r * .4, r * .05, x, y, r);
  s.addColorStop(0, `rgba(255,255,255,${a})`); s.addColorStop(.25, `rgba(166,236,255,${a})`); s.addColorStop(.6, `rgba(106,92,255,${a})`); s.addColorStop(1, `rgba(34,16,79,${a})`);
  g.fillStyle = s; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
}
function titleIn(title, sub, at, text = 'Kişisel yapay zekân') {
  title.style.fontSize = 'clamp(34px,6vw,72px)';
  setTimeout(() => letters(title, 'LYRA', 120), at);
  setTimeout(() => { sub.textContent = text; sub.classList.add('in'); }, at + 600);
}
const ease3 = k => 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3);
const clamp01 = k => Math.max(0, Math.min(1, k));

export function cinematic(el, kind, done) {
  if (kind === 'classic' || !CINE[kind]) return intro(el, done);
  const { c, g, d, title, sub } = overlayCanvas(el);
  const W = c.width, H = c.height, cx = W / 2, cy = H * .4, R = Math.min(W, H);
  const t0 = performance.now();
  let ms = 4200;
  const inner = el.querySelector('.ov-inner'); if (inner) inner.style.marginTop = '30vh';
  let frame;
  if (kind === 'bigbang') {
    const P = Array.from({ length: 700 }, () => { const a = Math.random() * 6.283, v = (.2 + Math.random() ** 2 * 1.6) * R; return { a, v, s: .6 + Math.random() * 1.8, h: Math.random() }; });
    titleIn(title, sub, 2000);
    frame = t => {
      g.fillStyle = 'rgba(2,2,6,.42)'; g.fillRect(0, 0, W, H);
      if (t < 1200) { // yoğunlaşan nokta
        const k = t / 1200, r = (2 + k * k * 10) * d;
        g.fillStyle = `rgba(255,255,255,${.4 + .6 * k})`; g.beginPath(); g.arc(cx, cy, r, 0, 6.283); g.fill();
        const gl = g.createRadialGradient(cx, cy, 0, cx, cy, r * 12); gl.addColorStop(0, `rgba(${CYAN},${.5 * k})`); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
        return;
      }
      const k = (t - 1200) / 2400, e = ease3(k);
      if (t < 1500) { g.fillStyle = `rgba(255,255,255,${1 - (t - 1200) / 300})`; g.fillRect(0, 0, W, H); } // flaş
      // şok dalgası
      g.strokeStyle = `rgba(${GOLD},${.6 * (1 - e)})`; g.lineWidth = 3 * d; g.beginPath(); g.arc(cx, cy, e * R * .9, 0, 6.283); g.stroke();
      for (const p of P) {
        const r = p.v * e, x = cx + Math.cos(p.a) * r, y = cy + Math.sin(p.a) * r;
        const tail = p.v * .06 * (1 - e);
        g.strokeStyle = p.h < .5 ? `rgba(${CYAN},${.9 - .6 * e})` : p.h < .8 ? `rgba(${VIO},${.9 - .6 * e})` : `rgba(${GOLD},${.9 - .5 * e})`;
        g.lineWidth = p.s * d; g.beginPath(); g.moveTo(x, y); g.lineTo(x - Math.cos(p.a) * tail, y - Math.sin(p.a) * tail); g.stroke();
      }
      orbAt(g, cx, cy, R * .075 * ease3((t - 1500) / 900), clamp01((t - 1500) / 600));
    };
  } else if (kind === 'constellation') {
    const S = Array.from({ length: 260 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.4 + .3, p: Math.random() * 6 }));
    const s = R * .42, ox = cx - s / 2, oy = cy - s * .55;
    const K = [[.5, .12], [.63, .05], [.56, .3], [.66, .52], [.47, .66], [.38, .46]].map(([x, y]) => [ox + x * s, oy + y * s]);
    const L = [[0, 1], [0, 2], [2, 3], [3, 4], [4, 5], [5, 2]];
    titleIn(title, sub, 2300);
    frame = t => {
      g.fillStyle = '#030409'; g.fillRect(0, 0, W, H);
      for (const q of S) { g.fillStyle = `rgba(220,232,255,${.25 + .35 * Math.sin(t / 600 + q.p) ** 2})`; g.fillRect(q.x, q.y, q.r * d, q.r * d); }
      K.forEach(([x, y], i) => {
        const k = ease3((t - 200 - i * 180) / 500); if (k <= 0) return;
        const gl = g.createRadialGradient(x, y, 0, x, y, 26 * d * k); gl.addColorStop(0, `rgba(${GOLD},${.9 * k})`); gl.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gl; g.beginPath(); g.arc(x, y, 26 * d * k, 0, 6.283); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, (i ? 2.6 : 4) * d * k, 0, 6.283); g.fill();
      });
      L.forEach(([a, b], i) => {
        const k = ease3((t - 1200 - i * 150) / 450); if (k <= 0) return;
        g.strokeStyle = `rgba(${GOLD},.75)`; g.lineWidth = 1.6 * d; g.beginPath(); g.moveTo(K[a][0], K[a][1]);
        g.lineTo(K[a][0] + (K[b][0] - K[a][0]) * k, K[a][1] + (K[b][1] - K[a][1]) * k); g.stroke();
      });
      const m = ease3((t - 2300) / 900); // takımyıldız ışığa dönüşür
      if (m > 0) { g.fillStyle = `rgba(3,4,9,${.85 * m})`; g.fillRect(0, 0, W, H); orbAt(g, cx, cy, R * .07 * m, m); }
    };
  } else if (kind === 'goldring') {
    titleIn(title, sub, 1900);
    title.style.color = '#f3d593'; title.style.textShadow = '0 0 40px rgba(232,194,122,.6)';
    frame = t => {
      g.fillStyle = '#050407'; g.fillRect(0, 0, W, H);
      const rr = R * .22, k = ease3(t / 1100);
      const gl = g.createRadialGradient(cx, cy, 0, cx, cy, rr * 2.4); gl.addColorStop(0, `rgba(${GOLD},${.16 * k})`); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
      // halka kendini çizer, ucunda kıvılcım
      const a0 = -Math.PI / 2, a1 = a0 + k * 6.283;
      const grd = g.createLinearGradient(cx - rr, cy - rr, cx + rr, cy + rr); grd.addColorStop(0, '#fff3d1'); grd.addColorStop(.45, '#e8c27a'); grd.addColorStop(.7, '#9c6a25'); grd.addColorStop(1, '#f3d593');
      g.strokeStyle = grd; g.lineWidth = 5 * d; g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy, rr, a0, a1); g.stroke();
      if (k < 1) { const x = cx + Math.cos(a1) * rr, y = cy + Math.sin(a1) * rr; const sp = g.createRadialGradient(x, y, 0, x, y, 30 * d); sp.addColorStop(0, 'rgba(255,255,255,1)'); sp.addColorStop(1, 'rgba(255,220,150,0)'); g.fillStyle = sp; g.beginPath(); g.arc(x, y, 30 * d, 0, 6.283); g.fill(); }
      // ikinci halka eğik döner
      const k2 = ease3((t - 900) / 900);
      if (k2 > 0) { g.save(); g.translate(cx, cy); g.rotate(-.42 + t / 4000); g.scale(1, .28); g.strokeStyle = `rgba(${GOLD},${.85 * k2})`; g.lineWidth = 3 * d; g.beginPath(); g.arc(0, 0, rr * 1.35, 0, 6.283 * k2); g.stroke(); g.restore(); }
      orbAt(g, cx, cy, rr * .55 * ease3((t - 1100) / 700), clamp01((t - 1100) / 500));
      // ışık süpürmesi
      const sw = (t - 1500) / 900;
      if (sw > 0 && sw < 1) { const x = -W * .2 + sw * W * 1.4; const lg = g.createLinearGradient(x - 160 * d, 0, x + 160 * d, 0); lg.addColorStop(0, 'rgba(255,240,200,0)'); lg.addColorStop(.5, 'rgba(255,240,200,.12)'); lg.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = lg; g.fillRect(0, 0, W, H); }
    };
  } else if (kind === 'nebula') {
    const B = Array.from({ length: 26 }, (_, i) => ({ x: Math.random() * W, y: Math.random() * H, r: (.2 + Math.random() * .35) * R, c: [VIO, CYAN, '255,122,217', GOLD][i % 4], vx: (Math.random() - .5) * .04 * d, vy: (Math.random() - .5) * .04 * d }));
    titleIn(title, sub, 2100);
    frame = t => {
      g.fillStyle = '#04030a'; g.fillRect(0, 0, W, H);
      const pull = ease3((t - 900) / 1600); // bulut merkeze çekilir
      g.globalCompositeOperation = 'lighter';
      for (const b of B) {
        const x = b.x + b.vx * t, y = b.y + b.vy * t;
        const px = x + (cx - x) * pull * .75, py = y + (cy - y) * pull * .75, r = b.r * (1 - pull * .6);
        const gl = g.createRadialGradient(px, py, 0, px, py, r); gl.addColorStop(0, `rgba(${b.c},${.16 * ease3(t / 900)})`); gl.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gl; g.beginPath(); g.arc(px, py, r, 0, 6.283); g.fill();
      }
      // ışık huzmeleri
      const rk = ease3((t - 1600) / 900);
      if (rk > 0) for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + t / 5000, ex = cx + Math.cos(a) * R, ey = cy + Math.sin(a) * R; const lg = g.createLinearGradient(cx, cy, ex, ey); lg.addColorStop(0, `rgba(255,255,255,${.06 * rk})`); lg.addColorStop(1, 'rgba(255,255,255,0)'); g.strokeStyle = lg; g.lineWidth = (14 + (i % 3) * 10) * d; g.beginPath(); g.moveTo(cx, cy); g.lineTo(ex, ey); g.stroke(); }
      g.globalCompositeOperation = 'source-over';
      orbAt(g, cx, cy, R * .075 * ease3((t - 1500) / 900), clamp01((t - 1500) / 700));
    };
  } else if (kind === 'hyperspace') {
    const Z = Array.from({ length: 900 }, () => ({ x: (Math.random() - .5) * W * 2, y: (Math.random() - .5) * H * 2, z: Math.random() * 1 + .05 }));
    titleIn(title, sub, 2200);
    frame = (t, dt) => {
      const warp = t < 1650 ? ease3(t / 1650) : Math.max(0, 1 - (t - 1650) / 400);
      g.fillStyle = `rgba(2,3,8,${t < 1650 ? .3 : .6})`; g.fillRect(0, 0, W, H);
      const sp = (.002 + warp * .028) * dt / 16;
      for (const p of Z) {
        const z0 = p.z; p.z -= sp; if (p.z <= .02) { p.z = 1; p.x = (Math.random() - .5) * W * 2; p.y = (Math.random() - .5) * H * 2; continue; }
        const x1 = cx + p.x / z0 * .25, y1 = cy + p.y / z0 * .25, x2 = cx + p.x / p.z * .25, y2 = cy + p.y / p.z * .25;
        const a = clamp01(1 - p.z);
        g.strokeStyle = warp > .3 ? `rgba(${Math.random() < .3 ? CYAN : '220,230,255'},${a})` : `rgba(220,230,255,${a})`;
        g.lineWidth = (1 + (1 - p.z) * 1.6) * d; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2 + (x2 - x1) * warp * 6, y2 + (y2 - y1) * warp * 6); g.stroke();
      }
      if (t > 1650 && t < 1900) { g.fillStyle = `rgba(200,230,255,${(1 - (t - 1650) / 250) * .8})`; g.fillRect(0, 0, W, H); }
      orbAt(g, cx, cy, R * .075 * ease3((t - 1750) / 800), clamp01((t - 1750) / 500));
    };
  }
  let last = t0;
  const loop = now => {
    if (el.hidden) return;
    frame(now - t0, Math.min(50, now - last)); last = now;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return finish(el, ms, () => { title.style.color = ''; title.style.textShadow = ''; done && done(); });
}
