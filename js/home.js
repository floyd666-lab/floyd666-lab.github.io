// Главная страница: 3D-сцена со стеклянной совой, манифест, горизонтальная лента тренингов, веер игр, галерея, отзывы.
import { $, $$, reduced, bindGallery } from './core.js';

const { gsap, ScrollTrigger, SplitText } = window;

// ---------- Главный экран: 3D-сцена со стеклянной совой ----------
const hero = $('[data-hero]');
const title = $('[data-hero-title]');
const heroIn = $$('[data-hero-in]');
const heroLine = $('[data-hero-line]');
const heroCanvas = $('[data-studio]');
let studio = null;

import('./hero-studio.js')
  .then(({ createStudio }) => createStudio({
    section: hero,
    canvas: heroCanvas,
    reduced,
    onReady: () => heroCanvas.classList.add('is-ready'),
  }))
  .then((scene) => {
    if (!scene) throw new Error('WebGL недоступен');
    studio = scene;
  })
  .catch((err) => {
    console.warn('3D-сцена недоступна:', err);
    document.documentElement.classList.add('no-webgl');
  });

if (reduced) {
  gsap.set([title, ...heroIn], { opacity: 1 });
} else {
  // Премиальное появление: строки заголовка выезжают из-под маски, черта прорисовывается, кнопки поднимаются
  document.fonts.ready.then(() => {
    gsap.set(title, { opacity: 1 });
    const split = SplitText.create(title, { type: 'lines', mask: 'lines' });
    gsap.timeline({ delay: 0.6 })
      .from(split.lines, { yPercent: 110, rotate: 2, duration: 1.4, stagger: 0.12, ease: 'expo.out' })
      .from(heroLine, { scaleX: 0, duration: 1.1, ease: 'expo.inOut' }, 0.5)
      .fromTo(heroIn, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out' }, 0.75);
  });
  // При прокрутке камера приближается к сове, текст уходит
  ScrollTrigger.create({ trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.6, onUpdate: (self) => studio?.setScroll(self.progress) });
  gsap.to('[data-hero-copy]', { y: -80, opacity: 0, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: '55% top', scrub: true } });
}

// ---------- Манифест: слова «загораются» при прокрутке ----------
const manifesto = $('[data-manifesto]');
if (manifesto) {
  const wrapWords = (text, cls) => text.split(/(\s+)/).map((w) => (w.trim() ? `<span class="w${cls}">${w}</span>` : w)).join('');
  // значки-пилюли между словами загораются вместе с текстом
  manifesto.innerHTML = [...manifesto.childNodes].map((n) => {
    if (n.nodeType === 3) return wrapWords(n.textContent, '');
    if (n.classList.contains('pill')) { n.classList.add('w'); return n.outerHTML; }
    return wrapWords(n.textContent, ' hl');
  }).join('');
  const words = $$('.w', manifesto);
  if (reduced) words.forEach((w) => w.classList.add('is-lit'));
  else {
    ScrollTrigger.create({
      trigger: manifesto,
      start: 'top 80%',
      end: 'bottom 40%',
      scrub: true,
      onUpdate(self) {
        const n = Math.round(self.progress * words.length);
        words.forEach((w, i) => w.classList.toggle('is-lit', i < n));
      },
    });
  }
}

