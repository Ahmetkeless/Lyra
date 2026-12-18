// İlk açılış rehberi (web, iPhone, iPad ve bilgisayar) ve iPhone için "Ana Ekrana Ekle" yardımı.
// Android uygulamasındaki kurulum rehberinin aynı adımları: tanışma, kişilik, giriş, kod, cihaz.

const ua = navigator.userAgent;
export const IOS = /iPhone|iPod/.test(ua) || (/iPad|Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
export const STANDALONE = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const IN_SAFARI = IOS && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA|Instagram|FBAN|FBAV/.test(ua);

const SHARE_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
const PLUS_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';

function installSteps() {
  if (!IN_SAFARI) {
    return `<p>Lyra'yı ana ekrana eklemek için bu sayfayı <b>Safari</b>'de aç. Adresi kopyalayıp Safari'ye yapıştırman yeterli.</p>
      <button class="btn ghost wide" data-copy-url style="margin-top:6px">Adresi kopyala</button>`;
  }
  return `<ol class="ob-steps">
      <li><span class="ob-ic">${SHARE_ICON}</span><span>Alttaki <b>Paylaş</b> düğmesine dokun</span></li>
      <li><span class="ob-ic">${PLUS_ICON}</span><span>Listeyi kaydırıp <b>Ana Ekrana Ekle</b>'yi seç</span></li>
      <li><span class="ob-ic ob-orb"></span><span>Sağ üstteki <b>Ekle</b>'ye dokun. Lyra simgesiyle ana ekranda olur, tam ekran açılır.</span></li>
    </ol>`;
}

function copyUrl(btn) {
  const u = location.href.split('#')[0];
  const ok = () => { btn.textContent = 'Kopyalandı ✓'; };
  try { navigator.clipboard.writeText(u).then(ok, () => prompt('Adres:', u)); } catch (e) { prompt('Adres:', u); }
}

/** iPhone/iPad'de Safari'den açıldıysa: ana ekrana ekleme rehberi. */
export function installHelp(modal) {
  const m = modal(`<div class="ob">
    <div class="ob-orb big"></div>
    <h3>Lyra'yı iPhone'una ekle</h3>
    <p class="muted">Ana ekrandan açınca gerçek bir uygulama gibi tam ekran çalışır, bildirimleri ve mikrofonu daha düzgün kullanır.</p>
    ${installSteps()}
    <div class="row" style="justify-content:center;margin-top:14px"><button class="btn ghost" data-later>Sonra</button><button class="btn" data-ok>Anladım</button></div>
  </div>`);
  m.querySelector('[data-copy-url]')?.addEventListener('click', e => copyUrl(e.currentTarget));
  const close = later => { m.remove(); try { localStorage.setItem('lyra.installAsk', later ? String(Date.now()) : 'done'); } catch (e) { /* */ } };
  m.querySelector('[data-later]').onclick = () => close(true);
  m.querySelector('[data-ok]').onclick = () => close(false);
}

/** Uygun zamanda ana ekrana ekleme rehberini bir kez göster (ertelendiyse 3 gün sonra tekrar). */
export function maybeInstallHelp(modal) {
  if (!IOS || STANDALONE) return;
  let v = ''; try { v = localStorage.getItem('lyra.installAsk') || ''; } catch (e) { /* */ }
  if (v === 'done') return;
  if (v && Date.now() - Number(v) < 3 * 86400e3) return;
  setTimeout(() => installHelp(modal), 1800);
}

/**
 * İlk açılış rehberi. ctx: { modal, prefs, savePrefs, PERSONAS, setPersona, signIn, signedIn, isApp, openPlans, openPc, done }
 */
export function onboarding(ctx) {
  let seen = false; try { seen = !!localStorage.getItem('lyra.onboarded'); } catch (e) { /* */ }
  if (seen) { if (!ctx.isApp) maybeInstallHelp(ctx.modal); return false; }
  const steps = ['hello', 'persona', 'signin', 'code'];
  if (ctx.isApp) steps.push('pc');
  if (IOS && !STANDALONE) steps.push('install');
  let i = 0;
  const m = ctx.modal('<div class="ob" id="obBox"></div>');
  m.classList.add('ob-modal');
  const box = m.querySelector('#obBox');
  const finish = () => {
    try { localStorage.setItem('lyra.onboarded', '1'); if (IOS && !STANDALONE) localStorage.setItem('lyra.installAsk', String(Date.now())); } catch (e) { /* */ }
    m.remove(); ctx.done && ctx.done();
  };
  const dots = () => `<div class="ob-dots">${steps.map((_, k) => `<i class="${k === i ? 'on' : k < i ? 'past' : ''}"></i>`).join('')}</div>`;
  const nav = (next = 'Devam', skip = true) => `<div class="row ob-nav">${skip ? '<button class="btn ghost" data-skip>Atla</button>' : ''}<button class="btn" data-next>${next}</button></div>`;
  const render = () => {
    const s = steps[i];
    const last = i === steps.length - 1;
    let h = '';
    if (s === 'hello') {
      h = `<div class="ob-orb big"></div><h3>Lyra'ya hoş geldin</h3>
        <p class="muted">Seninle konuşan, araştıran, bilgisayarını yöneten kişisel asistanın. Birkaç adımda hazırlayalım.</p>
        <input class="field" id="obName" placeholder="Sana nasıl hitap edeyim? (adın)" maxlength="40" value="${(ctx.prefs.name || '').replace(/"/g, '&quot;')}">
        ${nav('Başlayalım', false)}`;
    } else if (s === 'persona') {
      h = `<h3>Bir kişilik seç</h3><p class="muted">İstediğin zaman ayarlardan değiştirebilirsin.</p>
        <div class="ob-personas">${ctx.PERSONAS.map(p => `<button class="ob-p ${ctx.prefs.persona === p.id ? 'on' : ''}" data-p="${p.id}" style="--pa:${p.a1};--pb:${p.a2}"><span class="ob-pd"></span><b>${p.name}</b><small>${p.desc}</small></button>`).join('')}</div>
        ${nav(last ? 'Bitir' : 'Devam', false)}`;
    } else if (s === 'signin') {
      h = ctx.signedIn()
        ? `<h3>Giriş yapıldı ✓</h3><p class="muted">Paketin ve kullanım hakların bu cihazda da geçerli.</p>${nav(last ? 'Bitir' : 'Devam', false)}`
        : `<h3>Google ile giriş yap</h3><p class="muted">Paketin, hakların ve cihazların hesabına bağlanır; telefonda ve bilgisayarda aynı Lyra olur. Şifren Lyra'ya hiç gelmez.</p>
          <button class="btn wide" data-signin-ob>Google ile giriş yap</button>${nav(last ? 'Bitir' : 'Şimdilik geç', false)}`;
    } else if (s === 'code') {
      h = `<h3>Paket kodun var mı?</h3><p class="muted">Sana bir Lyra kodu verildiyse (ör. LYRA-MAX-…) Paketim bölümünden girebilirsin. Kodu kopyalayıp yapıştırmak en kolayı.</p>
        <button class="btn ghost wide" data-plans>Paketim'i aç</button>${nav(last ? 'Bitir' : 'Devam', false)}`;
    } else if (s === 'pc') {
      h = `<h3>Telefonundan bilgisayarına</h3><p class="muted">Aynı Google hesabıyla telefondaki Lyra'ya giriş yaparsan bilgisayarına komut verebilir, ekranını canlı izleyebilirsin. Ayrıntılar Bilgisayar sekmesinde.</p>
        <button class="btn ghost wide" data-pc>Bilgisayar sekmesini aç</button>${nav(last ? 'Bitir' : 'Devam', false)}`;
    } else if (s === 'install') {
      h = `<h3>Ana ekrana ekle</h3><p class="muted">Lyra'yı ana ekrandan açınca gerçek bir uygulama gibi tam ekran çalışır.</p>${installSteps()}${nav('Bitir', false)}`;
    }
    box.innerHTML = dots() + h;
    box.querySelector('[data-next]')?.addEventListener('click', () => {
      const n = box.querySelector('#obName');
      if (n) { ctx.prefs.name = n.value.trim().slice(0, 40); ctx.savePrefs(); }
      if (last) finish(); else { i++; render(); }
    });
    box.querySelector('[data-skip]')?.addEventListener('click', finish);
    box.querySelectorAll('[data-p]').forEach(b => b.addEventListener('click', () => {
      ctx.setPersona(Number(b.dataset.p));
      box.querySelectorAll('[data-p]').forEach(x => x.classList.toggle('on', x === b));
    }));
    box.querySelector('[data-signin-ob]')?.addEventListener('click', () => ctx.signIn(() => render()));
    box.querySelector('[data-plans]')?.addEventListener('click', () => { finish(); ctx.openPlans(); });
    box.querySelector('[data-pc]')?.addEventListener('click', () => { finish(); ctx.openPc(); });
    box.querySelector('[data-copy-url]')?.addEventListener('click', e => copyUrl(e.currentTarget));
    box.querySelector('#obName')?.addEventListener('keydown', e => { if (e.key === 'Enter') box.querySelector('[data-next]').click(); });
  };
  render();
  return true;
}
