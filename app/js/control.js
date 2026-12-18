// Lyra kontrol merkezi: canlı izleme, rutinler ve dosya asistanı.
// Bilgisayardaki Lyra ekran karelerini telefona/web'e yollar, rutinleri zamanında çalıştırır.
import { isApp, invoke, getJson, postJson, API, installId, session } from './api.js';

let C = { pc: async () => ({}), runAgent: async () => '', agent: {}, relay: null, toast: () => {}, tier: () => 0, esc: s => s, remotePc: () => null, remote: async () => ({}) };
export function initControl(c) { C = Object.assign(C, c); }
const $ = s => document.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ------------------------------------------------------------------ canlı yayın (bilgisayar tarafı)
const live = { until: 0, on: false, viewers: 0 };
/** Sunucu: kac kisi WebSocket ile izliyor. Izleyen varsa ~30 kare/sn akisa gecer. */
export function setViewers(n) { live.viewers = Math.max(0, n | 0); if (live.viewers) liveWanted(15000); }
/** Telefon "izle" dedi ya da ajan çalışıyor: saniyede bir küçük kare gönder */
export function liveWanted(ms = 45000) { live.until = Math.max(live.until, Date.now() + ms); liveLoop(); }
async function liveLoop() {
  if (!isApp || live.on) return;
  live.on = true;
  const shot = fast => C.pc('live_shot', fast ? { w: 1280, q: 68, fast: true } : { w: 1600, q: 72 }).catch(() => null);
  const send = r => {
    const a = C.agent;
    // ekran değişmediyse aynı kareyi tekrar gönderme (yine de ara ara gönder: bağlantı canlı kalsın)
    const same = r && r.jpeg && r.jpeg.length === live.lastLen && r.jpeg.slice(-400) === live.lastTail && Date.now() - live.lastAt < (live.viewers > 0 ? 1000 : 3000);
    if (r && r.jpeg) { live.lastLen = r.jpeg.length; live.lastTail = r.jpeg.slice(-400); }
    if (same || !r || !r.jpeg || !C.relay.ws) return;
    live.lastAt = Date.now();
    try { C.relay.ws.send(JSON.stringify({ type: 'frame', jpeg: r.jpeg, running: !!a.running, task: a.running ? a.last : '', step: a.running ? (a.log[a.log.length - 1] || 'Başlıyor…') : 'Bilgisayar ekranı' })); } catch (e) { /* bir kare kaçabilir */ }
  };
  try {
    let inflight = null; // akıcı modda bir kare gönderilirken sıradaki yakalanır (boru hattı)
    while ((C.agent.running || live.viewers > 0 || Date.now() < live.until) && C.relay && C.relay.online) {
      const t0 = Date.now();
      if (live.viewers > 0) {
        const cur = inflight || shot(true);
        inflight = shot(true);
        send(await cur);
        await sleep(Math.max(0, 30 - (Date.now() - t0)));
      } else {
        if (inflight) { send(await inflight); inflight = null; }
        send(await shot(false));
        await sleep(Math.max(120, 330 - (Date.now() - t0))); // izleyen yoksa ~3 kare/sn
      }
    }
    if (inflight) await inflight;
    // son kare: görev bitti bilgisi
    try { if (C.relay && C.relay.ws) { const r = await shot(false); if (r) C.relay.ws.send(JSON.stringify({ type: 'frame', jpeg: r.jpeg, running: false, step: C.agent.log[C.agent.log.length - 1] || 'Hazır' })); } } catch (e) { /* */ }
  } finally { live.on = false; }
}

