// Lyra sesleri: lir tınısı (Karplus-Strong), Gemini sesi çalma, canlı sohbet.
import { tts, liveUrl } from './api.js';

let ctx = null;
export function audioCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// ------------------------------------------------------------ lir sesleri
const N = { E3: 164.81, B3: 246.94, A3: 220, C4: 261.63, E4: 329.63, G4: 392, A4: 440, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5 };
const MOTIFS = {
  intro: [[['A3', 0, .9], ['E4', .1], ['A4', .2], ['C5', .3, .9], ['E5', .42, .8], ['A5', .62, .5]], 1.6, .997],
  wake: [[['E4', 0, .8], ['A4', .07], ['E5', .15, .8]], .9, .995],
  on: [[['A4', 0, .8], ['E5', .05, .7]], .5, .99],
  off: [[['E5', 0, .7], ['A4', .06, .8]], .5, .99],
  send: [[['E5', 0, .45]], .35, .99],
  done: [[['A4', 0, .5], ['C5', .06, .45]], .5, .992],
  error: [[['E4', 0, .7], ['B3', .1, .7]], .7, .993],
  p0: [[['A4', 0, .85], ['E5', .12, .75], ['A5', .26, .6]], 1.3, .996],
  p1: [[['C5', 0, .8], ['E5', .08, .75], ['G5', .16, .7], ['C6', .26, .55]], 1.1, .995],
  p2: [[['E3', 0, 1], ['B3', .14, .85], ['E4', .3, .75]], 1.5, .997],
  t1: [[['C5', 0, .85], ['E5', .1, .75], ['G5', .2, .7], ['C6', .34, .6]], 1.6, .996],
  t2: [[['A4', 0, .85], ['C5', .12, .8], ['E5', .24, .75], ['A5', .42, .65]], 2, .997],
  t3: [[['A3', 0, 1], ['E4', 0, .8], ['A4', .55, .9], ['C5', .7, .8], ['E5', .85, .8], ['A5', 1.05, .75], ['E6', 1.3, .55]], 3.2, .998],
};
const cache = new Map();

function pluck(out, rate, f, at, gain, decay) {
  const start = Math.floor(at * rate);
  const P = Math.max(2, Math.round(rate / f));
  const ring = new Float32Array(P);
  for (let i = 0; i < P; i++) ring[i] = Math.random() * 2 - 1;
  // yumuşak ataka: ilk gürültüyü biraz süz
  for (let k = 0; k < 2; k++) for (let i = 1; i < P; i++) ring[i] = (ring[i] + ring[i - 1]) * .5;
  let idx = 0;
  for (let i = start; i < out.length; i++) {
    const a = ring[idx], b = ring[(idx + 1) % P];
    ring[idx] = decay * .5 * (a + b);
    idx = (idx + 1) % P;
    out[i] += a * gain;
  }
}

function render(name) {
  if (cache.has(name)) return cache.get(name);
  const [notes, dur, decay] = MOTIFS[name];
  const c = audioCtx();
  const rate = c.sampleRate;
  const len = Math.floor(rate * dur);
  const dry = new Float32Array(len);
  for (const [n, at, g = 1] of notes) {
    pluck(dry, rate, N[n], at, g * .55, decay);
    pluck(dry, rate, N[n] * 1.0035, at + .004, g * .18, decay); // ikiz tel
  }
  // gövde tınısı + yumuşak yankı
  const out = new Float32Array(len);
  let lp = 0;
  const d1 = Math.floor(rate * .11), d2 = Math.floor(rate * .23);
  for (let i = 0; i < len; i++) {
    lp += (dry[i] - lp) * .18;
    let v = dry[i] * .8 + lp * .5;
    if (i >= d1) v += out[i - d1] * .18;
    if (i >= d2) v += out[i - d2] * .1;
    out[i] = v;
  }
  let peak = 0;
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(out[i]));
  const k = peak > 0 ? .5 / peak : 1;
  const fade = Math.floor(rate * .25);
  for (let i = 0; i < len; i++) out[i] *= k * (i > len - fade ? (len - i) / fade : 1);
  const buf = c.createBuffer(1, len, rate);
  buf.copyToChannel(out, 0);
  cache.set(name, buf);
  return buf;
}

