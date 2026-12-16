// Глобальная инициализация: плавный скролл, шапка, меню, анимации появления,
// магнитные кнопки, 3D-наклон карточек, счётчики, заявки, корзина, переходы между страницами.
import {
  $, $$, reduced, isTouch, state, cart, toast, bindPhoneMask, submitLead, successMarkup, openDialog, lockScroll,
} from './core.js';

const { gsap, ScrollTrigger, SplitText, Lenis } = window;
gsap.registerPlugin(ScrollTrigger, SplitText);
gsap.defaults({ ease: 'expo.out' });

// ---------- Светлая и тёмная тема ----------
const root = document.documentElement;
const THEME_KEY = 'prioritet-theme';
const metaTheme = $('[data-theme-color]');
function syncThemeUi() {
  const dark = root.dataset.theme === 'dark';
  if (metaTheme) metaTheme.content = dark ? '#2d415a' : '#ffffff';
  $$('[data-theme-toggle]').forEach((b) => b.setAttribute('aria-label', dark ? 'Включить светлую тему' : 'Включить тёмную тему'));
}
function applyTheme(theme, remember) {
  if (!reduced) {
    root.classList.add('theme-anim');
    setTimeout(() => root.classList.remove('theme-anim'), 650);
  }
  root.dataset.theme = theme;
  if (remember) { try { localStorage.setItem(THEME_KEY, theme); } catch { /* приватный режим */ } }
  syncThemeUi();
  window.dispatchEvent(new CustomEvent('theme:change', { detail: theme }));
}
syncThemeUi();
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-theme-toggle]')) applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
});
// Если посетитель сам не выбирал тему, следуем настройке устройства
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
  let saved = null;
  try { saved = localStorage.getItem(THEME_KEY); } catch { /* нет доступа */ }
  if (!saved) applyTheme(e.matches ? 'dark' : 'light', false);
});

// ---------- Плавный скролл ----------
if (!reduced && Lenis) {
  const lenis = new Lenis({ lerp: 0.095, smoothWheel: true, wheelMultiplier: 1 });
  state.lenis = lenis;
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

// Якорные ссылки
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || a.getAttribute('href').length < 2) return;
  const target = $(a.getAttribute('href'));
  if (!target) return;
  e.preventDefault();
  if (state.lenis) state.lenis.scrollTo(target, { offset: -80 });
  else target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
});

// ---------- Шапка ----------
const header = $('[data-header]');
let menuOpen = false;
ScrollTrigger.create({
  start: 0,
  end: 'max',
  onUpdate(self) {
    const y = self.scroll();
    header.classList.toggle('is-scrolled', y > 30);
    // Шапка прячется при прокрутке вниз (но не сразу после добавления товара в корзину)
    if (Date.now() - (window.__headerPinnedAt || 0) > 1800) header.classList.toggle('is-hidden', !menuOpen && self.direction === 1 && y > 500);
  },
});

// Страница могла открыться уже прокрученной (якорь или возврат назад)
header.classList.toggle('is-scrolled', window.scrollY > 30);

// ---------- Мобильное меню ----------
const burger = $('[data-menu-toggle]');
const menu = $('#mobile-menu');
function setMenu(open) {
  menuOpen = open;
  burger.setAttribute('aria-expanded', String(open));
  document.body.classList.toggle('menu-open', open);
  lockScroll(open);
  if (open) {
    menu.hidden = false;
    header.classList.remove('is-hidden');
    if (!reduced) {
      gsap.fromTo(menu, { clipPath: 'circle(0% at 95% 3%)' }, { clipPath: 'circle(150% at 95% 3%)', duration: 0.9, ease: 'power3.inOut' });
      gsap.fromTo($$('nav a', menu), { y: 40, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.05, delay: 0.25, duration: 0.8 });
    }
  } else if (!reduced) {
    gsap.to(menu, { clipPath: 'circle(0% at 95% 3%)', duration: 0.6, ease: 'power3.inOut', onComplete: () => { menu.hidden = true; } });
  } else {
    menu.hidden = true;
  }
}
burger?.addEventListener('click', () => setMenu(!menuOpen));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen) setMenu(false); });
window.matchMedia('(min-width: 1241px)').addEventListener('change', (e) => { if (e.matches && menuOpen) setMenu(false); });

