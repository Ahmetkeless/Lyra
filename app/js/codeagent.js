// Lyra Kod — bilgisayar uygulamasında, seçilen proje klasöründe çalışan kodlama ajanı.
// Döngü: incele → planla → yaz/düzenle → çalıştır → hatayı oku → düzelt → tekrar test → rapor + LYRA.md hafızası.
// Araçlar Rust tarafında (code.rs) klasör dışına çıkamaz; silme yalnızca onayla ve Geri Dönüşüm Kutusu'na.
import { API, invoke, store, headers } from './api.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let ctx = { toast: () => {}, tier: () => 0, spend: () => {} };
const K = { root: '', running: false, stop: false, steps: [], ac: null, confirm: null };
const pc = (action, args = {}) => invoke('pc_action', { action, args });
const READONLY = new Set(['tree', 'read', 'search']);
const MAX_STEPS = 45;

export function initCode(c) { ctx = { ...ctx, ...c }; }

const TOOLS = [{ functionDeclarations: [
  { name: 'tree', description: 'Proje klasör ağacını gösterir (node_modules, .git vb. gizli).', parameters: { type: 'OBJECT', properties: { path: { type: 'STRING', description: 'Göreli alt klasör; kök için boş' } } } },
  { name: 'read', description: 'Dosyayı satır numaralarıyla okur. Düzenlemeden önce mutlaka oku.', parameters: { type: 'OBJECT', properties: { path: { type: 'STRING' }, from: { type: 'INTEGER', description: 'Başlangıç satırı (uzun dosyalar için)' } }, required: ['path'] } },
  { name: 'search', description: 'Tüm projede metin arar (büyük/küçük harf duyarsız). Dosya ve satır döndürür.', parameters: { type: 'OBJECT', properties: { query: { type: 'STRING' } }, required: ['query'] } },
  { name: 'write', description: 'Yeni dosya oluşturur ya da dosyanın TAMAMINI yazar. Mevcut büyük dosyada küçük değişiklik için edit kullan.', parameters: { type: 'OBJECT', properties: { path: { type: 'STRING' }, content: { type: 'STRING' } }, required: ['path', 'content'] } },
  { name: 'edit', description: 'Dosyada BİREBİR geçen ve tek olan bir metni yenisiyle değiştirir. old, satır numarası olmadan, dosyadaki haliyle aynı olmalı.', parameters: { type: 'OBJECT', properties: { path: { type: 'STRING' }, old: { type: 'STRING' }, new: { type: 'STRING' } }, required: ['path', 'old', 'new'] } },
  { name: 'run', description: 'Proje klasöründe Windows komutu çalıştırır (cmd). Örn: npm install, npm test, python main.py, node --check x.js. Sunucu gibi bitmeyen komutlar için timeout kısa ver. Silme komutları engellidir.', parameters: { type: 'OBJECT', properties: { cmd: { type: 'STRING' }, timeout: { type: 'INTEGER', description: 'saniye, varsayılan 120' } }, required: ['cmd'] } },
  { name: 'trash', description: 'Dosya/klasörü Geri Dönüşüm Kutusu\'na taşır. Kullanıcıdan onay istenir; yalnızca gerçekten gerekiyorsa.', parameters: { type: 'OBJECT', properties: { path: { type: 'STRING' }, why: { type: 'STRING' } }, required: ['path', 'why'] } },
  { name: 'finish', description: 'İş bitince çağır. Kullanıcıya kısa Türkçe rapor ve projenin hafızasına eklenecek kalıcı not.', parameters: { type: 'OBJECT', properties: { report: { type: 'STRING', description: 'Ne yapıldı, nasıl çalıştırılır, kalan sorunlar' }, memory: { type: 'STRING', description: 'LYRA.md için 1-6 satır: mimari, komutlar, önemli kararlar' } }, required: ['report'] } },
] }];

const SYS = root => `Sen Lyra Kod'sun: kullanıcının bilgisayarında, tek bir proje klasöründe çalışan kıdemli bir yazılım mühendisi ajanı. Klasör: ${root}. İşletim sistemi Windows; komutlar cmd ile çalışır.
Yöntem:
1) Önce anla: gerekirse tree, search ve read ile ilgili dosyaları incele (aynı anda birden fazla okuma çağrısı yapabilirsin). Tahminle kod yazma.
2) Kısa bir plan yap, sonra uygula. Küçük değişiklikte edit, yeni dosyada write kullan. Mevcut stili ve mimariyi koru.
3) Doğrula: uygun komutla çalıştır/test et (npm test, python -m pytest, node --check, tsc --noEmit, derleme...). Hata varsa çıktıyı oku, kök nedeni düzelt, tekrar çalıştır. Test yoksa en azından sözdizimi/derleme kontrolü yap.
4) Bitince finish ile kısa rapor ver. Kullanıcıya soru sorma; makul varsayımla ilerle ve raporda belirt.
Kurallar: proje dışına çıkma; gizli anahtar, şifre yazma ya da gösterme; para harcayan, mesaj gönderen, yayınlayan komut çalıştırma (git push, npm publish, deploy yok). Silme gerekiyorsa yalnızca trash. Bitmeyen komutları (dev sunucusu) kısa timeout ile çalıştır.
Yanıtlarında araç çağrısı dışındaki metni çok kısa tut (adım açıklaması, en fazla bir cümle).`;