export const chime = {
  enabled: true,
  play(name, vol = .55) {
    if (!this.enabled || !MOTIFS[name]) return;
    try {
      const c = audioCtx();
      const src = c.createBufferSource();
      src.buffer = render(name);
      const g = c.createGain();
      g.gain.value = vol;
      src.connect(g).connect(c.destination);
      src.start();
    } catch (e) { /* ses kapalı */ }
  },
};

// ------------------------------------------------------------ Gemini sesi
// Gemini sesinin sonuna bazen eklenen kısa hışırtı patlamasını keser (Android'deki AudioClean ile aynı)
function cleanTail(pcm, rate) {
  const fr = Math.max(1, Math.floor(rate / 100)), n = pcm.length;
  const frames = Math.min(Math.floor(n / fr), 120);
  if (frames < 4) return pcm;
  const st = [];
  for (let k = 0; k < frames; k++) {
    const e = n - k * fr, s0 = e - fr;
    let sq = 0, d = 0;
    for (let i = s0; i < e; i++) { const v = pcm[i]; sq += v * v; if (i > s0) { const dv = v - pcm[i - 1]; d += dv * dv; } }
    st.push({ rms: Math.sqrt(sq / fr), hf: sq > 0 ? d / sq : 0 });
  }
  let k = 0, noisy = false;
  while (k < frames && st[k].rms < 300) k++;
  let j = k, steps = 0;
  while (j < frames && steps < 60 && !(st[j].rms >= 600 && st[j].hf <= .35)) { if (st[j].rms > 6000 && st[j].hf > .35) noisy = true; j++; steps++; }
  if (!noisy || j >= frames) return pcm;
  const end = Math.min(n, n - j * fr + Math.floor(rate / 50));
  const out = pcm.slice(0, end);
  const fade = Math.min(out.length, Math.floor(rate / 25));
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] = out[out.length - 1 - i] * i / fade;
  return out;
}
function toBuffer(pcm0, rate) {
  const c = audioCtx();
  const pcm = cleanTail(pcm0, rate);
  const f = new Float32Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) f[i] = pcm[i] / 32768;
  // yumuşak giriş ve çıkış: tık sesi olmasın
  const fi = Math.min(f.length >> 2, Math.floor(rate * .008)), fo = Math.min(f.length >> 2, Math.floor(rate * .03));
  for (let i = 0; i < fi; i++) f[i] *= i / fi;
  for (let i = 0; i < fo; i++) f[f.length - 1 - i] *= i / fo;
  // baştaki ve sondaki sessizliği kırp
  let a = 0, b = f.length - 1;
  while (a < f.length && Math.abs(f[a]) < .012) a++;
  while (b > a && Math.abs(f[b]) < .012) b--;
  a = Math.max(0, a - Math.floor(rate * .02));
  b = Math.min(f.length, b + Math.floor(rate * .05));
  const cut = f.subarray(a, Math.max(a + 1, b));
  const buf = c.createBuffer(1, cut.length, rate);
  buf.copyToChannel(cut, 0);
  return buf;
}

