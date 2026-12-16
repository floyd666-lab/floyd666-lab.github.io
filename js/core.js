// Общие утилиты для всех страниц (импортируются и app.js, и скриптами страниц).

export const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isTouch = window.matchMedia('(hover: none)').matches;
export const $ = (s, root = document) => root.querySelector(s);
export const $$ = (s, root = document) => [...root.querySelectorAll(s)];
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;

const nf = new Intl.NumberFormat('ru-RU');
export const formatNum = (n) => nf.format(n).replace(/ /g, ' ');
export const formatPrice = (n) => `${formatNum(n)} сум`;

export const state = { lenis: null };

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function picture(name, alt = '', cls = '') {
  return `<img src="/img/${name}-sm.webp" srcset="/img/${name}-sm.webp 800w, /img/${name}.webp 1600w" sizes="(max-width: 768px) 100vw, 40vw" alt="${escapeHtml(alt)}" loading="lazy" decoding="async"${cls ? ` class="${cls}"` : ''}>`;
}

export async function api(url, body, method = 'POST') {
  // Статичная версия сайта (GitHub Pages): сервера нет, заявки, заказы и вход пока не работают
  if (window.__STATIC_SITE) return { ok: false, status: 0, message: window.__STATIC_SITE.message };
  const r = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  let data = {};
  try { data = await r.json(); } catch { /* пустой ответ */ }
  return { ok: r.ok && data.ok !== false, status: r.status, ...data };
}

let toastTimer;
export function toast(text, icon = 'ph-check-circle') {
  const el = $('[data-toast]');
  if (!el) return;
  el.querySelector('span').textContent = text;
  el.querySelector('i').className = `ph-fill ${icon}`;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 3800);
}

export function lockScroll(lock) {
  if (state.lenis) lock ? state.lenis.stop() : state.lenis.start();
  document.documentElement.style.overflow = lock ? 'hidden' : '';
}

// ---------- Корзина (общая для всех страниц) ----------
const CART_KEY = 'prioritet-cart-v1';
let cartMemory = null; // запасной вариант, если браузер не даёт писать в localStorage (приватный режим)
export const cart = {
  read() {
    if (cartMemory) return cartMemory.map((i) => ({ ...i }));
    try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch { return []; }
  },
  write(items) {
    try { localStorage.setItem(CART_KEY, JSON.stringify(items)); cartMemory = null; } catch { cartMemory = items.map((i) => ({ ...i })); }
    window.dispatchEvent(new CustomEvent('cart:change', { detail: items }));
  },
  count() { return this.read().reduce((s, i) => s + i.qty, 0); },
  add(id, variant = null, qty = 1) {
    const items = this.read();
    const hit = items.find((i) => i.id === id && i.variant === variant);
    if (hit) hit.qty = Math.min(20, hit.qty + qty);
    else items.push({ id, variant, qty });
    this.write(items);
  },
  setQty(id, variant, qty) {
    let items = this.read();
    items = qty <= 0 ? items.filter((i) => !(i.id === id && i.variant === variant)) : items.map((i) => (i.id === id && i.variant === variant ? { ...i, qty: Math.min(20, qty) } : i));
    this.write(items);
  },
  clear() { this.write([]); },
};

// ---------- Маска телефона +998 ----------
export function bindPhoneMask(input) {
  const format = (v) => {
    let d = v.replace(/\D/g, '');
    if (d.startsWith('998')) d = d.slice(3);
    d = d.slice(0, 9);
    let out = '+998';
    if (d.length) out += ` ${d.slice(0, 2)}`;
    if (d.length > 2) out += ` ${d.slice(2, 5)}`;
    if (d.length > 5) out += `-${d.slice(5, 7)}`;
    if (d.length > 7) out += `-${d.slice(7, 9)}`;
    return out;
  };
  input.addEventListener('focus', () => { if (!input.value) input.value = '+998 '; });
  input.addEventListener('blur', () => { if (input.value.trim() === '+998') input.value = ''; });
  input.addEventListener('input', () => { input.value = format(input.value); });
}

export function setFieldError(form, name, msg) {
  const input = form.elements[name];
  const field = input?.closest('.field');
  if (!field) return;
  field.classList.toggle('has-error', Boolean(msg));
  const err = field.querySelector('.field-error');
  if (err) err.textContent = msg || '';
  if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
}