// ------------------------------------------------------------------ canlı izleme (web/iPhone tarafı)
let watchT = null;
export function liveCard() {
  return `<div class="sec">Canlı izle</div>
  <div class="card live-card"><div class="live-screen" id="pcLiveScreen"><div class="live-empty">Bilgisayarının ekranını buradan canlı izleyebilirsin.</div></div>
  <div class="live-bar"><span class="live-dot" id="pcLiveDot"></span><span id="pcLiveStep" class="muted">Kapalı</span><span class="grow"></span>
  <button class="btn ghost" id="pcLiveToggle">İzle</button><button class="btn danger" id="pcLiveStop" hidden>Durdur</button></div></div>`;
}
let watchWs = null;
export function stopWatch() { clearInterval(watchT); watchT = null; if (watchWs) { try { watchWs.close(); } catch (e) { /* */ } watchWs = null; } const b = $('#pcLiveToggle'); if (b) b.textContent = 'İzle'; }
function showFrame(f) {
  const scr = $('#pcLiveScreen'), st = $('#pcLiveStep'), dot = $('#pcLiveDot'), stop = $('#pcLiveStop');
  if (!scr) return stopWatch();
  let img = scr.querySelector('img');
  if (!img) { scr.innerHTML = '<img alt="Bilgisayar ekranı">'; img = scr.querySelector('img'); }
  img.src = 'data:image/jpeg;base64,' + f.jpeg;
  st.textContent = f.running ? f.step : 'Bilgisayar ekranı';
  dot.classList.toggle('on', !!f.running);
  stop.hidden = !f.running;
}
/** Akıcı izleme: WebSocket ile ~30 kare/sn. Açılamazsa eski yönteme (saniyede ~3 kare) düşer. */
function watchWsStart(pcx, fallback) {
  let ws, got = false;
  try { ws = new WebSocket(API.replace(/^http/, 'ws') + '/pc/live/ws?to=' + encodeURIComponent(pcx.id) + '&i=' + encodeURIComponent(installId()) + '&s=' + encodeURIComponent(session())); }
  catch (e) { return fallback(); }
  watchWs = ws;
  let pending = null, raf = 0;
  ws.onmessage = ev => {
    let o; try { o = JSON.parse(ev.data); } catch (e) { return; }
    if (o.type !== 'frame' || !o.jpeg) return;
    got = true; pending = o;
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (pending) showFrame(pending); pending = null; });
  };
  ws.onclose = () => { if (watchWs === ws) { watchWs = null; if (watchT !== null || !got) fallback(); } };
  const t = setTimeout(() => { if (!got && watchWs === ws) { try { ws.close(); } catch (e) { /* */ } } }, 6000);
  ws.onopen = () => { const st = $('#pcLiveStep'); if (st) st.textContent = 'Bağlanıyor…'; };
  ws.addEventListener('message', () => clearTimeout(t), { once: true });
}
async function watch() {
  const pcx = C.remotePc();
  if (!pcx) return C.toast('Çevrimiçi bilgisayar yok.');
  if (watchT) return stopWatch();
  $('#pcLiveToggle').textContent = 'Kapat';
  if (!watch.noWs) { watchT = -1; watchWsStart(pcx, () => { if (watchT === null) return; watch.noWs = true; watchT = null; watch(); }); return; }
  let ping = 0;
  let busyT = false, lastTs = 0;
  const tick = async () => {
    if (!document.getElementById('pcLiveScreen')) return stopWatch();
    if (busyT) return; busyT = true;
    try {
      if (Date.now() - ping > 25000) { ping = Date.now(); C.remote('live', {}).catch(() => {}); }
      const f = await getJson('/pc/live?to=' + encodeURIComponent(pcx.id));
      const scr = $('#pcLiveScreen'), st = $('#pcLiveStep'), dot = $('#pcLiveDot'), stop = $('#pcLiveStop');
      if (f.live && f.jpeg && f.ts !== lastTs) {
        lastTs = f.ts;
        let img = scr.querySelector('img');
        if (!img) { scr.innerHTML = '<img alt="Bilgisayar ekranı">'; img = scr.querySelector('img'); }
        img.src = 'data:image/jpeg;base64,' + f.jpeg;
        st.textContent = f.running ? f.step : 'Bilgisayar ekranı';
        dot.classList.toggle('on', !!f.running);
        stop.hidden = !f.running;
      } else if (!f.live) st.textContent = 'Bağlanıyor…';
    } catch (e) { /* */ } finally { busyT = false; }
  };
  tick(); watchT = setInterval(tick, 330);
}
document.addEventListener('click', e => {
  // görüntüye dokununca tam ekran (iki parmakla yakınlaştırılabilir), tekrar dokununca küçülür
  const sc = e.target.closest('#pcLiveScreen');
  if (sc && sc.querySelector('img')) { const on = sc.classList.toggle('full'); try { if (on) sc.requestFullscreen?.(); else if (document.fullscreenElement) document.exitFullscreen?.(); } catch (er) { /* */ } }
  if (e.target.closest('#pcLiveToggle')) watch();
  if (e.target.closest('#pcLiveStop')) C.remote('agent_stop', {}).then(() => C.toast('Durduruldu.')).catch(() => {});
});

