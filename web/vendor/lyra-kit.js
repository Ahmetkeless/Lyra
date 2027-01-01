/* Lyra Kit 1 — Lyra Studio'nun denenmiş yapı taşları. Tek genel nesne: LK */
(function (w) {
  'use strict';
  var d = document, LK = {}, TAU = Math.PI * 2;
  LK.TAU = TAU;
  LK.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  LK.lerp = function (a, b, t) { return a + (b - a) * t; };
  LK.damp = function (a, b, k, dt) { return LK.lerp(a, b, 1 - Math.exp(-k * dt)); };
  LK.dist = function (a, b) { return Math.hypot(a.x - b.x, a.y - b.y); };
  LK.rand = function (a, b) { if (b === undefined) { b = a; a = 0; } return a + Math.random() * (b - a); };
  LK.irand = function (a, b) { return Math.floor(LK.rand(a, b + 1)); };
  LK.pick = function (l) { return l[Math.floor(Math.random() * l.length)]; };
  LK.shuffle = function (l) { l = l.slice(); for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = l[i]; l[i] = l[j]; l[j] = t; } return l; };
  LK.rng = function (seed) { var s = seed >>> 0 || 1; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  LK.hitRect = function (a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; };
  LK.hitCircle = function (a, b) { var r = a.r + b.r, x = a.x - b.x, y = a.y - b.y; return x * x + y * y < r * r; };
  LK.hitCircleRect = function (c, r) { var x = LK.clamp(c.x, r.x, r.x + r.w) - c.x, y = LK.clamp(c.y, r.y, r.y + r.h) - c.y; return x * x + y * y < c.r * c.r; };
  LK.ease = {
    in: function (t) { return t * t * t; }, out: function (t) { return 1 - Math.pow(1 - t, 3); }, inOut: function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
    back: function (t) { var c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
    bounce: function (t) { var n = 7.5625, q = 2.75; if (t < 1 / q) return n * t * t; if (t < 2 / q) return n * (t -= 1.5 / q) * t + .75; if (t < 2.5 / q) return n * (t -= 2.25 / q) * t + .9375; return n * (t -= 2.625 / q) * t + .984375; },
    elastic: function (t) { return t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - .75) * TAU / 3) + 1; }
  };
  // ---- kalıcı kayıt (depolama kapalıysa bellekte)
  var mem = {};
  LK.store = {
    get: function (k, def) { try { var v = localStorage.getItem('lk.' + k); return v === null ? (k in mem ? mem[k] : def) : JSON.parse(v); } catch (e) { return k in mem ? mem[k] : def; } },
    set: function (k, v) { mem[k] = v; try { localStorage.setItem('lk.' + k, JSON.stringify(v)); } catch (e) { } }
  };
  // ---- ses: dosyasız, sentezlenir. İlk dokunuşta açılır.
  var ac = null, master = null, muted = LK.store.get('muted', false), musicOn = null;
  function audio() { if (!ac) { try { ac = new (w.AudioContext || w.webkitAudioContext)(); master = ac.createDynamicsCompressor(); var g = ac.createGain(); g.gain.value = .6; master.connect(g); g.connect(ac.destination); } catch (e) { return null; } } if (ac.state === 'suspended') ac.resume().catch(function () { }); return ac; }
  function tone(o) {
    if (muted || !audio()) return; var t = ac.currentTime + (o.at || 0), g = ac.createGain(), dur = o.dur || .15, v = o.vol === undefined ? .3 : o.vol, src;
    if (o.type === 'noise') { var n = Math.max(1, Math.floor(ac.sampleRate * dur)), b = ac.createBuffer(1, n, ac.sampleRate), c = b.getChannelData(0); for (var i = 0; i < n; i++) c[i] = Math.random() * 2 - 1; src = ac.createBufferSource(); src.buffer = b; var f = ac.createBiquadFilter(); f.type = o.filter || 'lowpass'; f.frequency.setValueAtTime(o.freq || 1200, t); if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur); src.connect(f); f.connect(g); }
    else { src = ac.createOscillator(); src.type = o.type || 'sine'; src.frequency.setValueAtTime(o.freq || 440, t); if (o.to) src.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur); src.connect(g); }
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, v), t + (o.attack || .006)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); g.connect(master); src.start(t); src.stop(t + dur + .02);
  }
  LK.tone = tone;
  var SFX = {
    click: [{ type: 'triangle', freq: 620, to: 880, dur: .06, vol: .18 }], coin: [{ type: 'square', freq: 988, dur: .07, vol: .12 }, { type: 'square', freq: 1319, dur: .22, vol: .12, at: .07 }],
    jump: [{ type: 'sine', freq: 260, to: 620, dur: .18, vol: .26 }], hit: [{ type: 'noise', freq: 1800, to: 200, dur: .16, vol: .34 }, { type: 'square', freq: 180, to: 70, dur: .14, vol: .18 }],
    shoot: [{ type: 'sawtooth', freq: 880, to: 160, dur: .13, vol: .14 }], boom: [{ type: 'noise', freq: 900, to: 60, dur: .6, vol: .5 }, { type: 'sine', freq: 120, to: 34, dur: .5, vol: .45 }],
    power: [0, 1, 2, 3].map(function (i) { return { type: 'triangle', freq: [523, 659, 784, 1047][i], dur: .16, vol: .2, at: i * .07 }; }), win: [0, 1, 2, 3, 4].map(function (i) { return { type: 'triangle', freq: [523, 659, 784, 1047, 1319][i], dur: i === 4 ? .6 : .18, vol: .24, at: i * .11 }; }),
    lose: [0, 1, 2].map(function (i) { return { type: 'sine', freq: [392, 330, 220][i], to: [370, 300, 150][i], dur: .3, vol: .26, at: i * .2 }; }), tick: [{ type: 'sine', freq: 1200, dur: .03, vol: .1 }], error: [{ type: 'square', freq: 160, dur: .16, vol: .14 }]
  };
  LK.sfx = function (n, o) { (SFX[n] || SFX.click).forEach(function (s) { var x = {}; for (var k in s) x[k] = s[k]; if (o && o.pitch) { x.freq *= o.pitch; if (x.to) x.to *= o.pitch; } if (o && o.vol !== undefined) x.vol *= o.vol; tone(x); }); };
  /** Yumuşak arka plan müziği: LK.music({root:57, scale:[0,3,5,7,10], bpm:92}) ; LK.music(null) durdurur */
  LK.music = function (o) { if (musicOn) { clearInterval(musicOn); musicOn = null; } if (!o) return; var sc = o.scale || [0, 3, 5, 7, 10], root = o.root || 57, i = 0, st = 60 / (o.bpm || 90) / 2, r = LK.rng(o.seed || 7); musicOn = setInterval(function () { if (muted || !ac || d.hidden) return; var f = function (n) { return 440 * Math.pow(2, (n - 69) / 12); }; if (i % 8 === 0) tone({ type: 'sine', freq: f(root - 12 + sc[(i / 8) % sc.length | 0]), dur: st * 7, vol: .10, attack: .08 }); if (r() < .62) tone({ type: 'triangle', freq: f(root + 12 + sc[r() * sc.length | 0]), dur: st * 2.4, vol: .045, attack: .02 }); i++; }, st * 1000); };
  LK.mute = function (v) { if (v === undefined) v = !muted; muted = v; LK.store.set('muted', v); return v; }; LK.isMuted = function () { return muted; };
  ['pointerdown', 'keydown'].forEach(function (e) { w.addEventListener(e, function () { audio(); }, { passive: true }); });
  LK.vibrate = function (ms) { try { navigator.vibrate && navigator.vibrate(ms || 12); } catch (e) { } };
  // ---- parçacıklar
  LK.Particles = function (max) { this.max = max || 600; this.p = []; };
  LK.Particles.prototype = {
    burst: function (x, y, o) { o = o || {}; var n = o.count || 16; for (var i = 0; i < n && this.p.length < this.max; i++) { var a = (o.angle || 0) + LK.rand(-1, 1) * (o.spread === undefined ? Math.PI : o.spread), s = LK.rand(o.min || 40, o.max || 220), l = LK.rand((o.life || .7) * .5, o.life || .7); this.p.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: l, L: l, r: LK.rand(o.size ? o.size * .4 : 1.5, o.size || 4), c: o.colors ? LK.pick(o.colors) : o.color || '#fff', g: o.gravity || 0, f: o.drag === undefined ? 1.6 : o.drag, glow: o.glow !== false }); } },
    update: function (dt) { for (var i = this.p.length - 1; i >= 0; i--) { var q = this.p[i]; q.l -= dt; if (q.l <= 0) { this.p[i] = this.p[this.p.length - 1]; this.p.pop(); continue; } var k = Math.exp(-q.f * dt); q.vx *= k; q.vy = q.vy * k + q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; } },
    draw: function (g) { g.save(); for (var i = 0; i < this.p.length; i++) { var q = this.p[i], a = q.l / q.L; g.globalCompositeOperation = q.glow ? 'lighter' : 'source-over'; g.globalAlpha = a; g.fillStyle = q.c; g.beginPath(); g.arc(q.x, q.y, Math.max(.1, q.r * (.4 + .6 * a)), 0, TAU); g.fill(); } g.restore(); }
  };
  /** Uçan yazılar: "+10" gibi */
  LK.Floaters = function () { this.p = []; };
  LK.Floaters.prototype = { add: function (x, y, t, c, s) { this.p.push({ x: x, y: y, t: t, c: c || '#fff', s: s || 22, l: 1 }); }, update: function (dt) { this.p = this.p.filter(function (q) { q.l -= dt * 1.2; q.y -= 46 * dt; return q.l > 0; }); }, draw: function (g) { g.save(); g.textAlign = 'center'; for (var i = 0; i < this.p.length; i++) { var q = this.p[i]; g.globalAlpha = Math.min(1, q.l * 2); g.fillStyle = q.c; g.font = '800 ' + q.s + 'px system-ui,sans-serif'; g.fillText(q.t, q.x, q.y); } g.restore(); } };
  /**
   * Oyun iskeleti. LK.game({ parent, width, height, fit:'contain'|'fill', background, update(dt,G), draw(ctx,G), touch:['left','right','a'] })
   * G: ctx, w, h, keys, pressed(k), axis(), pointer{x,y,down,justDown}, shake(n), slow(s,sec), time, paused, pause(), resume(), stop()
   */
  LK.game = function (o) {
    var c = d.createElement('canvas'), g = c.getContext('2d', { alpha: false }), host = o.parent || d.body, G = { ctx: g, canvas: c, w: o.width || 960, h: o.height || 540, keys: {}, time: 0, paused: false, pointer: { x: 0, y: 0, down: false, justDown: false } };
    c.style.cssText = 'display:block;position:absolute;touch-action:none;user-select:none;-webkit-user-select:none'; if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; host.insertBefore(c, host.firstChild);
    var sc = 1, just = {}, shake = 0, slow = 0, slowF = 1, raf = 0, last = 0, alive = true, stick = null;
    function size() { var W = host.clientWidth || w.innerWidth, H = host.clientHeight || w.innerHeight, r = Math.min(w.devicePixelRatio || 1, 2); if (o.fit === 'fill') { sc = Math.min(W / (o.width || W), H / (o.height || H)); if (!isFinite(sc) || sc <= 0) sc = 1; G.w = W / sc; G.h = H / sc; } else sc = Math.min(W / G.w, H / G.h); var cw = G.w * sc, ch = G.h * sc; c.width = Math.max(1, Math.round(cw * r)); c.height = Math.max(1, Math.round(ch * r)); c.style.width = cw + 'px'; c.style.height = ch + 'px'; c.style.left = (W - cw) / 2 + 'px'; c.style.top = (H - ch) / 2 + 'px'; G.scale = sc; G.dpr = r; if (o.resize) o.resize(G); }
    var map = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'a', Enter: 'enter', KeyX: 'b', ShiftLeft: 'b', KeyP: 'pause', Escape: 'pause' };
    function set(k, v) { if (v && !G.keys[k]) just[k] = 1; G.keys[k] = v; }
    function kd(e) { if (/INPUT|TEXTAREA|SELECT/.test((d.activeElement || {}).tagName || '')) return; var k = map[e.code]; if (k) { if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (!e.repeat) set(k, true); } if (!e.repeat) { just[e.code] = 1; if (o.key) o.key(k || e.code, G); } G.keys[e.code] = true; }
    function ku(e) { var k = map[e.code]; if (k) set(k, false); G.keys[e.code] = false; }
    function pt(e) { var r = c.getBoundingClientRect(); G.pointer.x = (e.clientX - r.left) / sc; G.pointer.y = (e.clientY - r.top) / sc; }
    c.addEventListener('pointerdown', function (e) { pt(e); G.pointer.down = true; G.pointer.justDown = true; try { c.setPointerCapture(e.pointerId); } catch (x) { } }); c.addEventListener('pointermove', pt); ['pointerup', 'pointercancel'].forEach(function (n) { c.addEventListener(n, function (e) { pt(e); G.pointer.down = false; }); });
    w.addEventListener('keydown', kd); w.addEventListener('keyup', ku); w.addEventListener('blur', function () { G.keys = {}; }); d.addEventListener('visibilitychange', function () { if (d.hidden && o.autoPause !== false) { if (!G.paused && o.onHide) o.onHide(G); last = 0; } });
    if (w.ResizeObserver) new ResizeObserver(size).observe(host); w.addEventListener('resize', size); size();
    G.pressed = function (k) { return !!just[k]; }; G.axis = function () { var x = (G.keys.right ? 1 : 0) - (G.keys.left ? 1 : 0), y = (G.keys.down ? 1 : 0) - (G.keys.up ? 1 : 0); if (stick && (stick.x || stick.y)) { x = stick.x; y = stick.y; } var l = Math.hypot(x, y); return l > 1 ? { x: x / l, y: y / l } : { x: x, y: y }; };
    G.shake = function (n) { shake = Math.max(shake, n || 8); }; G.slow = function (f, s) { slowF = f; slow = s || .2; }; G.pause = function () { G.paused = true; }; G.resume = function () { G.paused = false; last = 0; }; G.stop = function () { alive = false; cancelAnimationFrame(raf); };
    if (o.touch !== false && (w.matchMedia && matchMedia('(pointer:coarse)').matches || o.touch === 'always')) stick = LK.touchpad(host, G, set, o.touch === true || o.touch === undefined || o.touch === 'always' ? { stick: true, buttons: ['a'] } : o.touch);
    function frame(t) {
      if (!alive) return; raf = requestAnimationFrame(frame); if (!last) { last = t; } var dt = Math.min(.05, (t - last) / 1000); last = t; if (dt <= 0) return;
      if (slow > 0) { slow -= dt; dt *= slowF; }
      if (!G.paused) { var n = Math.max(1, Math.ceil(dt / (1 / 60) - .001)); for (var i = 0; i < n; i++) { G.time += dt / n; o.update && o.update(dt / n, G); just = {}; G.pointer.justDown = false; } }
      var k = sc * G.dpr, sx = 0, sy = 0; if (shake > .2) { sx = LK.rand(-shake, shake); sy = LK.rand(-shake, shake); shake *= Math.exp(-9 * Math.min(.05, dt || .016)); } else shake = 0;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = o.background || '#0b0d14'; g.fillRect(0, 0, c.width, c.height); g.setTransform(k, 0, 0, k, sx * k, sy * k); g.save(); o.draw && o.draw(g, G); g.restore();
    }
    raf = requestAnimationFrame(frame); return G;
  };
  /** Dokunmatik kumanda: solda çubuk ya da yön tuşları, sağda düğmeler */
  LK.touchpad = function (host, G, set, o) {
    var s = { x: 0, y: 0 }, el = d.createElement('div'); el.className = 'lk-pad'; el.style.cssText = 'position:absolute;left:0;right:0;bottom:0;display:flex;justify-content:space-between;align-items:flex-end;padding:18px max(18px,env(safe-area-inset-right)) calc(18px + env(safe-area-inset-bottom)) max(18px,env(safe-area-inset-left));pointer-events:none;z-index:20;-webkit-user-select:none;user-select:none';
    var bs = 'pointer-events:auto;touch-action:none;border-radius:50%;background:rgba(255,255,255,.10);border:1.5px solid rgba(255,255,255,.28);color:#fff;font:700 20px system-ui;display:grid;place-items:center;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)';
    var L = d.createElement('div'), R = d.createElement('div'); R.style.cssText = 'display:flex;gap:14px'; el.appendChild(L); el.appendChild(R);
    if (Array.isArray(o)) { var dirs = o.filter(function (k) { return /left|right|up|down/.test(k); }); o = { stick: false, dirs: dirs, buttons: o.filter(function (k) { return dirs.indexOf(k) < 0; }) }; }
    function btn(k, lab) { var b = d.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', lab); b.textContent = lab; b.style.cssText = bs + ';width:68px;height:68px'; b.addEventListener('pointerdown', function (e) { e.preventDefault(); set(k, true); b.style.background = 'rgba(255,255,255,.3)'; LK.vibrate(8); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { b.addEventListener(n, function () { set(k, false); b.style.background = 'rgba(255,255,255,.10)'; }); }); return b; }
    if (o.stick) { var base = d.createElement('div'), nub = d.createElement('div'); base.style.cssText = bs + ';width:122px;height:122px;position:relative'; nub.style.cssText = 'position:absolute;width:54px;height:54px;left:32px;top:32px;border-radius:50%;background:rgba(255,255,255,.55)'; base.appendChild(nub); var mv = function (e) { var r = base.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / 46, y = (e.clientY - r.top - r.height / 2) / 46, l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } s.x = Math.abs(x) < .15 ? 0 : x; s.y = Math.abs(y) < .15 ? 0 : y; nub.style.transform = 'translate(' + x * 36 + 'px,' + y * 36 + 'px)'; set('left', x < -.4); set('right', x > .4); set('up', y < -.4); set('down', y > .4); }; base.addEventListener('pointerdown', function (e) { e.preventDefault(); base.setPointerCapture(e.pointerId); mv(e); base._on = 1; }); base.addEventListener('pointermove', function (e) { if (base._on) mv(e); }); ['pointerup', 'pointercancel'].forEach(function (n) { base.addEventListener(n, function () { base._on = 0; s.x = s.y = 0; nub.style.transform = ''; ['left', 'right', 'up', 'down'].forEach(function (k) { set(k, false); }); }); }); L.appendChild(base); }
    else { L.style.cssText = 'display:flex;gap:12px'; (o.dirs || []).forEach(function (k) { L.appendChild(btn(k, { left: '◀', right: '▶', up: '▲', down: '▼' }[k])); }); }
    (o.buttons || []).forEach(function (k) { R.appendChild(btn(k, k === 'a' ? 'A' : k === 'b' ? 'B' : k)); }); host.appendChild(el); return s;
  };
  /** Sayı akıtma: LK.count(el, 0, 1250, 900) */
  LK.count = function (el, a, b, ms, f) { var t0 = performance.now(), loc = new Intl.NumberFormat('tr-TR'); (function s(t) { var k = LK.clamp((t - t0) / (ms || 800), 0, 1), v = LK.lerp(a, b, LK.ease.out(k)); el.textContent = f ? f(v) : loc.format(Math.round(v)); if (k < 1) requestAnimationFrame(s); })(t0); };
  LK.confetti = function (o) { o = o || {}; var c = d.createElement('canvas'), g = c.getContext('2d'); c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999'; c.width = innerWidth; c.height = innerHeight; d.body.appendChild(c); var p = [], cs = o.colors || ['#ffd166', '#06d6a0', '#4cc9f0', '#f72585', '#fff']; for (var i = 0; i < 140; i++) p.push({ x: LK.rand(c.width), y: LK.rand(-c.height * .5, 0), v: LK.rand(160, 420), s: LK.rand(5, 11), a: LK.rand(TAU), w: LK.rand(-5, 5), c: LK.pick(cs) }); var t0 = performance.now(), l = t0; (function f(t) { var dt = Math.min(.05, (t - l) / 1000); l = t; g.clearRect(0, 0, c.width, c.height); p.forEach(function (q) { q.y += q.v * dt; q.x += Math.sin(t / 400 + q.a) * 40 * dt; q.a += q.w * dt; g.save(); g.translate(q.x, q.y); g.rotate(q.a); g.fillStyle = q.c; g.fillRect(-q.s / 2, -q.s / 4, q.s, q.s / 2); g.restore(); }); if (t - t0 < 3600) requestAnimationFrame(f); else c.remove(); })(t0); };
  LK.toast = function (m, ms) { var e = d.createElement('div'); e.setAttribute('role', 'status'); e.textContent = m; e.style.cssText = 'position:fixed;left:50%;bottom:calc(26px + env(safe-area-inset-bottom));transform:translate(-50%,20px);opacity:0;transition:.28s cubic-bezier(.2,.9,.3,1);background:rgba(18,20,28,.94);color:#fff;font:500 15px system-ui;padding:12px 20px;border-radius:999px;z-index:9998;max-width:84vw;box-shadow:0 10px 40px rgba(0,0,0,.35)'; d.body.appendChild(e); requestAnimationFrame(function () { e.style.opacity = 1; e.style.transform = 'translate(-50%,0)'; }); setTimeout(function () { e.style.opacity = 0; e.style.transform = 'translate(-50%,16px)'; setTimeout(function () { e.remove(); }, 300); }, ms || 2400); };
  // ---- grafikler (SVG): LK.chart(el, {type:'bar'|'line'|'area'|'donut', labels, values|series, colors, format})
  LK.chart = function (el, o) {
    var W = el.clientWidth || 560, H = o.height || el.clientHeight || 260, cs = o.colors || ['#6aa8ff', '#5ee0c1', '#ffb85c', '#ff7eb0', '#b08cff'], f = o.format || function (v) { return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 }).format(v); }, ink = o.ink || 'currentColor', s = '', E = function (t) { return String(t).replace(/[<>&"]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]; }); }, ser = o.series || [{ name: '', values: o.values || [] }], all = ser.reduce(function (a, x) { return a.concat(x.values); }, []), max = Math.max.apply(0, all.concat(1e-9)), min = Math.min.apply(0, all.concat(0));
    if (o.type === 'donut') { var tot = all.reduce(function (a, b) { return a + b; }, 0) || 1, r = Math.min(W * .5, H) / 2 - 14, cx = r + 16, cy = H / 2, a0 = -Math.PI / 2; ser[0].values.forEach(function (v, i) { var a1 = a0 + v / tot * TAU * .9999, g = Math.min(.02, (a1 - a0) / 4); s += '<path d="M' + (cx + r * Math.cos(a0 + g)) + ',' + (cy + r * Math.sin(a0 + g)) + 'A' + r + ',' + r + ' 0 ' + (a1 - a0 > Math.PI ? 1 : 0) + ' 1 ' + (cx + r * Math.cos(a1 - g)) + ',' + (cy + r * Math.sin(a1 - g)) + '" fill="none" stroke="' + cs[i % cs.length] + '" stroke-width="' + r * .34 + '"/>'; var ly = cy + (i - (ser[0].values.length - 1) / 2) * 26; s += '<rect x="' + (cx + r * 1.17 + 22) + '" y="' + (ly - 6) + '" width="12" height="12" rx="4" fill="' + cs[i % cs.length] + '"/><text x="' + (cx + r * 1.17 + 42) + '" y="' + (ly + 5) + '" fill="' + ink + '" font-size="14">' + E(o.labels[i]) + ' <tspan opacity=".6">' + f(v) + '</tspan></text>'; a0 = a1; }); }
    else { var st = Math.pow(10, Math.floor(Math.log10((max - min) || 1))), q = (max - min) / st; st *= q > 5 ? 2 : q > 2 ? 1 : .5; var lo = Math.floor(min / st) * st, hi = Math.ceil(max / st) * st, pl = Math.max(38, f(hi).length * 8 + 12), pb = 30, pt = 14, iw = W - pl - 10, ih = H - pt - pb, X = function (i, n) { return pl + (o.type === 'bar' ? (i + .5) * iw / n : (n < 2 ? iw / 2 : i * iw / (n - 1))); }, Y = function (v) { return pt + ih * (1 - (v - lo) / ((hi - lo) || 1)); }; for (var v = lo; v <= hi + st / 9; v += st) s += '<line x1="' + pl + '" x2="' + (W - 10) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="' + ink + '" opacity=".12"/><text x="' + (pl - 8) + '" y="' + (Y(v) + 4) + '" text-anchor="end" font-size="12" fill="' + ink + '" opacity=".62">' + f(v) + '</text>'; var n = (o.labels || []).length, ev = Math.ceil(n / Math.max(1, Math.floor(iw / 58))); (o.labels || []).forEach(function (l, i) { if (i % ev === 0) s += '<text x="' + X(i, n) + '" y="' + (H - 9) + '" text-anchor="middle" font-size="12" fill="' + ink + '" opacity=".7">' + E(l) + '</text>'; });
      ser.forEach(function (x, k) { var c = cs[k % cs.length]; if (o.type === 'bar') { var bw = Math.min(56, iw / n * .68 / ser.length); x.values.forEach(function (v, i) { var y = Y(Math.max(v, 0)), h = Math.abs(Y(v) - Y(0)); s += '<rect x="' + (X(i, n) - bw * ser.length / 2 + k * bw + 1) + '" y="' + y + '" width="' + (bw - 2) + '" height="' + Math.max(1, h) + '" rx="' + Math.min(7, bw / 4) + '" fill="' + c + '"><title>' + E((o.labels || [])[i]) + ': ' + f(v) + '</title></rect>'; }); } else { var p = x.values.map(function (v, i) { return X(i, x.values.length) + ',' + Y(v); }); if (o.type === 'area') s += '<path d="M' + pl + ',' + Y(lo) + 'L' + p.join('L') + 'L' + X(x.values.length - 1, x.values.length) + ',' + Y(lo) + 'Z" fill="' + c + '" opacity=".16"/>'; s += '<path d="M' + p.join('L') + '" fill="none" stroke="' + c + '" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>'; if (x.values.length < 32) x.values.forEach(function (v, i) { s += '<circle cx="' + X(i, x.values.length) + '" cy="' + Y(v) + '" r="4" fill="' + c + '"><title>' + E((o.labels || [])[i]) + ': ' + f(v) + '</title></circle>'; }); } }); }
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="' + H + '" role="img" aria-label="' + E(o.title || 'Grafik') + '" style="font-family:inherit;display:block">' + s + '</svg>';
  };
  w.LK = LK;
})(window);