export class Speaker {
  constructor(onLevel, onSpeaking) {
    this.onLevel = onLevel;
    this.onSpeaking = onSpeaking;
    this.gen = 0;
    this.src = null;
    this.cache = new Map();
  }
  stop() {
    this.gen++;
    try { this.src && this.src.stop(); } catch (e) { /* zaten durdu */ }
    this.src = null;
    this.onSpeaking(false);
    this.onLevel(0);
  }
  /** Metni cümlelere bölüp sırayla okur; bir cümle çalarken sonrakini hazırlar. */
  async say(text, voice, turkish) {
    this.stop();
    const my = ++this.gen;
    const clean = String(text).replace(/```[\s\S]*?```/g, ' ').replace(/[*_#`>]/g, '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
    if (!clean) return;
    const parts = clean.match(/[^.!?…]+[.!?…]*\s*/g) || [clean];
    // kısa cümleleri birleştir: ses modeli çok kısa metinde tökezleyebiliyor
    const sents = [];
    for (const p of parts) {
      const s = p.trim();
      if (!s) continue;
      if (sents.length && (sents[sents.length - 1].length < 40 || s.length < 18)) sents[sents.length - 1] += ' ' + s;
      else sents.push(s);
    }
    const fetchOne = s => {
      const k = voice + '|' + s;
      if (this.cache.has(k)) return Promise.resolve(this.cache.get(k));
      return tts(s, voice, turkish).then(r => { if (s.length < 120) this.cache.set(k, r); return r; });
    };
    let next = fetchOne(sents[0]);
    for (let i = 0; i < sents.length; i++) {
      let r;
      try { r = await next; } catch (e) { if (my === this.gen) this.onSpeaking(false); throw e; }
      if (my !== this.gen) return;
      next = i + 1 < sents.length ? fetchOne(sents[i + 1]) : null;
      if (next) next.catch(() => {});
      await this.play(r, my);
      if (my !== this.gen) return;
    }
    this.onSpeaking(false);
    this.onLevel(0);
  }
  play({ pcm, rate }, my) {
    return new Promise(res => {
      const c = audioCtx();
      const src = c.createBufferSource();
      src.buffer = toBuffer(pcm, rate);
      const an = c.createAnalyser();
      an.fftSize = 512;
      src.connect(an).connect(c.destination);
      this.src = src;
      this.onSpeaking(true);
      const data = new Uint8Array(an.fftSize);
      let raf;
      const tick = () => {
        an.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) { const v = (data[i] - 128) / 128; sum += v * v; }
        this.onLevel(Math.min(1, Math.sqrt(sum / data.length) * 3.2));
        raf = requestAnimationFrame(tick);
      };
      tick();
      src.onended = () => { cancelAnimationFrame(raf); res(); };
      src.start();
      if (my !== this.gen) { try { src.stop(); } catch (e) { /* */ } }
    });
  }
}

// ------------------------------------------------------------ canlı sohbet
const LIVE_MODELS = ['models/gemini-2.5-flash-native-audio-latest', 'models/gemini-live-2.5-flash-preview'];
const WORKLET = `class P extends AudioWorkletProcessor{process(i){const c=i[0]&&i[0][0];if(c)this.port.postMessage(c.slice(0));return true}}registerProcessor('lyra-mic',P)`;

function b64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export class Live {
  constructor(cb) { this.cb = cb; this.running = false; }

  async start({ voice, turkish, system, tool }) {
    this.opts = { voice, turkish, system, tool };
    this.running = true;
    this.modelIndex = 0;
    this.noThink = true;
    this.out = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
    this.an = this.out.createAnalyser();
    this.an.fftSize = 512;
    this.an.connect(this.out.destination);
    this.nextTime = 0;
    this.sources = new Set();
    this.muteTurn = false;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    } catch (e) {
      this.running = false;
      this.cb.onClosed('mic', true);
      return;
    }
    this.connect();
  }

  connect() {
    this.ready = false;
    const ws = new WebSocket(liveUrl());
    this.ws = ws;
    ws.onopen = () => ws.send(JSON.stringify(this.setup()));
    ws.onmessage = ev => {
      if (typeof ev.data === 'string') this.handle(ev.data);
      else ev.data.text().then(t => this.handle(t));
    };
    ws.onclose = ev => this.closed((ev.code || '') + ' ' + (ev.reason || ''));
    ws.onerror = () => {};
  }

