// İlk kurulum rehberi (bilgisayar, web, iPhone ve iPad): Android uygulamasındakiyle aynı akış.
// Tam ekran, sinematik geçişli; sağda canlı orb seçilen kişiliğe göre renk değiştirir.
// Yalnızca ilk kurulumda bir kez açılır (gösterildiği anda işaretlenir; zaten kullanan kişilere hiç çıkmaz).
import { Orb, look } from './visuals.js';

const ua = navigator.userAgent;
export const IOS = /iPhone|iPod/.test(ua) || (/iPad|Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
export const STANDALONE = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const IN_SAFARI = IOS && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA|Instagram|FBAN|FBAV/.test(ua);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const SHARE_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
const PLUS_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';

function installSteps() {
  if (!IN_SAFARI) return `<p class="obx-sub">Lyra'yı ana ekrana eklemek için bu sayfayı <b>Safari</b>'de aç. Adresi kopyalayıp Safari'ye yapıştırman yeterli.</p><button class="btn ghost wide" data-copy-url>Adresi kopyala</button>`;
  return `<ol class="obx-steps">
    <li><span class="obx-ic">${SHARE_ICON}</span><span>Alttaki <b>Paylaş</b> düğmesine dokun</span></li>
    <li><span class="obx-ic">${PLUS_ICON}</span><span>Listeyi kaydırıp <b>Ana Ekrana Ekle</b>'yi seç</span></li>
    <li><span class="obx-ic obx-mini"></span><span>Sağ üstteki <b>Ekle</b>'ye dokun. Lyra simgesiyle ana ekranda durur, tam ekran açılır.</span></li>
  </ol>`;
}
function copyUrl(btn) {
  const u = location.href.split('#')[0];
  try { navigator.clipboard.writeText(u).then(() => { btn.textContent = 'Kopyalandı ✓'; }, () => prompt('Adres:', u)); } catch (e) { prompt('Adres:', u); }
}
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* */ } };

/** iPhone'da Safari'den açıldıysa ana ekrana ekleme hatırlatması (rehberi görmüş, uygulamayı eklememiş kişiler için; 3 günde bir). */
function maybeInstallHelp(modal) {
  if (!IOS || STANDALONE) return;
  const v = lsGet('lyra.installAsk') || '';
  if (v === 'done' || (v && Date.now() - Number(v) < 3 * 86400e3)) return;
  setTimeout(() => {
    const m = modal(`<h3>Lyra'yı ana ekrana ekle</h3><p>Ana ekrandan açınca gerçek bir uygulama gibi tam ekran çalışır.</p>${installSteps()}<div class="row" style="justify-content:center;margin-top:12px"><button class="btn ghost" data-l>Sonra</button><button class="btn" data-o>Anladım</button></div>`);
    m.querySelector('[data-copy-url]')?.addEventListener('click', e => copyUrl(e.currentTarget));
    m.querySelector('[data-l]').onclick = () => { m.remove(); lsSet('lyra.installAsk', String(Date.now())); };
    m.querySelector('[data-o]').onclick = () => { m.remove(); lsSet('lyra.installAsk', 'done'); };
  }, 1800);
}

/**
 * ctx: { modal, prefs, savePrefs, PERSONAS, pickPersona, setTheme, signIn, signedIn, isApp, hasHistory, chime, restoreLook, done }
 */
