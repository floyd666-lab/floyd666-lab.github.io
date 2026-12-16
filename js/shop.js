// Магазин в стиле маркетплейса: поиск, промо-баннеры, категории, избранное, карточки со счётчиком
// количества, модальное окно товара, корзина и оформление заказа.
import {
  $, $$, reduced, isTouch, cart, api, toast, escapeHtml, formatPrice, formatNum, openDialog, lockScroll,
  bindPhoneMask, validateContact, setFieldError,
} from './core.js';

const { gsap, ScrollTrigger } = window;
const products = JSON.parse($('#products-data').textContent);
const byId = Object.fromEntries(products.map((p) => [p.id, p]));
const CAT_LABEL = { games: 'Настольная игра', cards: 'Карточная игра', certificates: 'Сертификат', online: 'Онлайн-курс' };

const certVisual = (p, small) => `<div class="cert-visual"><img src="/img/brand/owl-white.png" alt=""><div><div class="cs">${small ? 'Сертификат' : 'Подарочный сертификат'}</div><div class="ct">${escapeHtml(p.certTitle || '')}</div></div><img class="owl-big" src="/img/brand/owl-white.png" alt=""></div>`;
const thumb = (p) => (p.visual === 'certificate' ? certVisual(p, true) : `<img src="/img/${p.images[0]}-sm.webp" alt="" loading="lazy">`);
const unitPrice = (p, variant) => (p.variants ? (p.variants.find((v) => v.id === variant) || p.variants[0]).price : p.price);

// ---------- Каталог ----------
const grid = $('[data-products]');
const state = { cat: 'all', max: Number($('[data-price-max]').value), authored: false, q: '', sort: 'popular' };
const params = new URLSearchParams(location.search);
if (params.get('cat') && byCat(params.get('cat'))) state.cat = params.get('cat');
function byCat(c) { return c === 'all' || c === 'fav' || products.some((p) => p.category === c); }

// ---------- Избранное (хранится в браузере) ----------
const FAV_KEY = 'prioritet-fav-v1';
const fav = {
  read() { try { return JSON.parse(localStorage.getItem(FAV_KEY)) || []; } catch { return []; } },
  has(id) { return this.read().includes(id); },
  toggle(id) {
    const list = this.read();
    const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
    try { localStorage.setItem(FAV_KEY, JSON.stringify(next)); } catch { /* приватный режим */ }
    return next.includes(id);
  },
};
const favCount = $('[data-fav-count]');
const syncFavCount = () => { const n = fav.read().length; favCount.textContent = n ? n : ''; };

// Количество товара в корзине (для товаров без вариантов)
const inCart = (id) => cart.read().filter((i) => i.id === id).reduce((s, i) => s + i.qty, 0);
const NOTE = {
  games: '<i class="ph ph-truck"></i>Доставка по Ташкенту',
  cards: '<i class="ph ph-truck"></i>Доставка по Ташкенту',
  certificates: '<i class="ph ph-paper-plane-tilt"></i>Придёт в Telegram',
  online: '<i class="ph ph-laptop"></i>Доступ в личном кабинете',
};

function cta(p) {
  if (p.variants) return `<button class="mp-add" type="button" data-open="${p.id}">Выбрать номинал</button>`;
  const q = inCart(p.id);
  if (!q) return `<button class="mp-add" type="button" data-add="${p.id}"><i class="ph ph-handbag"></i>В корзину</button>`;
  return `<div class="mp-qty" role="group" aria-label="Количество в корзине">
    <button type="button" data-step="-1" data-id="${p.id}" aria-label="Меньше"><i class="ph ph-minus"></i></button>
    <span><strong>${q}</strong> шт.</span>
    <button type="button" data-step="1" data-id="${p.id}" aria-label="Больше"><i class="ph ph-plus"></i></button>
  </div>`;
}

