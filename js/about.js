// «О центре»: история с меняющейся картинкой, галерея.
import { $, $$, reduced, bindGallery } from './core.js';

const { ScrollTrigger } = window;

const imgs = $$('[data-story-img]');
const year = $('[data-story-year]');
const labels = ['2018', '80%', 'Игры', 'IIMD', 'Nest One', '100+'];
let current = 0;
const setChapter = (i) => {
  if (i === current) return;
  current = i;
  imgs.forEach((im, k) => im.classList.toggle('is-active', k === i));
  $$('[data-chapter]').forEach((c, k) => c.classList.toggle('is-active', k === i));
  if (year) {
    year.textContent = labels[i] || '';
    if (!reduced) window.gsap.fromTo(year, { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.8 });
  }
};
$$('[data-chapter]').forEach((ch, i) => {
  ScrollTrigger.create({ trigger: ch, start: 'top 55%', end: 'bottom 55%', onToggle: (self) => { if (self.isActive) setChapter(i); } });
});

$$('[data-gallery]').forEach(bindGallery);