// ---------- Анимации появления ----------
function initReveals(root = document) {
  if (reduced) {
    $$('[data-reveal]', root).forEach((el) => { el.style.opacity = 1; el.style.transform = 'none'; });
    $$('[data-split]', root).forEach((el) => el.classList.add('is-split'));
    return;
  }
  ScrollTrigger.batch($$('[data-reveal]', root), {
    start: 'top 90%',
    once: true,
    onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, scale: 1, duration: 1.2, stagger: 0.09, overwrite: true }),
  });
  $$('[data-split]', root).forEach((el) => {
    SplitText.create(el, {
      type: 'lines',
      mask: 'lines',
      linesClass: 'split-line',
      autoSplit: true,
      onSplit(self) {
        el.classList.add('is-split');
        return gsap.from(self.lines, {
          yPercent: 115,
          duration: 1.25,
          stagger: 0.1,
          scrollTrigger: el.hasAttribute('data-split-now') ? undefined : { trigger: el, start: 'top 90%', once: true },
          delay: el.hasAttribute('data-split-now') ? Number(el.dataset.delay || 0) : 0,
        });
      },
    });
  });
}
document.fonts?.ready.then(() => initReveals()) ?? initReveals();
window.__initReveals = initReveals;

// ---------- Счётчики ----------
$$('[data-count]').forEach((el) => {
  const to = Number(el.dataset.count);
  const from = Number(el.dataset.from || 0);
  if (reduced) { el.textContent = to; return; }
  const obj = { v: from };
  el.textContent = from;
  ScrollTrigger.create({
    trigger: el,
    start: 'top 92%',
    once: true,
    onEnter: () => gsap.to(obj, { v: to, duration: 2.2, ease: 'power3.out', onUpdate: () => { el.textContent = Math.round(obj.v); } }),
  });
});

// ---------- Микровзаимодействия (только на устройствах с мышью) ----------
if (!isTouch && !reduced) {
  // 3D-наклон карточек с бликом
  window.__bindTilt = (root = document) => {
    $$('[data-tilt]', root).forEach((el) => {
      if (el.__tilt) return;
      el.__tilt = true;
      el.classList.add('tilt');
      if (!el.querySelector(':scope > .glare')) el.insertAdjacentHTML('beforeend', '<span class="glare" aria-hidden="true"></span>');
      const max = Number(el.dataset.tilt || 8);
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        el.style.transform = `perspective(1000px) rotateX(${(0.5 - py) * max}deg) rotateY(${(px - 0.5) * max}deg) translateZ(0)`;
        el.style.setProperty('--gx', `${px * 100}%`);
        el.style.setProperty('--gy', `${py * 100}%`);
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  };
  window.__bindTilt();

  // Светящаяся рамка под курсором
  document.addEventListener('pointermove', (e) => {
    const s = e.target.closest('.spot');
    if (!s) return;
    const r = s.getBoundingClientRect();
    s.style.setProperty('--sx', `${e.clientX - r.left}px`);
    s.style.setProperty('--sy', `${e.clientY - r.top}px`);
  }, { passive: true });
} else {
  window.__bindTilt = () => {};
}

// ---------- Заявки ----------
const leadModal = $('#lead-modal');
const leadWrap = leadModal?.querySelector('[data-form-wrap]');
const leadTemplate = leadWrap?.innerHTML;

function bindLeadForm(form, onDone) {
  $$('[data-phone]', form).forEach(bindPhoneMask);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const extra = {};
    if (form.dataset.details) {
      try { extra.details = JSON.parse(form.dataset.details); } catch { /* нет деталей */ }
    }
    if (await submitLead(form, extra)) onDone(form);
  });
}

function openLead(topic, sub, details) {
  leadWrap.innerHTML = leadTemplate;
  const form = leadWrap.querySelector('[data-lead-form]');
  form.elements.topic.value = topic || 'Заявка с сайта';
  if (details) form.dataset.details = JSON.stringify(details);
  if (sub) leadWrap.querySelector('[data-lead-sub]').textContent = sub;
  leadWrap.querySelector('#lead-title').textContent = topic && topic.startsWith('Запись') ? topic : 'Оставить заявку';
  bindLeadForm(form, () => { leadWrap.innerHTML = successMarkup(); });
  openDialog(leadModal);
  setTimeout(() => form.elements.name.focus(), 50);
}
window.__openLead = openLead;

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-lead]');
  if (!t) return;
  e.preventDefault();
  if (menuOpen) setMenu(false);
  openLead(t.dataset.topic, t.dataset.sub);
});
leadModal?.addEventListener('click', (e) => {
  if (e.target === leadModal || e.target.closest('[data-close]')) leadModal.close();
});