function card(p) {
  const imgs = p.images || [];
  const media = p.visual === 'certificate'
    ? certVisual(p)
    : `<img src="/img/${imgs[0]}-sm.webp" alt="${escapeHtml(p.title)}" loading="lazy">${imgs[1] ? `<img class="mp-alt" src="/img/${imgs[1]}-sm.webp" alt="" loading="lazy">` : ''}`;
  const isFav = fav.has(p.id);
  return `<article class="mp-card" data-product="${p.id}" tabindex="0" aria-label="${escapeHtml(p.title)}">
    <div class="media mp-media">
      ${media}
      ${p.badge ? `<span class="mp-badge${p.badge === 'Хит' ? ' is-hit' : ''}">${escapeHtml(p.badge)}</span>` : ''}
      <button class="mp-fav${isFav ? ' is-on' : ''}" type="button" data-fav="${p.id}" aria-pressed="${isFav}" aria-label="${isFav ? 'Убрать из избранного' : 'В избранное'}"><i class="ph${isFav ? '-fill' : ''} ph-heart"></i></button>
    </div>
    <div class="mp-body">
      <div class="mp-price">${p.variants ? '<small>от</small> ' : ''}${formatPrice(p.price)}</div>
      <h3 class="mp-title">${escapeHtml(p.title)}</h3>
      <span class="mp-meta">${CAT_LABEL[p.category]}</span>
      <span class="mp-note">${NOTE[p.category] || ''}</span>
      <div class="mp-cta" data-cta="${p.id}">${cta(p)}</div>
    </div>
  </article>`;
}

function filtered() {
  const q = state.q.toLowerCase();
  const favs = fav.read();
  let list = products.filter((p) => (state.cat === 'all' || (state.cat === 'fav' ? favs.includes(p.id) : p.category === state.cat))
    && p.price <= state.max
    && (!state.authored || p.authored)
    && (!q || `${p.title} ${p.short}`.toLowerCase().includes(q)));
  if (state.sort === 'asc') list.sort((a, b) => a.price - b.price);
  if (state.sort === 'desc') list.sort((a, b) => b.price - a.price);
  if (state.sort === 'name') list.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
  if (state.sort === 'popular') list.sort((a, b) => (b.rating - a.rating) || (a.order - b.order));
  return list;
}

const countEl = $('[data-result-count]');
function renderGrid(animate = true) {
  const list = filtered();
  const n = list.length;
  const word = n % 10 === 1 && n % 100 !== 11 ? 'товар' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'товара' : 'товаров';
  countEl.textContent = `Найдено: ${n} ${word}`;
  grid.innerHTML = n ? list.map(card).join('') : `<div class="products-empty"><span class="owl-mark" aria-hidden="true"></span><h3 class="h3">${state.cat === 'fav' ? 'В избранном пока пусто' : 'Ничего не нашлось'}</h3><p>Попробуйте изменить фильтры или поисковый запрос.</p><button class="btn btn-ghost btn-sm" type="button" data-reset>Сбросить фильтры</button></div>`;
  if (animate && !reduced) gsap.fromTo($$('.mp-card', grid), { opacity: 0, y: 24 }, { opacity: 1, y: 0, stagger: 0.03, duration: 0.6, ease: 'power3.out' });
  ScrollTrigger.refresh();
}

function syncFilters() {
  $$('[data-cat]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === state.cat)));
  $('[data-price-max]').value = state.max;
  $('[data-price-label]').textContent = `${formatNum(state.max)} сум`;
  $('[data-authored]').checked = state.authored;
}

$$('[data-cat]').forEach((b) => b.addEventListener('click', () => { state.cat = b.dataset.cat; syncFilters(); renderGrid(); }));
$('[data-price-max]').addEventListener('input', (e) => { state.max = Number(e.target.value); syncFilters(); renderGrid(false); });
$('[data-price-max]').addEventListener('change', () => renderGrid());
$('[data-authored]').addEventListener('change', (e) => { state.authored = e.target.checked; renderGrid(); });
let searchTimer;
$('[data-search]').addEventListener('input', (e) => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { state.q = e.target.value.trim(); renderGrid(); }, 200); });
$('[data-sort]').addEventListener('change', (e) => { state.sort = e.target.value; renderGrid(); });
const toCatalog = () => $('#catalog').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
$('[data-search-form]').addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(searchTimer); state.q = $('[data-search]').value.trim(); renderGrid(); toCatalog(); });
$('[data-promo="authored"]').addEventListener('click', () => { Object.assign(state, { cat: 'all', authored: true }); syncFilters(); renderGrid(); toCatalog(); });
$$('.mp-promo[data-cat]').forEach((b) => b.addEventListener('click', toCatalog));
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-reset]')) return;
  Object.assign(state, { cat: 'all', max: Number($('[data-price-max]').max), authored: false, q: '' });
  $('[data-search]').value = '';
  syncFilters();
  renderGrid();
});

// Фильтры на мобильных выезжают снизу
const side = $('[data-shop-side]');
$('[data-filters-open]').addEventListener('click', () => side.classList.add('is-open'));
$('[data-filters-close]').addEventListener('click', () => side.classList.remove('is-open'));

