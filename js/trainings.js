// Список тренингов: фильтр по направлению. У каждой строки своё фото.
import { $, $$, reduced } from './core.js';

const { gsap, ScrollTrigger } = window;
const items = $$('.tlist-item');
const label = $('[data-count-label]');
const plural = (n) => { const a = n % 100, b = n % 10; return a > 10 && a < 20 ? 'программ' : b === 1 ? 'программа' : b > 1 && b < 5 ? 'программы' : 'программ'; };

$$('[data-filter] .chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    $$('[data-filter] .chip').forEach((c) => { c.classList.toggle('is-active', c === chip); c.setAttribute('aria-pressed', String(c === chip)); });
    const cat = chip.dataset.cat;
    let n = 0;
    items.forEach((it) => {
      const show = cat === 'Все' || it.dataset.cat === cat;
      it.classList.toggle('is-hidden', !show);
      if (show) n++;
    });
    label.textContent = `${n} ${plural(n)}`;
    if (!reduced) gsap.fromTo(items.filter((i) => !i.classList.contains('is-hidden')), { opacity: 0, y: 24 }, { opacity: 1, y: 0, stagger: 0.05, duration: 0.7 });
    ScrollTrigger.refresh();
  });
});

if (!reduced) {
  gsap.from(items, { opacity: 0, y: 40, stagger: 0.06, duration: 1, delay: 0.3 });
}
