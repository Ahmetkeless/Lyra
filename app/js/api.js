// Lyra sunucusu ve masaüstü köprüsü
export const API = 'https://lyra-api.lyra-app-482.workers.dev';
export const SITE = 'https://ahmetkeless.github.io/Lyra';
const T = window.__TAURI__;
export const isApp = !!(T && T.core);

export function invoke(cmd, args = {}) {
  if (!isApp) return Promise.reject(new Error('no_app'));
  return T.core.invoke(cmd, args);
}

// Android uygulamasının içindeki Studio: hesap bilgisi adresin # kısmıyla gelir (sunucuya gitmez), saklanıp adresten silinir
(() => {
  try {
    const m = location.hash.match(/lyra-auth=([A-Za-z0-9-]{16,64})\.([A-Za-z0-9_\-.~%]+)/);
    if (m) {
      localStorage.setItem('lyra.id', JSON.stringify(m[1]));
      localStorage.setItem('lyra.session', JSON.stringify(decodeURIComponent(m[2])));
      history.replaceState(null, '', location.pathname + location.search);
    }
  } catch (e) { /* */ }
})();
export const EMBED = new URLSearchParams(location.search).get('embed') || '';

export const store = {
  get(k, d) {
    try { const v = localStorage.getItem('lyra.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; }
  },
  set(k, v) {
    try { localStorage.setItem('lyra.' + k, JSON.stringify(v)); } catch (e) { /* depolama kapalı */ }
  },
};

export function installId() {
  let id = store.get('id', '');
  if (!/^[A-Za-z0-9-]{16,64}$/.test(id)) {
    id = 'pc-' + [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
    store.set('id', id);
  }
  return id;
}

export class HttpError extends Error {
  constructor(status, body) {
    super(body || ('HTTP ' + status));
    this.status = status;
    this.body = body || '';
  }
  get kind() {
    const b = this.body;
    if (/lyra_quota/.test(b)) return 'quota';
    if (/lyra_tier/.test(b)) return 'tier';
    if (/lyra_busy/.test(b)) return 'busy';
    if (/lyra_rate/.test(b)) return 'rate';
    if (/other_device/.test(b)) return 'other_device';
    if (/need_signin/.test(b)) return 'need_signin';
    if (this.status === 0) return 'offline';
    return 'other';
  }
}

export function session() { return store.get('session', ''); }

// Seçili çalışma eforu (app.js ayarlar): sunucu modeli ve düşünmeyi efordan belirler
export const effortRef = { id: '' };
export { req as rawReq };
export function headers(model, think) {
  const h = { 'Content-Type': 'application/json', 'x-lyra-id': installId() };
  const s = session();
  if (s) h['x-lyra-session'] = s;
  if (model) h['x-lyra-model'] = model;
  if (think) h['x-lyra-think'] = think;
  if (model && model !== 'tts' && effortRef.id) h['x-lyra-effort'] = effortRef.id;
  return h;
}

async function req(path, opts = {}) {
  let r;
  try {
    r = await fetch(API + path, opts);
  } catch (e) {
    throw new HttpError(0, 'offline');
  }
  const text = await r.text();
  if (!r.ok) throw new HttpError(r.status, text);
  try { return JSON.parse(text); } catch (e) { return {}; }
}

export const getJson = path => req(path, { headers: headers() });
export const postJson = (path, body) => req(path, { method: 'POST', headers: headers(), body: JSON.stringify(body || {}) });

/**
 * Akışlı cevap. onText(parça) her yeni metinde çağrılır. Kaynak başlıklarını döner.
 * Modeli ve düşünme ayarını sunucu belirler; buradaki model adı yalnızca yoldur.
 */
export async function stream(lyraModel, think, body, onText, signal) {
  let r;
  try {
    r = await fetch(API + '/gemini/models/gemini-3-flash-preview:streamGenerateContent?alt=sse', {
      method: 'POST', headers: headers(lyraModel, think), body: JSON.stringify(body), signal,
    });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new HttpError(0, 'offline');
  }
  if (!r.ok) throw new HttpError(r.status, await r.text());
  const served = r.headers.get('x-lyra-served') || '';
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  const sources = new Set();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let nl;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line.startsWith('data:')) continue;
      let j;
      try { j = JSON.parse(line.slice(5)); } catch (e) { continue; }
      const c = j.candidates && j.candidates[0];
      if (!c) continue;
      const chunks = c.groundingMetadata && c.groundingMetadata.groundingChunks;
      if (chunks) for (const ch of chunks) if (ch.web) sources.add(ch.web.title || ch.web.uri);
      const parts = (c.content && c.content.parts) || [];
      for (const p of parts) if (!p.thought && p.text) onText(p.text);
    }
  }
  return { sources: [...sources], served };
}

/** Gemini sesi: 24 kHz 16 bit PCM döner. */
export async function tts(text, voice, turkish = true) {
  const body = (lang) => ({
    contents: [{ role: 'user', parts: [{ text }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: Object.assign({ voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } }, lang ? { languageCode: lang } : {}),
    },
  });
  const models = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts'];
  let last;
  for (const m of models) {
    for (const lang of (turkish ? ['tr-TR', null] : [null])) {
      try {
        const r = await fetch(API + '/gemini/models/' + m + ':generateContent', { method: 'POST', headers: headers('vega'), body: JSON.stringify(body(lang)) });
        if (!r.ok) {
          last = new HttpError(r.status, await r.text());
          if (r.status === 400) continue;
          if (r.status === 429 || r.status === 401 || r.status === 403) throw last;
          break;
        }
        const j = await r.json();
        const part = (j.candidates?.[0]?.content?.parts || []).find(p => p.inlineData && p.inlineData.data);
        if (!part) { last = new Error('no_audio'); break; }
        const mime = part.inlineData.mimeType || '';
        const rate = parseInt((mime.match(/rate=(\d+)/) || [])[1] || '24000', 10);
        const bin = atob(part.inlineData.data);
        // WAV gelirse yalnızca "data" bölümü okunur; başlık ve sondaki ek bilgiler ses sanılmasın
        let off = 0, end = bin.length, rt = rate;
        const u32 = o => (bin.charCodeAt(o) | bin.charCodeAt(o + 1) << 8 | bin.charCodeAt(o + 2) << 16 | bin.charCodeAt(o + 3) << 24) >>> 0;
        if (bin.slice(0, 4) === 'RIFF' && bin.length > 44) {
          const r0 = u32(24); if (r0 >= 8000 && r0 <= 48000) rt = r0;
          for (let i = 12; i + 8 <= bin.length;) { const id = bin.slice(i, i + 4), len = u32(i + 4); if (id === 'data') { off = i + 8; end = Math.min(bin.length, off + len); break; } i += 8 + len; }
        }
        const pcm = new Int16Array((end - off) >> 1);
        for (let i = 0; i < pcm.length; i++) pcm[i] = (bin.charCodeAt(off + i * 2) | (bin.charCodeAt(off + i * 2 + 1) << 8)) << 16 >> 16;
        return { pcm, rate: rt };
      } catch (e) {
        last = e;
        if (e instanceof HttpError && (e.status === 429 || e.status === 401 || e.status === 403)) throw e;
        if (!(e instanceof HttpError)) break;
      }
    }
  }
  throw last || new Error('tts_failed');
}

export function liveUrl() {
  const s = session();
  return API.replace('https://', 'wss://') + '/live?id=' + encodeURIComponent(installId()) + (s ? '&s=' + encodeURIComponent(s) : '');
}