export function onboarding(ctx) {
  if (lsGet('lyra.onboarded')) { if (!ctx.isApp) maybeInstallHelp(ctx.modal); return false; }
  lsSet('lyra.onboarded', '1'); // gösterildiği anda: bir daha açılmaz
  if (ctx.signedIn() || ctx.hasHistory()) { if (!ctx.isApp) maybeInstallHelp(ctx.modal); return false; } // zaten kullanan kişi

  const steps = ['welcome', 'name', 'persona', 'look'];
  if (!ctx.signedIn()) steps.push('signin');
  if (ctx.isApp) steps.push('phone');
  if (IOS && !STANDALONE) steps.push('install');
  steps.push('wake');
  let i = 0;

  const root = document.createElement('div');
  root.className = 'obx';
  root.innerHTML = `<div class="obx-bg"></div>
    <div class="obx-wrap">
      <div class="obx-side"><div class="obx-orbwrap"><div class="obx-halo"></div><canvas class="obx-orb" width="520" height="520"></canvas></div><div class="obx-pname"></div></div>
      <div class="obx-main"><div class="obx-dots"></div><div class="obx-card"></div></div>
    </div><div class="obx-boom"></div>`;
  document.body.appendChild(root);
  requestAnimationFrame(() => root.classList.add('in'));
  const orb = new Orb(root.querySelector('.obx-orb'));
  const card = root.querySelector('.obx-card');
  const dotsEl = root.querySelector('.obx-dots');
  const pname = root.querySelector('.obx-pname');

  // önizleme rengi: paket altın temasından bağımsız, seçilen kişiliğin kendi rengi
  const preview = id => {
    const p = ctx.PERSONAS[id] || ctx.PERSONAS[0];
    look.a1 = p.a1; look.a2 = p.a2;
    root.style.setProperty('--pa', p.a1); root.style.setProperty('--pb', p.a2);
    pname.innerHTML = `<b>${esc(p.name)}</b><span>${esc(p.desc)}</span>`;
    orb.setLevel(0.9); setTimeout(() => orb.setLevel(0), 450);
  };
  preview(ctx.prefs.persona || 0);

  const finish = () => {
    lsSet('lyra.onboarded', '1');
    if (IOS && !STANDALONE && !lsGet('lyra.installAsk')) lsSet('lyra.installAsk', String(Date.now()));
    ctx.restoreLook();
    root.remove();
    ctx.done && ctx.done();
  };
  const wake = () => {
    ctx.chime && ctx.chime('wake');
    root.classList.add('boom');
    orb.setLevel(1);
    setTimeout(() => root.classList.add('out'), 700);
    setTimeout(finish, 1500);
  };
  const go = d => {
    card.classList.add(d > 0 ? 'leave' : 'leave-r');
    setTimeout(() => { i = Math.max(0, Math.min(steps.length - 1, i + d)); render(d); }, 220);
  };

  const render = (d = 1) => {
    const s = steps[i];
    dotsEl.innerHTML = steps.map((_, k) => `<i class="${k === i ? 'on' : k < i ? 'past' : ''}"></i>`).join('');
    root.classList.toggle('obx-hero', s === 'welcome' || s === 'wake');
    const back = i > 0 && s !== 'wake' ? '<button class="btn ghost" data-back>Geri</button>' : '';
    const nav = (label = 'Devam', extra = '') => `<div class="obx-nav">${back}${extra}<button class="btn obx-go" data-next>${label}</button></div>`;
    let h = '';
    if (s === 'welcome') {
      h = `<div class="obx-title">${'LYRA'.split('').map((c, k) => `<span style="animation-delay:${0.15 + k * 0.18}s">${c}</span>`).join('')}</div>
        <p class="obx-sub center">Kişisel yapay zekân uyanıyor.</p>
        <div class="obx-nav center"><button class="btn obx-go" data-next>Başlayalım</button></div>`;
    } else if (s === 'name') {
      h = `<h2>Seni tanıyalım</h2><p class="obx-sub">Lyra sana adınla seslensin.</p>
        <input class="field obx-field" id="obxName" placeholder="Adın" maxlength="40" value="${esc(ctx.prefs.name || '')}">
        <div class="obx-label">Hitap</div>
        <div class="seg obx-seg">${['Bey', 'Hanım', 'Yalnızca ad'].map((l, k) => `<button class="${(ctx.prefs.honor || 0) === k ? 'on' : ''}" data-honor="${k}">${l}</button>`).join('')}</div>
        <p class="obx-note">Adın yalnızca bu cihazda tutulur.</p>${nav()}`;
    } else if (s === 'persona') {
      h = `<h2>Kişiliğini seç</h2><p class="obx-sub">Her birinin kendi sesi, rengi ve tavrı var. Sonra Ayarlar'dan değiştirebilirsin.</p>
        <div class="obx-personas">${ctx.PERSONAS.map(p => `<button class="obx-p ${(ctx.prefs.persona || 0) === p.id ? 'on' : ''}" data-p="${p.id}" style="--qa:${p.a1};--qb:${p.a2}"><span class="obx-pd"></span><span class="obx-pt"><b>${esc(p.name)}</b><small>${esc(p.desc)}</small></span></button>`).join('')}</div>${nav()}`;
    } else if (s === 'look') {
      h = `<h2>Görünüm</h2><p class="obx-sub">Lyra'yı kendine göre giydir.</p>
        <div class="obx-label">Tema</div>
        <div class="seg obx-seg">${[['device', 'Cihaz'], ['light', 'Açık'], ['dark', 'Koyu']].map(([k, l]) => `<button class="${(ctx.prefs.theme || 'device') === k ? 'on' : ''}" data-theme-ob="${k}">${l}</button>`).join('')}</div>
        <p class="obx-note">Cihaz seçeneği bilgisayarının ya da telefonunun açık/koyu ayarını izler.</p>${nav()}`;
    } else if (s === 'signin') {
      h = ctx.signedIn()
        ? `<h2>Giriş yapıldı ✓</h2><p class="obx-sub">Hakların ve cihazların bu cihazda da geçerli.</p>${nav()}`
        : `<h2>Hesabına bağlan</h2><p class="obx-sub">Google ile giriş yaparsan telefonda, tablette ve bilgisayarda aynı Lyra olur. Şifren Lyra'ya hiç gelmez.</p>
          <button class="btn wide obx-google" data-signin-ob>Google ile giriş yap</button>${nav('Şimdilik geç')}`;
    } else if (s === 'phone') {
      h = `<h2>Telefonundan bilgisayarına</h2><p class="obx-sub">Telefondaki Lyra'ya aynı Google hesabıyla giriş yap: bilgisayarına uzaktan komut verebilir, ekranını canlı izleyebilirsin.</p>
        <ul class="obx-list"><li>"Spotify'ı aç", "sesi kıs", "bilgisayarı kilitle"</li><li>"YouTube'da Barış Can kanalının son videosunu aç"</li><li>Canlı izle ile her adımı telefondan gör</li></ul>${nav()}`;
    } else if (s === 'install') {
      h = `<h2>Ana ekrana ekle</h2><p class="obx-sub">Lyra'yı ana ekrandan açınca gerçek bir uygulama gibi tam ekran çalışır.</p>${installSteps()}${nav()}`;
    } else if (s === 'wake') {
      const n = (ctx.prefs.name || '').trim().split(/\s+/)[0];
      h = `<div class="obx-title small">${n ? esc(n) + ', hazırız.' : 'Hazırız.'}</div>
        <p class="obx-sub center">${esc((ctx.PERSONAS[ctx.prefs.persona || 0] || {}).name || 'Lyra')} seni bekliyor.</p>
        <div class="obx-nav center"><button class="btn obx-go obx-wake" data-wake>Lyra'yı uyandır</button></div>`;
    }
    card.className = 'obx-card ' + (d >= 0 ? 'enter' : 'enter-r');
    card.innerHTML = h;
    void card.offsetWidth; card.classList.add('shown');

    card.querySelector('[data-next]')?.addEventListener('click', () => {
      const n = card.querySelector('#obxName');
      if (n) { ctx.prefs.name = n.value.trim().slice(0, 40); ctx.savePrefs(); }
      ctx.chime && ctx.chime('tick');
      go(1);
    });
    card.querySelector('[data-back]')?.addEventListener('click', () => go(-1));
    card.querySelector('[data-wake]')?.addEventListener('click', wake);
    card.querySelectorAll('[data-honor]').forEach(b => b.addEventListener('click', () => {
      ctx.prefs.honor = +b.dataset.honor; ctx.savePrefs();
      card.querySelectorAll('[data-honor]').forEach(x => x.classList.toggle('on', x === b));
    }));
    card.querySelectorAll('[data-p]').forEach(b => b.addEventListener('click', () => {
      const id = Number(b.dataset.p);
      ctx.pickPersona(id); preview(id);
      card.querySelectorAll('[data-p]').forEach(x => x.classList.toggle('on', x === b));
    }));
    card.querySelectorAll('[data-theme-ob]').forEach(b => b.addEventListener('click', () => {
      ctx.setTheme(b.dataset.themeOb);
      card.querySelectorAll('[data-theme-ob]').forEach(x => x.classList.toggle('on', x === b));
    }));
    card.querySelector('[data-signin-ob]')?.addEventListener('click', () => ctx.signIn(() => render(0)));
    card.querySelector('[data-copy-url]')?.addEventListener('click', e => copyUrl(e.currentTarget));
    const nm = card.querySelector('#obxName');
    if (nm) { nm.addEventListener('keydown', e => { if (e.key === 'Enter') card.querySelector('[data-next]').click(); }); if (!('ontouchstart' in window)) setTimeout(() => nm.focus(), 300); }
  };
  render();
  return true;
}