function model() {
  const t = ctx.tier();
  return t >= 3 ? 'orion' : t >= 1 ? 'nova' : 'vega';
}

async function gemini(body) {
  const m = model();
  for (let i = 0; i < 3; i++) {
    if (K.stop) throw new Error('Durduruldu.');
    const h = headers(m, 'high'); delete h['x-lyra-effort'];
    K.ac = new AbortController(); const to = setTimeout(() => K.ac.abort(), 120000);
    try {
      const r = await fetch(API + '/gemini/models/gemini-3.8-flash:generateContent', { method: 'POST', headers: h, body: JSON.stringify(body), signal: K.ac.signal });
      if (r.ok) { ctx.spend(m); return await r.json(); }
      if (r.status === 402 || r.status === 403) throw new Error('Kotan doldu ya da bu model paketinde yok.');
      if (![429, 500, 502, 503, 504].includes(r.status)) throw new Error('Yapay zekâ hatası (' + r.status + ').');
    } catch (e) { if (K.stop) throw new Error('Durduruldu.'); if (/Kotan|hatası/.test(e.message)) throw e; }
    finally { clearTimeout(to); }
    await new Promise(r => setTimeout(r, 1500 * (i + 1)));
  }
  throw new Error('Yapay zekâ şu an cevap vermedi, biraz sonra tekrar dene.');
}

// Eski araç çıktılarını kısaltır: model bağlamı küçük kalır, hız artar, son 6 çıktı tam kalır.
function compact(contents) {
  let seen = 0;
  for (let i = contents.length - 1; i >= 0; i--) {
    for (const p of contents[i].parts || []) {
      if (!p.functionResponse) continue;
      if (++seen <= 6) continue;
      const r = p.functionResponse.response;
      const s = JSON.stringify(r);
      if (s.length > 1500) p.functionResponse.response = { summary: s.slice(0, 600) + ' …(eski çıktı kısaltıldı)' };
    }
  }
}

async function exec(name, a) {
  const map = { tree: 'code_tree', read: 'code_read', search: 'code_search', write: 'code_write', edit: 'code_edit', run: 'code_run' };
  if (name === 'trash') {
    const ok = await askConfirm(`<b>${esc(a.path)}</b> Geri Dönüşüm Kutusu'na taşınsın mı?<br><small>${esc(a.why || '')}</small>`);
    if (!ok) return { error: 'Kullanıcı silmeyi onaylamadı; silmeden devam et.' };
    return await pc('code_trash', { path: a.path, confirmed: true });
  }
  if (!map[name]) return { error: 'bilinmeyen araç' };
  return await pc(map[name], a);
}

function label(name, a) {
  return { tree: `Klasör yapısı ${a.path || ''}`, read: `Okunuyor: ${a.path}`, search: `Aranıyor: “${a.query}”`, write: `Yazılıyor: ${a.path}`, edit: `Düzenleniyor: ${a.path}`,
    run: `Çalıştırılıyor: ${a.cmd}`, trash: `Silme isteği: ${a.path}` }[name] || name;
}

