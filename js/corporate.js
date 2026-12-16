// Корпоративное обучение: вкладки задач, «стопка» этапов, видеоплееры отчётов, галереи.
import { $, $$, reduced, bindGallery } from './core.js';

const { gsap, ScrollTrigger } = window;

// ---------- Вкладки «задачи» ----------
const tabs = $$('[data-tab]');
const panels = $$('[data-panel]');
function selectTab(i, focus) {
  tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
  panels.forEach((p, k) => {
    const show = k === i;
    if (show && p.hidden) {
      p.hidden = false;
      if (!reduced) {
        gsap.fromTo(p, { clipPath: 'inset(0 0 100% 0 round 28px)' }, { clipPath: 'inset(0 0 0% 0 round 28px)', duration: 0.9, ease: 'expo.out' });
        gsap.fromTo($('img', p), { scale: 1.15 }, { scale: 1, duration: 1.4, ease: 'expo.out' });
      }
    } else if (!show) p.hidden = true;
  });
  if (focus) tabs[i].focus();
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => selectTab(i));
  t.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); selectTab((i + 1) % tabs.length, true); }
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); selectTab((i - 1 + tabs.length) % tabs.length, true); }
  });
});
selectTab(0);

// ---------- Этапы: карточки складываются в стопку ----------
const steps = $$('[data-step]');
if (!reduced && window.matchMedia('(min-width: 769px)').matches) {
  steps.forEach((step, i) => {
    if (i === steps.length - 1) return;
    gsap.to(step, {
      scale: 0.93 + i * 0.015,
      filter: 'brightness(0.55)',
      ease: 'none',
      scrollTrigger: { trigger: steps[i + 1], start: 'top 85%', end: 'top 20%', scrub: true },
    });
  });
}

// ---------- Видеоплееры ----------
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
$$('[data-player]').forEach((pl) => {
  const v = $('video', pl);
  const bar = $('[data-seek] span', pl);
  const time = $('[data-time]', pl);
  const pp = $('[data-pp] i', pl);
  pl.addEventListener('contextmenu', (e) => e.preventDefault());
  $('.player-play', pl).addEventListener('click', () => {
    // Останавливаем остальные плееры
    $$('[data-player] video').forEach((o) => { if (o !== v) o.pause(); });
    v.play();
  });
  v.addEventListener('play', () => { pl.classList.add('is-playing'); pl.classList.remove('is-paused'); pp.className = 'ph-fill ph-pause'; });
  v.addEventListener('pause', () => { pl.classList.add('is-paused'); pp.className = 'ph-fill ph-play'; });
  v.addEventListener('ended', () => { pl.classList.remove('is-playing', 'is-paused'); v.currentTime = 0; });
  v.addEventListener('timeupdate', () => {
    bar.style.width = `${(v.currentTime / (v.duration || 1)) * 100}%`;
    time.textContent = `${fmt(v.currentTime)} / ${fmt(v.duration || 0)}`;
  });
  v.addEventListener('click', () => (v.paused ? v.play() : v.pause()));
  $('[data-pp]', pl).addEventListener('click', () => (v.paused ? v.play() : v.pause()));
  $('[data-mute]', pl).addEventListener('click', (e) => {
    v.muted = !v.muted;
    e.currentTarget.querySelector('i').className = v.muted ? 'ph ph-speaker-slash' : 'ph ph-speaker-high';
  });
  $('[data-fs]', pl).addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : pl.requestFullscreen?.()));
  $('[data-seek]', pl).addEventListener('click', (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (v.duration) v.currentTime = ((e.clientX - r.left) / r.width) * v.duration;
  });
});

// ---------- Галереи кейсов ----------
$$('[data-gallery]').forEach(bindGallery);

// ---------- Размер команды в форме КП ----------
const sizeChips = $$('[data-size-chips] .chip');
const kpForm = sizeChips[0]?.closest('form');
const setSize = (chip) => {
  sizeChips.forEach((c) => { c.classList.toggle('is-active', c === chip); c.setAttribute('aria-checked', String(c === chip)); });
  if (kpForm) kpForm.dataset.details = JSON.stringify({ 'Сотрудников': chip.dataset.size });
};
sizeChips.forEach((c) => c.addEventListener('click', () => setSize(c)));
if (sizeChips.length) setSize(sizeChips.find((c) => c.classList.contains('is-active')) || sizeChips[0]);

ScrollTrigger.refresh();