// ---------- Полоска «практика / теория» в цифрах ----------
$$('.stat-bar i').forEach((el) => {
  if (reduced) return;
  gsap.fromTo(el, { scaleX: 0 }, { scaleX: 1, duration: 2.2, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 92%', once: true } });
});

// ---------- Горизонтальная лента тренингов ----------
const hs = $('[data-hscroll]');
const track = $('[data-hscroll-track]');
const bar = $('[data-hscroll-bar]');
const mm = gsap.matchMedia();
mm.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
  hs.classList.add('is-pinned');
  const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
  const tween = gsap.to(track, {
    x: () => -distance(),
    ease: 'none',
    scrollTrigger: {
      trigger: hs,
      start: 'top top',
      end: () => `+=${distance()}`,
      pin: true,
      scrub: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => { bar.style.transform = `scaleX(${self.progress})`; },
    },
  });
  // Карточки слегка поворачиваются, пока едут. Поворот вокруг левого края и правым краем вглубь:
  // так карточка становится только уже и не наезжает на соседние
  $$('.t-card', track).forEach((card) => {
    gsap.fromTo(card, { rotateY: 12, z: -40, transformOrigin: '0% 50%' }, {
      rotateY: 0, z: 0, ease: 'none',
      scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left 105%', end: 'left 55%', scrub: true },
    });
  });
  return () => hs.classList.remove('is-pinned');
});

// ---------- Веер игровых карт ----------
const deck = $('[data-deck]');
if (deck) {
  const cards = $$('[data-deck-card]', deck);
  const n = cards.length;
  const dots = $('[data-deck-dots]');
  const detail = {
    type: $('[data-deck-type]'), title: $('[data-deck-title]'), text: $('[data-deck-text]'),
    price: $('[data-deck-price]'), link: $('[data-deck-link]'),
  };
  dots.innerHTML = cards.map((c, i) => `<button type="button" role="tab" aria-label="${c.dataset.title}" data-dot="${i}"></button>`).join('');
  let active = 0;
  let shown = false;

  const place = (instant) => {
    const narrow = deck.clientWidth < 520;
    cards.forEach((card, i) => {
      let o = i - active;
      if (o > n / 2) o -= n;
      if (o < -n / 2) o += n;
      const a = Math.abs(o);
      // Видно не больше 7 карт: активная по центру и приподнята, остальные веером по дуге и чуть меньше
      const props = {
        rotate: o * (narrow ? 8 : 9),
        x: o * (narrow ? 22 : 40),
        y: a * a * 4 + (o === 0 ? -26 : 0),
        rotateY: 0,
        scale: o === 0 ? 1.1 : 1 - a * 0.05,
        zIndex: 100 - a,
        opacity: a > 3 ? 0 : 1,
        pointerEvents: a > 3 ? 'none' : 'auto',
        filter: o === 0 ? 'saturate(1) brightness(1)' : `saturate(${1 - a * 0.12}) brightness(${1 - a * 0.05})`,
      };
      if (instant || reduced) gsap.set(card, props);
      else gsap.to(card, { ...props, duration: 0.9, ease: 'expo.out', zIndex: props.zIndex });
      card.setAttribute('aria-pressed', String(o === 0));
    });
    $$('button', dots).forEach((d, i) => d.classList.toggle('is-active', i === active));
    const c = cards[active].dataset;
    const apply = () => {
      detail.type.textContent = c.type;
      detail.title.textContent = c.title;
      detail.text.textContent = c.text;
      detail.price.textContent = c.price;
      detail.link.href = `/games#${c.id}`;
    };
    if (instant || reduced) apply();
    else gsap.to([detail.title, detail.text, detail.type], { opacity: 0, y: -8, duration: 0.2, onComplete: () => { apply(); gsap.to([detail.title, detail.text, detail.type], { opacity: 1, y: 0, duration: 0.5 }); } });
  };

  // Блок описания всегда высотой с самый длинный текст: при переключении карт ничего не прыгает
  const panel = detail.title.closest('.deck-panel');
  const lockPanel = () => {
    panel.style.minHeight = '';
    const saved = [detail.type.textContent, detail.title.textContent, detail.text.textContent, detail.price.textContent];
    let max = 0;
    cards.forEach((card) => {
      const c = card.dataset;
      detail.type.textContent = c.type;
      detail.title.textContent = c.title;
      detail.text.textContent = c.text;
      detail.price.textContent = c.price;
      max = Math.max(max, panel.offsetHeight);
    });
    [detail.type.textContent, detail.title.textContent, detail.text.textContent, detail.price.textContent] = saved;
    panel.style.minHeight = `${Math.ceil(max)}px`;
  };

  const go = (i) => { active = (i + n) % n; place(false); };
  cards.forEach((card, i) => card.addEventListener('click', () => { if (i === active) location.href = `/games#${card.dataset.id}`; else go(i); }));
  $$('button', dots).forEach((d, i) => d.addEventListener('click', () => go(i)));
  deck.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(active + 1); cards[active].focus(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(active - 1); cards[active].focus(); }
  });

  // Появление: карты разлетаются веером из стопки
  place(true);
  lockPanel();
  document.fonts?.ready.then(lockPanel);
  if (!reduced) {
    gsap.set(cards, { rotate: 0, x: 0, y: 80, opacity: 0, scale: 0.9 });
    ScrollTrigger.create({
      trigger: deck, start: 'top 75%', once: true,
      onEnter: () => { shown = true; gsap.delayedCall(0.1, () => place(false)); },
    });
  } else shown = true;

  // Автопрокрутка, пока блок на экране и курсор не над колодой
  let hover = false;
  deck.addEventListener('pointerenter', () => { hover = true; });
  deck.addEventListener('pointerleave', () => { hover = false; });
  let inView = false;
  new IntersectionObserver(([en]) => { inView = en.isIntersecting; }, { threshold: 0.4 }).observe(deck);
  if (!reduced) setInterval(() => { if (shown && inView && !hover && !document.hidden) go(active + 1); }, 3800);
  let resizeTimer;
  window.addEventListener('resize', () => { place(true); clearTimeout(resizeTimer); resizeTimer = setTimeout(lockPanel, 150); });
}