async function loop(task) {
  K.running = true; K.stop = false; K.steps = []; render();
  let info;
  try { info = await pc('code_open', { path: K.root }); }
  catch (e) { step('err', 'Klasör açılamadı: ' + errText(e)); K.running = false; render(); return; }
  K.root = info.root; try { store.set('code.root', K.root); } catch (e) { /* */ }
  const intro = `Görev: ${task}\n\nProje ağacı:\n${info.tree || '(boş klasör)'}\n` + (info.memory ? `\nProje hafızası (LYRA.md):\n${info.memory}\n` : '');
  const contents = [{ role: 'user', parts: [{ text: intro }] }];
  step('info', 'Proje okundu' + (info.memory ? ' · hafıza yüklendi' : ''));
  let done = null;
  try {
    for (let n = 0; n < MAX_STEPS && !K.stop; n++) {
      compact(contents);
      const j = await gemini({ systemInstruction: { parts: [{ text: SYS(K.root) }] }, contents, tools: TOOLS,
        toolConfig: { functionCallingConfig: { mode: 'ANY' } }, generationConfig: { temperature: 0.3, maxOutputTokens: 16000 } });
      const parts = j.candidates?.[0]?.content?.parts || [];
      contents.push({ role: 'model', parts });
      const note = parts.filter(p => p.text && !p.thought).map(p => p.text).join(' ').trim();
      if (note) step('think', note.slice(0, 300));
      const calls = parts.filter(p => p.functionCall).map(p => p.functionCall);
      if (!calls.length) { contents.push({ role: 'user', parts: [{ text: 'Devam et: bir araç çağır ya da iş bittiyse finish çağır.' }] }); continue; }
      const fin = calls.find(c => c.name === 'finish');
      if (fin) { done = fin.args || {}; break; }
      // okuma araçları paralel, değiştirenler sırayla
      const results = new Array(calls.length);
      const ro = calls.map((c, i) => [c, i]).filter(([c]) => READONLY.has(c.name));
      await Promise.all(ro.map(async ([c, i]) => { const id = step('tool', label(c.name, c.args || {})); results[i] = await safe(c, id); }));
      for (const [c, i] of calls.map((c, i) => [c, i]).filter(([c]) => !READONLY.has(c.name))) {
        if (K.stop) break;
        const id = step('tool', label(c.name, c.args || {}));
        results[i] = await safe(c, id);
      }
      contents.push({ role: 'user', parts: calls.map((c, i) => ({ functionResponse: { name: c.name, response: results[i] || { error: 'durduruldu' } } })) });
    }
    if (done) {
      step('done', done.report || 'Bitti.');
      if (done.memory && done.memory.trim()) await remember(done.memory.trim(), task);
      ctx.toast('Lyra Kod işi bitirdi');
    } else step('err', K.stop ? 'Durduruldu.' : 'Adım sınırına ulaşıldı; iş yarım kalmış olabilir. Devam etmesini isteyebilirsin.');
  } catch (e) { step('err', e.message || String(e)); }
  K.running = false; render();
}

async function safe(c, id) {
  const t0 = performance.now();
  try {
    const r = await exec(c.name, c.args || {});
    let out = '';
    if (c.name === 'run') out = `çıkış ${r.code}${r.timed_out ? ' · süre doldu' : ''} · ${(r.ms / 1000).toFixed(1)} sn\n` + ((r.stderr || '') + (r.stdout || '')).trim().slice(-1200);
    else if (c.name === 'search') out = (r.hits || []).length + ' sonuç';
    else if (c.name === 'write') out = r.created ? 'oluşturuldu' : 'güncellendi';
    else if (c.name === 'edit') out = 'değiştirildi';
    patch(id, out, c.name === 'run' && r.code !== 0 ? 'bad' : 'ok', performance.now() - t0);
    return r;
  } catch (e) {
    const m = errText(e); patch(id, m, 'bad', performance.now() - t0);
    return { error: m };
  }
}
const errText = e => String(e?.message || e).replace(/^Error:\s*/, '');

async function remember(note, task) {
  let old = '';
  try { old = (await pc('code_read', { path: 'LYRA.md' })).text.replace(/^\s*\d+\| ?/gm, ''); } catch (e) { /* yok */ }
  const head = old.trim() ? old.trimEnd() + '\n' : '# LYRA.md — Lyra Kod proje hafızası\n\n';
  const stamp = new Date().toISOString().slice(0, 10);
  let body = head + `\n## ${stamp} · ${task.slice(0, 80)}\n${note}\n`;
  if (body.length > 12000) body = body.slice(0, 1500) + '\n…\n' + body.slice(-9000);
  try { await pc('code_write', { path: 'LYRA.md', content: body }); step('info', 'Proje hafızası güncellendi (LYRA.md)'); } catch (e) { /* */ }
}

// ---------------------------------------------------------------- arayüz
let seq = 0;
function step(kind, text) { const id = ++seq; K.steps.push({ id, kind, text, out: '', st: kind === 'tool' ? 'run' : '' }); renderLog(); return id; }
function patch(id, out, st, ms) { const s = K.steps.find(x => x.id === id); if (s) { s.out = out; s.st = st; s.ms = ms; renderLog(); } }

function askConfirm(html) {
  return new Promise(res => {
    K.confirm = { html, res }; render();
  });
}