// ------------------------------------------------------------------ rutinler
let routines = [], routinesAt = 0;
const DAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
export async function loadRoutines(force) {
  if (!force && Date.now() - routinesAt < 60e3) return routines;
  try { const j = await getJson('/routines'); routines = j.routines || []; routinesAt = Date.now(); } catch (e) { /* */ }
  return routines;
}
async function saveRoutines(list) {
  const j = await postJson('/routines', { routines: list });
  routines = j.routines || []; routinesAt = Date.now();
  renderRoutines();
}
export async function addRoutine(r) {
  await loadRoutines(true);
  await saveRoutines(routines.concat([Object.assign({ id: 'r' + Date.now().toString(36), on: true, days: [1, 2, 3, 4, 5, 6, 7] }, r)]));
}
const dayTxt = d => d.length === 7 ? 'Her gün' : d.join() === '1,2,3,4,5' ? 'Hafta içi' : d.join() === '6,7' ? 'Hafta sonu' : d.map(x => DAYS[x - 1]).join(' ');
export function routinesCard() {
  if ((C.tier() || 0) < 3) return '';
  return `<div class="sec">Rutinler</div><div class="card routines" id="rtCard"><div class="muted">Yükleniyor…</div></div>`;
}
export async function renderRoutines() {
  const el = $('#rtCard'); if (!el) return;
  await loadRoutines();
  const e = C.esc;
  el.innerHTML = `${routines.length ? routines.map(r => `<div class="rt-row ${r.on ? '' : 'off'}">
      <div class="rt-time">${e(r.time)}</div>
      <div class="rt-main"><b>${e(r.name || r.task)}</b><small>${e(dayTxt(r.days))}${r.name ? ' · ' + e(r.task) : ''}</small></div>
      <button class="switch ${r.on ? 'on' : ''}" data-rt-tog="${e(r.id)}" aria-label="Aç/kapat"></button>
      <button class="icon-btn" data-rt-run="${e(r.id)}" title="Şimdi çalıştır" aria-label="Şimdi çalıştır">▶</button>
      <button class="icon-btn" data-rt-del="${e(r.id)}" title="Sil" aria-label="Sil">✕</button></div>`).join('') : '<p class="muted">Henüz rutin yok. Ör. her sabah 09:00\'da "Spotify\'da sabah listesini aç".</p>'}
    <div class="rt-add">
      <input class="field" id="rtTask" maxlength="400" placeholder="Ne yapılsın? Ör. Chrome'da haberleri aç">
      <div class="row"><input class="field" id="rtTime" type="time" value="09:00" style="width:120px">
      <div class="rt-days" id="rtDays">${DAYS.map((d, i) => `<button class="chip on" data-day="${i + 1}">${d}</button>`).join('')}</div></div>
      <button class="btn" id="rtAdd">Rutin ekle</button>
    </div>
    <p class="muted" style="margin-top:8px">${isApp ? 'Rutinler bu bilgisayar açıkken ve Lyra çalışırken zamanında yapılır.' : 'Rutinleri bilgisayarındaki Lyra yapar; bilgisayar açık olmalı.'}</p>`;
}
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-rt-tog],[data-rt-run],[data-rt-del],#rtAdd,[data-day]');
  if (!t) return;
  try {
    if (t.dataset.day) { t.classList.toggle('on'); return; }
    if (t.id === 'rtAdd') {
      const task = $('#rtTask').value.trim(); if (!task) return C.toast('Önce ne yapılacağını yaz.');
      const days = [...document.querySelectorAll('#rtDays .chip.on')].map(b => +b.dataset.day);
      if (!days.length) return C.toast('En az bir gün seç.');
      await addRoutine({ task, time: $('#rtTime').value || '09:00', days });
      C.toast('Rutin eklendi.'); return;
    }
    const id = t.dataset.rtTog || t.dataset.rtRun || t.dataset.rtDel;
    const r = routines.find(x => x.id === id); if (!r) return;
    if (t.dataset.rtTog) { r.on = !r.on; await saveRoutines(routines); }
    if (t.dataset.rtDel) { await saveRoutines(routines.filter(x => x.id !== id)); C.toast('Silindi.'); }
    if (t.dataset.rtRun) {
      if (isApp) C.runAgent(r.task, 'Rutin').then(x => C.toast(x, 4200)).catch(er => C.toast(er.message || String(er)));
      else { await C.remote('agent', { text: r.task }); C.toast('Bilgisayarda başladı.'); }
    }
  } catch (er) { C.toast('Kaydedilemedi: ' + (er.message || er)); }
});
// Zamanlayıcı: yalnızca bilgisayardaki Lyra çalıştırır
const ranKey = r => r.id + '@' + new Date().toDateString();
const ran = new Set();
export function startScheduler() {
  if (!isApp) return;
  const check = async () => {
    if ((C.tier() || 0) < 3) return;
    const list = await loadRoutines();
    const now = new Date();
    const hm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    const dow = now.getDay() || 7;
    for (const r of list) {
      if (!r.on || !r.days.includes(dow) || ran.has(ranKey(r))) continue;
      // tam dakikasında ya da en fazla 5 dk gecikmeyle (bilgisayar uykudan yeni uyandıysa)
      const [h, m] = r.time.split(':').map(Number);
      const due = new Date(now); due.setHours(h, m, 0, 0);
      const late = now - due;
      if (late < 0 || late > 5 * 60e3 || (r.last && r.last >= +due)) continue;
      ran.add(ranKey(r));
      if (C.agent.running) { await sleep(20000); if (C.agent.running) continue; }
      r.last = Date.now();
      postJson('/routines', { routines: list }).catch(() => {});
      C.runAgent(r.task, 'Rutin').then(s => invoke('notify', { title: 'Lyra rutini: ' + (r.name || r.time), body: String(s).slice(0, 160) }).catch(() => {})).catch(() => {});
    }
  };
  setTimeout(check, 8000);
  setInterval(check, 20000);
}