grid.addEventListener('click', (e) => {
  const f = e.target.closest('[data-fav]');
  if (f) {
    e.stopPropagation();
    const on = fav.toggle(f.dataset.fav);
    f.classList.toggle('is-on', on);
    f.setAttribute('aria-pressed', String(on));
    f.setAttribute('aria-label', on ? 'Убрать из избранного' : 'В избранное');
    f.innerHTML = `<i class="ph${on ? '-fill' : ''} ph-heart"></i>`;
    if (!reduced) gsap.fromTo(f, { scale: 0.7 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' });
    syncFavCount();
    if (state.cat === 'fav') renderGrid(false);
    return;
  }
  const add = e.target.closest('[data-add]');
  if (add) {
    e.stopPropagation();
    const p = byId[add.dataset.add];
    addToCart(p, null, 1, add.closest('.mp-card').querySelector('.media'));
    return;
  }
  const step = e.target.closest('[data-step]');
  if (step) {
    e.stopPropagation();
    cart.setQty(step.dataset.id, null, inCart(step.dataset.id) + Number(step.dataset.step));
    return;
  }
  const open = e.target.closest('[data-open]');
  if (open) { e.stopPropagation(); openProduct(open.dataset.open, open.closest('.mp-card').querySelector('.media')); return; }
  const c = e.target.closest('[data-product]');
  if (c) openProduct(c.dataset.product, c.querySelector('.media'));
});
grid.addEventListener('keydown', (e) => {
  const c = e.target.closest('[data-product]');
  if (c && e.key === 'Enter' && e.target === c) openProduct(c.dataset.product, c.querySelector('.media'));
});

syncFilters();
syncFavCount();
renderGrid(false);
window.addEventListener('cart:change', () => {
  $$('[data-cta]', grid).forEach((el) => { const p = byId[el.dataset.cta]; if (p) el.innerHTML = cta(p); });
});
if (!reduced) {
  ScrollTrigger.create({ trigger: grid, start: 'top 90%', once: true, onEnter: () => gsap.fromTo($$('.mp-card', grid), { opacity: 0, y: 30 }, { opacity: 1, y: 0, stagger: 0.04, duration: 0.7, ease: 'power3.out' }) });
}

// ---------- Модальное окно товара ----------
const modal = $('#product-modal');
const pm = $('[data-pm]', modal);
function openProduct(id, fromEl) {
  const p = byId[id];
  if (!p) return;
  let variant = p.variants ? p.variants[0].id : null;
  let qty = 1;
  const imgs = p.images || [];
  pm.innerHTML = `
    <div class="pm-stage">
      <div class="pm-main" data-pm-main>${p.visual === 'certificate' ? certVisual(p) : `<img src="/img/${imgs[0]}.webp" alt="${escapeHtml(p.title)}">`}</div>
      ${imgs.length > 1 ? `<div class="gm-thumbs" style="margin-top:.6rem">${imgs.map((im, i) => `<button type="button" class="${i ? '' : 'is-active'}" data-pm-thumb="${im}" aria-label="Фото ${i + 1}"><img src="/img/${im}-sm.webp" alt=""></button>`).join('')}</div>` : ''}
    </div>
    <div class="pm-body">
      <div class="meta-list"><span class="badge">${CAT_LABEL[p.category]}</span>${p.badge ? `<span class="badge badge-solid">${escapeHtml(p.badge)}</span>` : ''}</div>
      <h2 class="modal-title" id="pm-title">${escapeHtml(p.title)}</h2>
      <div class="pm-price" data-pm-price>${formatPrice(unitPrice(p, variant))}</div>
      <p class="prose">${escapeHtml(p.description)}</p>
      ${p.variants ? `<div class="stack" style="gap:.6rem"><span class="small muted" style="font-weight:700">Номинал</span><div class="variants" role="radiogroup" aria-label="Номинал">${p.variants.map((v, i) => `<button class="chip${i ? '' : ' is-active'}" type="button" role="radio" aria-checked="${!i}" data-variant="${v.id}">${escapeHtml(v.label)}</button>`).join('')}</div></div>` : ''}
      <ul class="specs">${(p.specs || []).map((s) => `<li><i class="ph ph-check-circle"></i>${escapeHtml(s)}</li>`).join('')}</ul>
      <div class="pm-actions">
        <div class="qty"><button type="button" data-qty="-1" aria-label="Меньше"><i class="ph ph-minus"></i></button><output data-qty-out>1</output><button type="button" data-qty="1" aria-label="Больше"><i class="ph ph-plus"></i></button></div>
        <button class="btn btn-primary btn-lg" type="button" data-pm-add><i class="ph ph-handbag"></i> В корзину</button>
      </div>
    </div>`;
  const main = $('[data-pm-main]', pm);
  $$('[data-pm-thumb]', pm).forEach((b) => b.addEventListener('click', () => {
    $$('[data-pm-thumb]', pm).forEach((x) => x.classList.toggle('is-active', x === b));
    const img = $('img', main);
    if (reduced) { img.src = `/img/${b.dataset.pmThumb}.webp`; return; }
    gsap.to(main, { rotateY: 90, duration: 0.25, ease: 'power2.in', onComplete: () => {
      img.src = `/img/${b.dataset.pmThumb}.webp`;
      gsap.fromTo(main, { rotateY: -90 }, { rotateY: 0, duration: 0.5, ease: 'back.out(1.6)' });
    } });
  }));
  $$('[data-variant]', pm).forEach((b) => b.addEventListener('click', () => {
    variant = b.dataset.variant;
    $$('[data-variant]', pm).forEach((x) => { x.classList.toggle('is-active', x === b); x.setAttribute('aria-checked', String(x === b)); });
    $('[data-pm-price]', pm).textContent = formatPrice(unitPrice(p, variant));
  }));
  $$('[data-qty]', pm).forEach((b) => b.addEventListener('click', () => {
    qty = Math.max(1, Math.min(20, qty + Number(b.dataset.qty)));
    $('[data-qty-out]', pm).textContent = qty;
  }));
  $('[data-pm-add]', pm).addEventListener('click', () => {
    addToCart(p, variant, qty, main);
    setTimeout(() => modal.close(), 350);
  });
  // 3D-наклон картинки внутри модального окна
  if (!isTouch && !reduced) {
    const stage = $('.pm-stage', pm);
    stage.addEventListener('pointermove', (e) => {
      const r = main.getBoundingClientRect();
      gsap.to(main, { rotateY: ((e.clientX - r.left) / r.width - 0.5) * 16, rotateX: (0.5 - (e.clientY - r.top) / r.height) * 12, duration: 0.6 });
    });
    stage.addEventListener('pointerleave', () => gsap.to(main, { rotateX: 0, rotateY: 0, duration: 0.8 }));
  }
  openDialog(modal);
  if (!reduced && fromEl) {
    const from = fromEl.getBoundingClientRect();
    const to = main.getBoundingClientRect();
    gsap.from(main, { x: from.left - to.left, y: from.top - to.top, scaleX: from.width / to.width, scaleY: from.height / to.height, rotateY: -25, transformOrigin: '0 0', duration: 0.9, ease: 'expo.out', clearProps: 'transform' });
  }
}
modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('[data-close]')) modal.close(); });