  setup() {
    const { voice, turkish, system, tool } = this.opts;
    const gen = {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } }, languageCode: turkish ? 'tr-TR' : 'en-US' },
    };
    if (this.noThink) gen.thinkingConfig = { thinkingBudget: 0 };
    return {
      setup: {
        model: LIVE_MODELS[this.modelIndex],
        generationConfig: gen,
        systemInstruction: { parts: [{ text: system }] },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        tools: tool ? [{ functionDeclarations: [tool] }] : [],
      },
    };
  }

  closed(why) {
    const was = this.ready;
    this.stopMic();
    if (!this.running) return;
    const quota = /429|quota/.test(why);
    if (!was && this.noThink && !quota) { this.noThink = false; this.connect(); return; }
    if (!was && this.modelIndex < LIVE_MODELS.length - 1 && !quota) { this.modelIndex++; this.noThink = true; this.connect(); return; }
    this.running = false;
    this.cleanup();
    this.cb.onClosed(why, !was);
  }

  async startMic() {
    const c = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
    this.inCtx = c;
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
    await c.audioWorklet.addModule(url);
    const src = c.createMediaStreamSource(this.stream);
    const node = new AudioWorkletNode(c, 'lyra-mic');
    const ratio = c.sampleRate / 16000;
    let acc = [];
    let accLen = 0;
    node.port.onmessage = e => {
      let f = e.data;
      if (ratio !== 1) {
        const n = Math.floor(f.length / ratio);
        const r = new Float32Array(n);
        for (let i = 0; i < n; i++) r[i] = f[Math.floor(i * ratio)];
        f = r;
      }
      // seviye: orb için
      let sum = 0;
      for (let i = 0; i < f.length; i++) sum += f[i] * f[i];
      if (!this.speaking) this.cb.onLevel(Math.min(1, Math.sqrt(sum / f.length) * 6));
      acc.push(f); accLen += f.length;
      if (accLen < 1600) return;
      const all = new Float32Array(accLen);
      let o = 0;
      for (const a of acc) { all.set(a, o); o += a.length; }
      acc = []; accLen = 0;
      // Lyra konuşurken mikrofon gönderilmez: kendi sesini duyup kendini kesmesin
      if (this.speaking || performance.now() < this.quietUntil) return;
      const pcm = new Int16Array(all.length);
      for (let i = 0; i < all.length; i++) pcm[i] = Math.max(-32768, Math.min(32767, all[i] * 32767));
      if (this.ws && this.ws.readyState === 1) {
        this.ws.send(JSON.stringify({ realtimeInput: { audio: { data: b64(new Uint8Array(pcm.buffer)), mimeType: 'audio/pcm;rate=16000' } } }));
      }
    };
    src.connect(node);
    this.node = node;
    this.quietUntil = 0;
  }

  stopMic() {
    try { this.node && this.node.disconnect(); } catch (e) { /* */ }
    try { this.inCtx && this.inCtx.close(); } catch (e) { /* */ }
    this.node = null; this.inCtx = null;
  }

  setSpeaking(on) {
    if (this.speaking === on) return;
    this.speaking = on;
    if (!on) this.quietUntil = performance.now() + 500;
    this.cb.onSpeaking(on);
  }

  play(bytes) {
    const n = bytes.length >> 1;
    const f = new Float32Array(n);
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let i = 0; i < n; i++) f[i] = dv.getInt16(i * 2, true) / 32768;
    const buf = this.out.createBuffer(1, n, 24000);
    buf.copyToChannel(f, 0);
    const src = this.out.createBufferSource();
    src.buffer = buf;
    src.connect(this.an);
    const t = Math.max(this.out.currentTime + .03, this.nextTime);
    src.start(t);
    this.nextTime = t + buf.duration;
    this.sources.add(src);
    src.onended = () => {
      this.sources.delete(src);
      if (!this.sources.size && this.out.currentTime >= this.nextTime - .05) this.setSpeaking(false);
    };
    this.setSpeaking(true);
    if (!this.levelLoop) {
      const data = new Uint8Array(this.an.fftSize);
      const tick = () => {
        if (!this.running) { this.levelLoop = null; return; }
        if (this.speaking) {
          this.an.getByteTimeDomainData(data);
          let s = 0;
          for (let i = 0; i < data.length; i++) { const v = (data[i] - 128) / 128; s += v * v; }
          this.cb.onLevel(Math.min(1, Math.sqrt(s / data.length) * 3.2));
        }
        this.levelLoop = requestAnimationFrame(tick);
      };
      this.levelLoop = requestAnimationFrame(tick);
    }
  }

  flushOut() {
    for (const s of this.sources) { try { s.stop(); } catch (e) { /* */ } }
    this.sources.clear();
    this.nextTime = 0;
    this.setSpeaking(false);
  }

  /** Konuşmayı anında keser. */
  interrupt() {
    this.muteTurn = true;
    this.flushOut();
  }

  async handle(raw) {
    let o;
    try { o = JSON.parse(raw); } catch (e) { return; }
    if (o.setupComplete) {
      this.ready = true;
      await this.startMic();
      this.cb.onReady();
      return;
    }
    const calls = o.toolCall && o.toolCall.functionCalls;
    if (calls) {
      const responses = [];
      for (const c of calls) {
        let result = 'failed';
        try { result = await this.cb.onAction(c.args || {}); } catch (e) { result = 'failed: ' + (e.message || e); }
        responses.push({ id: c.id, name: c.name, response: { result: String(result).slice(0, 4000) } });
      }
      if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify({ toolResponse: { functionResponses: responses } }));
    }
    const sc = o.serverContent;
    if (!sc) return;
    if (sc.interrupted) { this.flushOut(); this.cb.onInterrupted && this.cb.onInterrupted(); }
    if (sc.turnComplete || sc.interrupted) this.muteTurn = false;
    const it = sc.inputTranscription && sc.inputTranscription.text;
    if (it && it.trim() && !this.speaking) this.cb.onUserText(it);
    const ot = sc.outputTranscription && sc.outputTranscription.text;
    if (ot && ot.trim()) this.cb.onModelText(ot);
    const parts = sc.modelTurn && sc.modelTurn.parts;
    if (parts && !this.muteTurn) {
      for (const p of parts) {
        const d = p.inlineData && p.inlineData.data;
        if (!d) continue;
        const bin = atob(d);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        this.play(bytes);
      }
    }
    if (sc.turnComplete) this.cb.onTurnDone && this.cb.onTurnDone();
  }

  cleanup() {
    this.stopMic();
    this.flushOut();
    try { this.stream && this.stream.getTracks().forEach(t => t.stop()); } catch (e) { /* */ }
    try { this.out && this.out.close(); } catch (e) { /* */ }
    this.stream = null;
  }

  stop() {
    this.running = false;
    try { this.ws && this.ws.close(1000, 'bye'); } catch (e) { /* */ }
    this.ws = null;
    this.cleanup();
  }
}