export function validateContact(form) {
  let ok = true;
  const name = form.elements.name?.value.trim() || '';
  const phone = form.elements.phone?.value || '';
  if (form.elements.name) { const m = name.length < 2 ? 'Укажите имя' : ''; setFieldError(form, 'name', m); ok = ok && !m; }
  if (form.elements.phone) { const m = phone.replace(/\D/g, '').length < 12 ? 'Введите номер полностью' : ''; setFieldError(form, 'phone', m); ok = ok && !m; }
  return ok;
}

// Отправка заявки с любой формы (data-lead-form)
export async function submitLead(form, extra = {}) {
  if (!validateContact(form)) { form.querySelector('[aria-invalid="true"]')?.focus(); return false; }
  const btn = form.querySelector('[type="submit"]');
  btn?.classList.add('is-loading');
  const data = Object.fromEntries(new FormData(form).entries());
  const res = await api('/api/lead', { ...data, ...extra, page: location.pathname });
  btn?.classList.remove('is-loading');
  if (!res.ok) {
    if (res.field) setFieldError(form, res.field, res.message);
    toast(res.message || 'Не удалось отправить. Позвоните нам, пожалуйста.', 'ph-warning-circle');
    return false;
  }
  return true;
}

export function successMarkup(title = 'Заявка отправлена', text = 'Мы свяжемся с вами в течение рабочего дня.') {
  return `<div class="form-success"><span class="owl-mark owl-ok" aria-hidden="true"></span><h3 class="h3">${escapeHtml(title)}</h3><p class="muted">${escapeHtml(text)}</p></div>`;
}

// ---------- Лайтбокс ----------
export function openLightbox(images, index = 0) {
  const lb = $('[data-lightbox]');
  if (!lb) return;
  const img = $('[data-lb-img]', lb);
  const thumbs = $('[data-lb-thumbs]', lb);
  const count = $('[data-lb-count]', lb);
  let i = index;
  thumbs.innerHTML = images.map((src, k) => `<button type="button" aria-label="Фото ${k + 1}"><img src="/img/${src}-sm.webp" alt=""></button>`).join('');
  const show = (n) => {
    i = (n + images.length) % images.length;
    img.src = `/img/${images[i]}.webp`;
    count.textContent = `${i + 1} / ${images.length}`;
    $$('button', thumbs).forEach((b, k) => b.classList.toggle('is-active', k === i));
    if (window.gsap && !reduced) gsap.fromTo(img, { opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1, duration: 0.5, ease: 'expo.out' });
  };
  $$('button', thumbs).forEach((b, k) => b.addEventListener('click', () => show(k)));
  const onKey = (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') show(i + 1);
    if (e.key === 'ArrowLeft') show(i - 1);
  };
  const next = () => show(i + 1);
  const prev = () => show(i - 1);
  const close = () => {
    lb.classList.remove('is-open');
    lb.setAttribute('aria-hidden', 'true');
    lockScroll(false);
    document.removeEventListener('keydown', onKey);
    $('[data-lb-next]', lb).removeEventListener('click', next);
    $('[data-lb-prev]', lb).removeEventListener('click', prev);
    $('[data-lb-close]', lb).removeEventListener('click', close);
  };
  $('[data-lb-next]', lb).addEventListener('click', next);
  $('[data-lb-prev]', lb).addEventListener('click', prev);
  $('[data-lb-close]', lb).addEventListener('click', close);
  document.addEventListener('keydown', onKey);
  lb.classList.add('is-open');
  lb.setAttribute('aria-hidden', 'false');
  lockScroll(true);
  show(i);
  $('[data-lb-close]', lb).focus();
}

// Вешает лайтбокс на контейнер с элементами [data-photo="photos/x"]
export function bindGallery(root) {
  const items = $$('[data-photo]', root);
  const list = items.map((el) => el.dataset.photo);
  items.forEach((el, i) => {
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', el.getAttribute('aria-label') || `Открыть фото ${i + 1}`);
    const open = () => openLightbox(list, i);
    el.addEventListener('click', open);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  });
}

// Открывает модальное окно (dialog) с анимацией
export function openDialog(dialog) {
  if (!dialog.open) dialog.showModal();
  lockScroll(true);
  const close = () => { if (!document.querySelector('dialog[open]')) lockScroll(false); };
  dialog.addEventListener('close', close, { once: true });
}