// ---------- Добавление в корзину с полётом ----------
function addToCart(p, variant, qty, fromEl) {
  cart.add(p.id, variant, qty);
  toast(`«${p.title}» в корзине`, 'ph-handbag');
  const target = $('[data-cart-open]');
  if (reduced || !fromEl || !target) return;
  const a = fromEl.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  const fly = document.createElement('div');
  fly.className = 'fly-dot';
  fly.innerHTML = thumb(p);
  document.body.appendChild(fly);
  const sx = a.left + a.width / 2 - 32, sy = a.top + a.height / 2 - 32;
  // Шапка в этот момент выезжает сверху, поэтому считаем конечную позицию иконки относительно шапки
  const hdr = $('[data-header]').getBoundingClientRect();
  const ex = b.left + b.width / 2 - 32, ey = (b.top - hdr.top) + b.height / 2 - 32;
  gsap.set(fly, { x: sx, y: sy, scale: 1.6, rotate: -8 });
  const tl = gsap.timeline({ onComplete: () => fly.remove() });
  tl.to(fly, { x: ex, duration: 0.9, ease: 'power1.inOut' }, 0)
    .to(fly, { y: Math.min(sy, ey) - 140, duration: 0.42, ease: 'power2.out' }, 0)
    .to(fly, { y: ey, duration: 0.48, ease: 'power2.in' }, 0.42)
    .to(fly, { scale: 0.25, rotate: 360, opacity: 0.3, duration: 0.9, ease: 'power2.in' }, 0);
}

// ---------- Корзина ----------
const drawer = $('[data-drawer]');
const body = $('[data-cart-body]');
const foot = $('[data-cart-foot]');
let view = 'cart';