// Встроенные формы на страницах
$$('form[data-inline-lead]').forEach((form) => {
  bindLeadForm(form, (f) => {
    const wrap = f.closest('[data-form-host]') || f;
    wrap.innerHTML = successMarkup();
    if (!reduced) gsap.from(wrap.firstElementChild, { opacity: 0, y: 20, duration: 0.8 });
  });
});

// ---------- Корзина в шапке ----------
const counter = $('[data-cart-count]');
const cartBtn = $('[data-cart-open]');
function renderCount(bump) {
  const n = cart.count();
  counter.textContent = n;
  counter.classList.toggle('has-items', n > 0);
  if (bump && n > 0) { cartBtn.classList.remove('is-bump'); void cartBtn.offsetWidth; cartBtn.classList.add('is-bump'); }
}
renderCount(false);
window.addEventListener('cart:change', () => { window.__headerPinnedAt = Date.now(); header.classList.remove('is-hidden'); renderCount(true); });
window.addEventListener('storage', (e) => { if (e.key && e.key.startsWith('prioritet-cart')) renderCount(false); });
cartBtn?.addEventListener('click', (e) => {
  if (location.pathname.replace(/\/+$/, '') === '/shop') {
    e.preventDefault();
    window.dispatchEvent(new CustomEvent('cart:open'));
  }
});

// ---------- Переходы между страницами ----------
const curtain = $('.curtain');
if (!reduced && curtain) {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (a.target === '_blank' || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.pathname.startsWith('/api') || url.pathname.match(/\.(pdf|png|jpe?g|webp|mp4)$/)) return;
    const norm = (p) => p.replace(/\/+$/, '') || '/';
    if (norm(url.pathname) === norm(location.pathname) && url.hash) return;
    e.preventDefault();
    curtain.classList.remove('is-out');
    curtain.classList.add('is-in');
    setTimeout(() => { location.href = url.href; }, 520);
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) { curtain.classList.remove('is-in'); curtain.classList.add('is-out'); }
  });
}

// ---------- Подвал: большой логотип ровно по ширине и кнопка «Наверх» ----------
const fitBrand = $('[data-fit-brand]');
if (fitBrand) {
  const fit = () => {
    const box = fitBrand.parentElement.clientWidth;
    fitBrand.style.fontSize = '100px';
    const w = fitBrand.scrollWidth;
    if (w) fitBrand.style.fontSize = `${(100 * box) / w}px`;
  };
  document.fonts?.ready.then(fit);
  new ResizeObserver(fit).observe(fitBrand.parentElement);
}
$('[data-to-top]')?.addEventListener('click', () => {
  if (state.lenis) state.lenis.scrollTo(0, { duration: 1.6 });
  else window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
});

// Заголовки карточек тренингов: слова не переносятся, шрифт уменьшается, пока самое длинное слово не влезет
const fitTitle = (h) => {
  h.style.fontSize = '';
  if (h.scrollWidth <= h.clientWidth + 0.5) return;
  // сразу уменьшаем пропорционально переполнению, потом добираем мелкими шагами (1-2 перерасчёта вместо десятков)
  let size = parseFloat(getComputedStyle(h).fontSize) * (h.clientWidth / h.scrollWidth);
  size = Math.max(11, Math.floor(size * 2) / 2);
  h.style.fontSize = `${size}px`;
  while (h.scrollWidth > h.clientWidth + 0.5 && size > 11) {
    size -= 0.5;
    h.style.fontSize = `${size}px`;
  }
};
const cardTitles = $$('.t-card h3');
if (cardTitles.length) {
  const fitAll = () => cardTitles.forEach(fitTitle);
  document.fonts?.ready.then(fitAll);
  // ширина карточек меняется (закреплённая лента, ресайз): подгоняем при каждом изменении
  const ro = new ResizeObserver((entries) => entries.forEach((e) => fitTitle(e.target)));
  cardTitles.forEach((h) => ro.observe(h));
}

// Пересчёт триггеров после загрузки изображений
window.addEventListener('load', () => ScrollTrigger.refresh());

// Сообщение после возврата с оплаты
const paid = new URLSearchParams(location.search).get('paid');
if (paid) toast(`Спасибо! Заказ ${paid} принят, мы проверим оплату.`);
