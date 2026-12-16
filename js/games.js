// Каталог игр: фильтр, сортировка, переворот карт на сенсорных экранах, модальное окно с галереей.
import { $, $$, reduced, isTouch, escapeHtml, formatPrice, openDialog } from './core.js';

const { gsap, ScrollTrigger, Flip } = window;
const grid = $('[data-games]');
const cards = $$('[data-game]', grid);
const data = JSON.parse($('#games-data').textContent);
let group = 'all';
let sort = 'default';

function apply() {
  const sorted = [...cards].sort((a, b) => {
    if (sort === 'asc') return a.dataset.price - b.dataset.price;
    if (sort === 'desc') return b.dataset.price - a.dataset.price;
    return a.dataset.order - b.dataset.order;
  });
  sorted.forEach((c) => grid.appendChild(c));
  const visible = [];
  cards.forEach((c) => {
    const show = group === 'all' || c.dataset.group === group;
    c.classList.toggle('is-hidden', !show);
    if (show) visible.push(c);
  });
  if (!reduced) gsap.fromTo(visible, { opacity: 0, y: 30, rotateY: -20 }, { opacity: 1, y: 0, rotateY: 0, stagger: 0.05, duration: 0.8 });
  ScrollTrigger.refresh();
}

$$('[data-game-filter] .chip').forEach((chip) => chip.addEventListener('click', () => {
  $$('[data-game-filter] .chip').forEach((c) => { c.classList.toggle('is-active', c === chip); c.setAttribute('aria-pressed', String(c === chip)); });
  group = chip.dataset.group;
  apply();
}));
$('[data-game-sort]').addEventListener('change', (e) => { sort = e.target.value; apply(); });

if (!reduced) {
  ScrollTrigger.batch(cards, {
    start: 'top 92%', once: true,
    onEnter: (b) => gsap.fromTo(b, { opacity: 0, y: 60, rotateX: -18 }, { opacity: 1, y: 0, rotateX: 0, stagger: 0.08, duration: 1.1 }),
  });
}

// На телефонах карта переворачивается по нажатию
if (isTouch) {
  cards.forEach((c) => c.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    c.classList.toggle('is-flipped');
  }));
}

// ---------- Модальное окно игры ----------
const modal = $('#game-modal');
const body = $('[data-gm]', modal);
function openGame(id) {
  const g = data.find((x) => x.id === id);
  if (!g) return;
  body.innerHTML = `
    <div class="gm-gallery">
      <div class="media main"><img src="/img/${g.images[0]}.webp" alt="${escapeHtml(g.title)}" data-gm-main></div>
      ${g.images.length > 1 ? `<div class="gm-thumbs">${g.images.map((im, i) => `<button type="button" class="${i === 0 ? 'is-active' : ''}" data-gm-thumb="${im}" aria-label="Фото ${i + 1}"><img src="/img/${im}-sm.webp" alt=""></button>`).join('')}</div>` : ''}
    </div>
    <div class="gm-body">
      <span class="badge">${escapeHtml(g.type)}</span>
      <h2 class="modal-title" id="gm-title">«${escapeHtml(g.title)}»</h2>
      ${g.author ? `<p class="gm-author"><i class="ph ph-pen-nib"></i>Автор: ${escapeHtml(g.author)}</p>` : ''}
      <div class="prose">${g.description.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}</div>
      <ul class="specs">${g.facts.filter((f) => !(g.author && /^Автор/i.test(f))).map((f) => `<li><i class="ph ph-check-circle"></i>${escapeHtml(f)}</li>`).join('')}</ul>
      <div class="gm-buy">
        <div><span class="gm-price-label">Цена участия</span><div class="price">${formatPrice(g.price)}</div></div>
        <button class="btn btn-primary btn-lg" type="button" data-lead data-topic="Запись на игру «${escapeHtml(g.title)}»">Записаться</button>
      </div>
    </div>`;
  $$('[data-gm-thumb]', body).forEach((b) => b.addEventListener('click', () => {
    $$('[data-gm-thumb]', body).forEach((x) => x.classList.toggle('is-active', x === b));
    const main = $('[data-gm-main]', body);
    main.src = `/img/${b.dataset.gmThumb}.webp`;
    if (!reduced) gsap.fromTo(main, { opacity: 0, scale: 1.05 }, { opacity: 1, scale: 1, duration: 0.6 });
  }));
  openDialog(modal);
  history.replaceState(null, '', `#${id}`);
}
modal.addEventListener('click', (e) => {
  if (e.target === modal || e.target.closest('[data-close]')) modal.close();
  if (e.target.closest('[data-lead]')) modal.close();
});
modal.addEventListener('close', () => history.replaceState(null, '', location.pathname));
$$('[data-open-game]').forEach((b) => b.addEventListener('click', () => openGame(b.dataset.openGame)));

// Переход с главной по ссылке /games#id
if (location.hash) {
  const id = decodeURIComponent(location.hash.slice(1));
  if (data.some((g) => g.id === id)) setTimeout(() => openGame(id), 700);
}