function cartLines() {
  return cart.read().map((i) => {
    const p = byId[i.id];
    if (!p) return null;
    const v = p.variants ? p.variants.find((x) => x.id === i.variant) || p.variants[0] : null;
    return { ...i, p, v, unit: v ? v.price : p.price };
  }).filter(Boolean);
}

function renderCart() {
  const lines = cartLines();
  const total = lines.reduce((s, l) => s + l.unit * l.qty, 0);
  if (view === 'done') return;
  if (!lines.length) {
    view = 'cart';
    body.innerHTML = '<div class="cart-empty"><span class="owl-mark" aria-hidden="true"></span><h3 class="h3">Корзина пуста</h3><p>Загляните в каталог: там авторские игры и сертификаты в подарок.</p></div>';
    foot.innerHTML = '<button class="btn btn-primary btn-block" type="button" data-drawer-close>Перейти к товарам</button>';
    return;
  }
  if (view === 'cart') {
    body.innerHTML = lines.map((l) => `
      <div class="cart-item">
        <div class="thumb">${thumb(l.p)}</div>
        <div><strong>${escapeHtml(l.p.title)}</strong><small>${l.v ? `${escapeHtml(l.v.label)}, ` : ''}${formatPrice(l.unit)}</small></div>
        <div class="ci-side">
          <div class="qty"><button type="button" data-cq="-1" data-id="${l.id}" data-v="${l.variant ?? ''}" aria-label="Меньше"><i class="ph ph-minus"></i></button><output>${l.qty}</output><button type="button" data-cq="1" data-id="${l.id}" data-v="${l.variant ?? ''}" aria-label="Больше"><i class="ph ph-plus"></i></button></div>
        </div>
      </div>`).join('');
    foot.innerHTML = `<div class="cart-total"><span class="muted">Итого</span><strong>${formatPrice(total)}</strong></div><button class="btn btn-primary btn-lg btn-block" type="button" data-checkout>Оформить заказ <i class="ph ph-arrow-right"></i></button>`;
  } else if (view === 'checkout') {
    const needsDelivery = lines.some((l) => ['games', 'cards'].includes(l.p.category));
    body.innerHTML = `
      <button class="link-arrow" type="button" data-back style="color:var(--text-2)"><i class="ph ph-arrow-left"></i> Вернуться в корзину</button>
      <form class="form" data-order-form novalidate>
        <div class="field"><label for="o-name">Имя</label><input class="input" id="o-name" name="name" autocomplete="name" placeholder="Ваше имя"><div class="field-error"></div></div>
        <div class="field"><label for="o-phone">Телефон</label><input class="input" id="o-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+998 __ ___-__-__" data-phone><div class="field-error"></div></div>
        <div class="field"><span class="label">Получение</span>
          <div class="pay-options" style="grid-template-columns:1fr 1fr">
            <label class="pay-opt"><input type="radio" name="delivery" value="Самовывоз из Nest One" ${needsDelivery ? 'checked' : ''}><span>Самовывоз<small>Nest One, офис 15</small></span></label>
            <label class="pay-opt"><input type="radio" name="delivery" value="Доставка по Ташкенту"><span>Доставка<small>по Ташкенту</small></span></label>
            ${needsDelivery ? '' : '<label class="pay-opt" style="grid-column:1/-1"><input type="radio" name="delivery" value="Электронно" checked><span>Электронно<small>в Telegram или на e-mail</small></span></label>'}
          </div>
        </div>
        <div class="field" data-address hidden><label for="o-addr">Адрес доставки</label><input class="input" id="o-addr" name="address" autocomplete="street-address" placeholder="Улица, дом, квартира"></div>
        <div class="field"><label for="o-comment">Комментарий <span class="muted">(необязательно)</span></label><textarea class="textarea" id="o-comment" name="comment" rows="2" placeholder="Например, подписать сертификат"></textarea></div>
        <div class="field"><span class="label">Оплата</span>
          <div class="pay-options">
            <label class="pay-opt"><input type="radio" name="payment" value="payme" checked><span>Payme<small>онлайн</small></span></label>
            <label class="pay-opt"><input type="radio" name="payment" value="click"><span>Click<small>онлайн</small></span></label>
            <label class="pay-opt"><input type="radio" name="payment" value="cash"><span>При получении<small>или переводом</small></span></label>
          </div>
        </div>
      </form>`;
    foot.innerHTML = `<div class="cart-total"><span class="muted">К оплате</span><strong>${formatPrice(total)}</strong></div><button class="btn btn-primary btn-lg btn-block" type="button" data-place-order>Подтвердить заказ</button><p class="hint">Менеджер свяжется с вами для подтверждения заказа.</p>`;
    const form = $('[data-order-form]', body);
    $$('[data-phone]', form).forEach(bindPhoneMask);
    const addr = $('[data-address]', form);
    form.addEventListener('change', () => { addr.hidden = form.elements.delivery.value !== 'Доставка по Ташкенту'; });
  }
}