// ---------- Параллакс фото основательницы ----------
$$('[data-parallax]').forEach((el) => {
  if (reduced) return;
  const v = Number(el.dataset.parallax);
  gsap.fromTo(el, { yPercent: v }, { yPercent: -v, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
});

// ---------- Галерея с колонками разной скорости ----------
const pg = $('[data-pgallery]');
if (pg) {
  bindGallery(pg);
  if (!reduced) {
    // Колонки едут навстречу друг другу: крайние вверх, средняя вниз.
    // Сдвиг равен запасу высоты колонки над окном галереи, поэтому края никогда не оголяются.
    const room = (col) => Math.max(0, col.scrollHeight - pg.clientHeight);
    $$('.pcol', pg).forEach((col, i) => {
      const up = i % 2 === 0;
      gsap.fromTo(col, { y: () => (up ? 0 : -room(col)) }, {
        y: () => (up ? -room(col) : 0),
        ease: 'none',
        scrollTrigger: { trigger: pg, start: 'top bottom', end: 'bottom top', scrub: 0.6, invalidateOnRefresh: true },
      });
    });
  }
}

// ---------- Отзывы ----------
const rv = $('[data-reviews]');
if (rv) {
  const items = $$('[data-review]', rv);
  const rbar = $('[data-review-bar]', rv);
  let i = 0;
  let timer;
  const DURATION = 7;
  const show = (next) => {
    const prev = items[i];
    i = (next + items.length) % items.length;
    const cur = items[i];
    if (prev !== cur) {
      if (reduced) { prev.classList.remove('is-active'); cur.classList.add('is-active'); }
      else {
        gsap.to(prev, { opacity: 0, y: -24, duration: 0.5, ease: 'power2.in', onComplete: () => prev.classList.remove('is-active') });
        cur.classList.add('is-active');
        gsap.fromTo(cur, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.9, delay: 0.35 });
      }
    }
    timer?.kill();
    if (!reduced) timer = gsap.fromTo(rbar, { width: '0%' }, { width: '100%', duration: DURATION, ease: 'none', onComplete: () => show(i + 1) });
  };
  $('[data-review-next]', rv).addEventListener('click', () => show(i + 1));
  $('[data-review-prev]', rv).addEventListener('click', () => show(i - 1));
  ScrollTrigger.create({ trigger: rv, start: 'top 80%', once: true, onEnter: () => show(0) });
}