// ------------------------------------------------------------ sinematik açılış sesleri
// Her açılışın kendi ses tasarımı: gerilim yükselişi, derin patlama, parıltı, pad, geçiş sesi. Tamamı sentezlenir.
function noiseBuf(c, sec) {
  const b = c.createBuffer(1, Math.floor(c.sampleRate * sec), c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
function bus(c, vol) {
  const g = c.createGain(); g.gain.value = vol;
  // yankı: kısa gecikmeli geri besleme
  const dl = c.createDelay(1); dl.delayTime.value = .19;
  const fb = c.createGain(); fb.gain.value = .32;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
  g.connect(c.destination); g.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(c.destination);
  return g;
}
function riser(c, out, t, dur, from = 200, to = 4200, vol = .35) {
  const n = c.createBufferSource(); n.buffer = noiseBuf(c, dur);
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * .92); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  n.connect(f); f.connect(g); g.connect(out); n.start(t); n.stop(t + dur);
}
function boom(c, out, t, vol = .9, f0 = 90) {
  const o = c.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(32, t + 1.6);
  const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + 2.2);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + 2.3);
  const n = c.createBufferSource(); n.buffer = noiseBuf(c, .6);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(1800, t); lp.frequency.exponentialRampToValueAtTime(120, t + .6);
  const ng = c.createGain(); ng.gain.setValueAtTime(vol * .5, t); ng.gain.exponentialRampToValueAtTime(.0001, t + .6);
  n.connect(lp); lp.connect(ng); ng.connect(out); n.start(t);
}
function tone(c, out, t, f, dur, vol = .2, type = 'sine', att = .01) {
  const o = c.createOscillator(); o.type = type; o.frequency.value = f;
  const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .05);
}
function bell(c, out, t, f, vol = .16, dur = 2.4) {
  // metalik zil: uyumsuz kısmi tonlar
  [[1, 1], [2.76, .42], [5.4, .22], [8.93, .1]].forEach(([m, a]) => tone(c, out, t, f * m, dur / Math.sqrt(m), vol * a, 'sine', .004));
}
function pad(c, out, t, freqs, dur, vol = .08) {
  for (const f of freqs) for (const d of [-6, 0, 6]) {
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(400, t); lp.frequency.linearRampToValueAtTime(2200, t + dur * .6);
    const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol / 3, t + dur * .45); g.gain.linearRampToValueAtTime(.0001, t + dur);
    o.connect(lp); lp.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .05);
  }
}
function shimmer(c, out, t, base = 1760, n = 14, span = 1.4, vol = .05) {
  for (let i = 0; i < n; i++) tone(c, out, t + Math.random() * span, base * (1 + Math.floor(Math.random() * 4) * .25) * (Math.random() < .5 ? 1 : 1.5), .7, vol, 'sine', .005);
}
function whoosh(c, out, t, dur = .9, vol = .4, up = true) {
  const n = c.createBufferSource(); n.buffer = noiseBuf(c, dur);
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
  f.frequency.setValueAtTime(up ? 300 : 5000, t); f.frequency.exponentialRampToValueAtTime(up ? 5000 : 200, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * .5); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  n.connect(f); f.connect(g); g.connect(out); n.start(t); n.stop(t + dur);
}
export function cine(kind, vol = .55) {
  try {
    const c = audioCtx(); const t = c.currentTime + .05; const o = bus(c, vol);
    const A = [220, 277.18, 329.63, 440]; // La majör
    if (kind === 'bigbang') {
      riser(c, o, t, 1.25, 120, 5200, .32);
      boom(c, o, t + 1.25, 1);
      pad(c, o, t + 1.2, [110, 164.81, 220, 277.18], 3.2, .09);
      shimmer(c, o, t + 1.4, 1760, 18, 1.6, .045);
      bell(c, o, t + 2.1, 880, .12);
    } else if (kind === 'constellation') {
      pad(c, o, t, [146.83, 220, 293.66], 4, .06);
      [0, .28, .52, .74, .94, 1.12].forEach((d, i) => bell(c, o, t + .2 + d, [880, 1108.73, 1318.51, 1760, 1318.51, 2217.46][i], .11, 2));
      shimmer(c, o, t + 1.6, 2637, 10, 1.2, .035);
      tone(c, o, t + 1.9, 110, 2.4, .2, 'sine', .2);
    } else if (kind === 'goldring') {
      tone(c, o, t, 55, 3.8, .28, 'sine', .6);
      whoosh(c, o, t + .1, 1.1, .28);
      bell(c, o, t + 1.15, 1318.51, .2, 3);
      bell(c, o, t + 1.17, 659.25, .14, 3);
      boom(c, o, t + 1.15, .55, 70);
      shimmer(c, o, t + 1.6, 3520, 8, 1, .03);
    } else if (kind === 'nebula') {
      pad(c, o, t, [110, 164.81, 220, 329.63, 440], 4.4, .09);
      A.forEach((f, i) => tone(c, o, t + .9 + i * .06, f * 2, 3, .05, 'triangle', .6));
      riser(c, o, t + .2, 1.6, 300, 2600, .12);
      bell(c, o, t + 1.8, 1760, .1, 2.4); shimmer(c, o, t + 1.9, 2093, 12, 1.4, .035);
    } else if (kind === 'hyperspace') {
      tone(c, o, t, 40, 2.2, .3, 'sawtooth', .8);
      riser(c, o, t, 1.6, 80, 7000, .38);
      whoosh(c, o, t + 1.55, .8, .5, false);
      boom(c, o, t + 1.7, .85, 80);
      pad(c, o, t + 1.7, [220, 277.18, 329.63], 2.6, .07);
      bell(c, o, t + 2.1, 1760, .1);
    }
  } catch (e) { /* ses kapalı olabilir */ }
}