export function openCode() {
  let el = $('#lyraCode');
  if (!el) { el = document.createElement('div'); el.id = 'lyraCode'; el.className = 'studio lk'; document.body.appendChild(el); }
  try { K.root = K.root || store.get('code.root', '') || ''; } catch (e) { /* */ }
  el.hidden = false; render(); requestAnimationFrame(() => el.classList.add('in'));
}
function closeCode() { const el = $('#lyraCode'); if (!el) return; if (K.running && !confirmClose()) return; el.classList.remove('in'); setTimeout(() => { el.hidden = true; }, 300); }
function confirmClose() { K.stop = true; try { K.ac && K.ac.abort(); } catch (e) { /* */ } return true; }

function render() {
  const el = $('#lyraCode'); if (!el) return;
  const t = ctx.tier();
  el.innerHTML = `
  <div class="st-top">
    <div class="st-brand"><span class="st-orb"></span><b>Lyra</b> Kod</div>
    <span class="lk-model">${t >= 3 ? 'Elysium' : t >= 1 ? 'Orion' : 'Nova'}</span>
    <button class="icon-btn" data-k="close" aria-label="Kapat" style="margin-left:auto"><svg><use href="#i-x"/></svg></button>
  </div>
  <div class="st-body">
    <aside class="st-left">
      <label class="st-label" for="lkRoot">Proje klasörü</label>
      <input id="lkRoot" class="field" placeholder="C:\\Users\\...\\projem" value="${esc(K.root)}" ${K.running ? 'disabled' : ''}>
      <small class="muted">Lyra yalnızca bu klasörün içinde çalışır. Silme yalnızca senin onayınla ve Geri Dönüşüm Kutusu'na.</small>
      <label class="st-label" for="lkTask">Ne yapalım?</label>
      <textarea id="lkTask" class="field" placeholder="Örn: Bu projeye karanlık mod ekle ve testleri çalıştır" ${K.running ? 'disabled' : ''}></textarea>
      <div class="st-hints">${['Projeyi incele ve nasıl çalıştığını anlat', 'Hataları bul ve düzelt', 'Testleri çalıştır, kırılanları düzelt', 'Yeni bir Python projesi kur: komut satırı hesap makinesi'].map(h => `<button data-hint="${esc(h)}">${esc(h)}</button>`).join('')}</div>
      ${K.running ? '<button class="btn lk-stop" data-k="stop">Durdur</button>' : '<button class="btn st-go" data-k="go">Başlat</button>'}
    </aside>
    <section class="st-stage"><div class="lk-log" id="lkLog"></div>
      ${K.confirm ? `<div class="lk-confirm"><p>${K.confirm.html}</p><div><button class="btn" data-k="yes">Evet, taşı</button><button class="btn ghost" data-k="no">Hayır</button></div></div>` : ''}
    </section>
  </div>`;
  renderLog();
  el.onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.hint) { const t = $('#lkTask'); t.value = b.dataset.hint; t.focus(); return; }
    const k = b.dataset.k;
    if (k === 'close') closeCode();
    else if (k === 'stop') { K.stop = true; try { K.ac && K.ac.abort(); } catch (e) { /* */ } }
    else if (k === 'yes' || k === 'no') { const c = K.confirm; K.confirm = null; render(); c && c.res(k === 'yes'); }
    else if (k === 'go') {
      const root = $('#lkRoot').value.trim().replace(/^"|"$/g, ''); const task = $('#lkTask').value.trim();
      if (!root) { ctx.toast('Önce proje klasörünü yaz (Gezgin\'de klasöre sağ tık → Yol olarak kopyala)'); return; }
      if (!task) { ctx.toast('Ne yapmamı istediğini yaz'); return; }
      K.root = root; loop(task);
    }
  };
}

function renderLog() {
  const box = $('#lkLog'); if (!box) return;
  if (!K.steps.length) { box.innerHTML = `<div class="lk-empty"><div class="st-hero-orb"></div><h3>Projeni ver, gerisini Lyra yapsın.</h3><p class="muted">Okur, planlar, kodu yazar, çalıştırır, hataları düzeltip tekrar test eder. Her adımı burada canlı görürsün.</p></div>`; return; }
  box.innerHTML = K.steps.map(s => `<div class="lk-step ${s.kind} ${s.st}">
    <div class="lk-h">${s.kind === 'tool' ? `<i class="lk-dot"></i>` : ''}<span>${esc(s.text)}</span>${s.ms ? `<em>${(s.ms / 1000).toFixed(1)} sn</em>` : ''}</div>
    ${s.out ? `<pre>${esc(s.out)}</pre>` : ''}</div>`).join('') + (K.running ? '<div class="lk-step live"><i class="lk-dot"></i><span>Çalışıyor…</span></div>' : '');
  box.scrollTop = box.scrollHeight;
}