async function placeOrder(btn) {
  const form = $('[data-order-form]', body);
  if (!validateContact(form)) { form.querySelector('[aria-invalid="true"]')?.focus(); return; }
  const fd = new FormData(form);
  if (fd.get('delivery') === 'Доставка по Ташкенту' && !String(fd.get('address') || '').trim()) {
    toast('Укажите адрес доставки', 'ph-map-pin');
    form.elements.address.focus();
    return;
  }
  btn.classList.add('is-loading');
  const r = await api('/api/order', {
    items: cart.read(),
    payment: fd.get('payment'),
    customer: { name: fd.get('name'), phone: fd.get('phone'), delivery: fd.get('delivery'), address: fd.get('address'), comment: fd.get('comment') },
  });
  btn.classList.remove('is-loading');
  if (!r.ok) {
    if (r.field) setFieldError(form, r.field, r.message);
    toast(r.message || 'Не удалось оформить заказ', 'ph-warning-circle');
    return;
  }
  view = 'done';
  cart.clear();
  body.innerHTML = `<div class="form-success"><span class="owl-mark owl-ok" aria-hidden="true"></span><h3 class="h3">Заказ ${escapeHtml(r.orderId)} принят</h3><p class="muted">Сумма: ${formatPrice(r.total)}. ${r.payUrl ? 'Перейдите к оплате, чтобы завершить заказ.' : 'Онлайн-оплата через Payme и Click скоро появится. Менеджер свяжется с вами, подтвердит заказ и пришлёт ссылку на оплату.'}</p></div>`;
  foot.innerHTML = r.payUrl
    ? `<a class="btn btn-primary btn-lg btn-block" href="${escapeHtml(r.payUrl)}">Перейти к оплате <i class="ph ph-arrow-up-right"></i></a>`
    : '<button class="btn btn-ghost btn-block" type="button" data-drawer-close>Продолжить покупки</button>';
  if (!reduced) gsap.from(body.firstElementChild, { scale: 0.9, opacity: 0, duration: 0.8, ease: 'back.out(1.7)' });
}

drawer.addEventListener('click', (e) => {
  const q = e.target.closest('[data-cq]');
  if (q) {
    const items = cart.read();
    const it = items.find((i) => i.id === q.dataset.id && String(i.variant ?? '') === q.dataset.v);
    if (it) cart.setQty(it.id, it.variant, it.qty + Number(q.dataset.cq));
    return;
  }
  if (e.target.closest('[data-checkout]')) { view = 'checkout'; renderCart(); return; }
  if (e.target.closest('[data-back]')) { view = 'cart'; renderCart(); return; }
  if (e.target.closest('[data-place-order]')) { placeOrder(e.target.closest('[data-place-order]')); return; }
  if (e.target.closest('[data-drawer-close]')) closeDrawer();
});

function openDrawer() {
  if (view === 'done') view = 'cart';
  renderCart();
  drawer.classList.add('is-open');
  drawer.setAttribute('aria-hidden', 'false');
  lockScroll(true);
  setTimeout(() => $('.drawer-head [data-drawer-close]', drawer).focus(), 50);
  if (!reduced) gsap.fromTo($$('.cart-item', body), { x: 60, opacity: 0 }, { x: 0, opacity: 1, stagger: 0.06, duration: 0.7, delay: 0.2 });
}
function closeDrawer() {
  drawer.classList.remove('is-open');
  drawer.setAttribute('aria-hidden', 'true');
  lockScroll(false);
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawer.classList.contains('is-open')) closeDrawer(); });
window.addEventListener('cart:open', openDrawer);
window.addEventListener('cart:change', () => { if (drawer.classList.contains('is-open') && view === 'cart') renderCart(); });
if (location.hash === '#cart') setTimeout(openDrawer, 600);
window.addEventListener('hashchange', () => { if (location.hash === '#cart') openDrawer(); });
drawer.addEventListener('transitionend', () => { if (!drawer.classList.contains('is-open') && location.hash === '#cart') history.replaceState(null, '', location.pathname + location.search); });