// ------------------------------------------------------------------ dosya asistanı (yönlendiriciden çağrılır)
const FOLDER_TR = { indirilenler: 'İndirilenler', masaustu: 'Masaüstü', belgeler: 'Belgeler', resimler: 'Resimler', videolar: 'Videolar', muzik: 'Müzik' };
const ago = s => { const d = Math.floor((Date.now() / 1000 - s) / 86400); return d <= 0 ? 'bugün' : d === 1 ? 'dün' : d + ' gün önce'; };
export async function filesDo(st, local) {
  if (st.do === 'files_find') {
    const r = await C.pc('files_find', { query: String(st.query || ''), types: Array.isArray(st.types) ? st.types.slice(0, 4) : [], days: +st.days || 0, folder: st.folder || '' });
    const f = r.files || [];
    if (!f.length) return 'Aradığın gibi bir dosya bulamadım.';
    if (local) { const dir = f[0].path.replace(/[\\/][^\\/]+$/, ''); C.pc('open_path', { path: dir }).catch(() => {}); }
    return `${f.length} dosya buldum: ` + f.slice(0, 6).map(x => `${x.name} (${ago(x.mtime)})`).join(', ') + (f.length > 6 ? ' ve diğerleri.' : '.') + (local ? ' İlkinin klasörünü açtım.' : '');
  }
  if (st.do === 'files_organize') {
    const k = String(st.folder || 'indirilenler');
    const r = await C.pc('files_organize', { folder: k });
    if (!r.moved) return `${FOLDER_TR[k] || k} zaten düzenli görünüyor.`;
    return `${FOLDER_TR[k] || k} düzenlendi: ${r.moved} dosya ${Object.entries(r.folders || {}).map(([n, c]) => `${n} (${c})`).join(', ')} klasörlerine taşındı. Hiçbir şey silinmedi; geri almak için "düzenlemeyi geri al" de.`;
  }
  if (st.do === 'files_undo') {
    const r = await C.pc('files_undo', {}).catch(e => ({ err: String(e.message || e) }));
    return r.err ? 'Geri alınacak bir düzenleme yok.' : `Geri aldım: ${r.restored} dosya eski yerine döndü.`;
  }
  return '';
}
