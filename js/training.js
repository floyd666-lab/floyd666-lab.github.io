// Страница тренинга: параллакс обложки, фотогалерея с лайтбоксом.
import { $$, reduced, bindGallery } from './core.js';

const { gsap } = window;
$$('[data-gallery]').forEach(bindGallery);
$$('[data-parallax]').forEach((el) => {
  if (reduced) return;
  const v = Number(el.dataset.parallax);
  gsap.fromTo(el, { yPercent: 0 }, { yPercent: v * 2, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top top', end: 'bottom top', scrub: true } });
});
