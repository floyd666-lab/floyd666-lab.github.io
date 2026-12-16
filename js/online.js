// Онлайн-обучение: вход, кабинет с защищённым плеером, колесо баланса, матрица приоритетов.
import { $, $$, reduced, api, toast, escapeHtml } from './core.js';

const { gsap } = window;

// ---------- Вход и выход ----------
const login = $('[data-login]');
if (login) {
  login.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('[data-login-msg]');
    msg.textContent = '';
    const email = login.elements.email.value.trim();
    const password = login.elements.password.value;
    if (!email || !password) { msg.textContent = 'Введите e-mail и пароль.'; return; }
    const btn = login.querySelector('[type="submit"]');
    btn.classList.add('is-loading');
    const r = await api('/api/auth/login', { email, password });
    btn.classList.remove('is-loading');
    if (!r.ok) {
      msg.textContent = r.message || 'Не удалось войти.';
      if (!reduced) gsap.fromTo(login, { x: -8 }, { x: 0, duration: 0.6, ease: 'elastic.out(1, 0.3)' });
      return;
    }
    location.hash = 'cabinet';
    location.reload();
  });
}
$('[data-logout]')?.addEventListener('click', async () => {
  await api('/api/auth/logout', {});
  location.href = '/online';
});

// ---------- Кабинет ----------
const cabinet = $('[data-cabinet]');
if (cabinet) initCabinet();

async function initCabinet() {
  const nav = $('[data-course-nav]');
  const player = $('[data-secure-player]');
  const video = $('video', player);
  const wm = $('[data-watermark]', player);
  const empty = $('[data-empty]', player);
  const titleEl = $('[data-lesson-title]');
  const courseEl = $('[data-lesson-course]');
  const playBtn = $('[data-sp-play] i', player);
  const seek = $('[data-sp-seek]', player);
  const timeEl = $('[data-sp-time]', player);
  let hls = null;
  let wmTimer = null;

  const me = await api('/api/me', null, 'GET');
  if (!me.ok) { location.reload(); return; }
  if (!me.courses.length) {
    nav.innerHTML = '<div style="padding:1.4rem" class="muted">Курсы пока не подключены. Напишите нам, и мы откроем доступ.</div>';
    titleEl.textContent = 'Нет доступных курсов';
    return;
  }

  nav.innerHTML = me.courses.map((c, ci) => `
    <details ${ci === 0 ? 'open' : ''}>
      <summary><strong>${escapeHtml(c.title)}</strong><span>${escapeHtml(c.subtitle)}</span></summary>
      <div>${c.lessons.map((l) => `
        <button class="lesson-btn${l.ready ? '' : ' is-soon'}" type="button" data-lesson="${l.id}" data-course="${escapeHtml(c.title)}" data-title="${escapeHtml(l.title)}" ${l.ready ? '' : 'aria-disabled="true"'}>
          <i class="ph ${l.ready ? 'ph-play-circle' : 'ph-clock'}"></i>${escapeHtml(l.title)}<span class="dur">${l.ready ? escapeHtml(l.duration) : 'скоро'}</span>
        </button>`).join('')}
      </div>
    </details>`).join('');

  // Водяной знак плавает по кадру
  const moveWatermark = () => {
    wm.style.left = `${5 + Math.random() * 55}%`;
    wm.style.top = `${6 + Math.random() * 78}%`;
  };

  function loadScript(src) {
    return new Promise((res, rej) => {
      if (window.Hls) return res();
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }

  async function play(btn) {
    if (btn.getAttribute('aria-disabled') === 'true') { toast('Этот урок скоро появится', 'ph-clock'); return; }
    $$('.lesson-btn', nav).forEach((b) => b.classList.toggle('is-active', b === btn));
    titleEl.textContent = btn.dataset.title;
    courseEl.textContent = btn.dataset.course;
    const r = await api(`/api/lessons/${btn.dataset.lesson}/play`, {});
    if (r.status === 401) { toast('Сессия завершена: вход выполнен на другом устройстве', 'ph-warning-circle'); setTimeout(() => location.reload(), 2000); return; }
    if (!r.ok) { toast(r.message || 'Не удалось загрузить урок', 'ph-warning-circle'); return; }
    empty.hidden = true;
    wm.textContent = r.watermark;
    moveWatermark();
    clearInterval(wmTimer);
    wmTimer = setInterval(moveWatermark, 5000);
    if (hls) { hls.destroy(); hls = null; }
    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = r.src;
    } else {
      await loadScript('/vendor/hls/hls.min.js');
      hls = new window.Hls({ xhrSetup: (xhr) => { xhr.withCredentials = true; } });
      hls.loadSource(r.src);
      hls.attachMedia(video);
      hls.on(window.Hls.Events.ERROR, (_, d) => { if (d.fatal) toast('Ошибка воспроизведения. Обновите страницу.', 'ph-warning-circle'); });
    }
    video.play().catch(() => {});
    if (!reduced) gsap.fromTo(player, { scale: 0.985 }, { scale: 1, duration: 0.8 });
  }

  nav.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lesson]');
    if (b) play(b);
  });

  // Управление плеером
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const toggle = () => { if (!video.src && !hls) return; video.paused ? video.play() : video.pause(); };
  $('[data-sp-play]', player).addEventListener('click', toggle);
  $('[data-shield]', player).addEventListener('click', toggle);
  video.addEventListener('play', () => { player.classList.remove('is-paused'); playBtn.className = 'ph-fill ph-pause'; });
  video.addEventListener('pause', () => { player.classList.add('is-paused'); playBtn.className = 'ph-fill ph-play'; });
  video.addEventListener('timeupdate', () => {
    $('span', seek).style.width = `${(video.currentTime / (video.duration || 1)) * 100}%`;
    timeEl.textContent = `${fmt(video.currentTime)} / ${fmt(video.duration || 0)}`;
  });
  seek.addEventListener('click', (e) => {
    const r = seek.getBoundingClientRect();
    if (video.duration) video.currentTime = ((e.clientX - r.left) / r.width) * video.duration;
  });
  $('[data-sp-mute]', player).addEventListener('click', (e) => {
    video.muted = !video.muted;
    e.currentTarget.querySelector('i').className = video.muted ? 'ph ph-speaker-slash' : 'ph ph-speaker-high';
  });
  // На весь экран разворачиваем контейнер, чтобы водяной знак оставался поверх видео
  $('[data-sp-fs]', player).addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : player.requestFullscreen?.()));
  player.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'k') { e.preventDefault(); toggle(); } });
  // Запрет контекстного меню и перетаскивания видео
  player.addEventListener('contextmenu', (e) => e.preventDefault());
  player.addEventListener('dragstart', (e) => e.preventDefault());
  // Пауза, когда вкладка скрыта
  document.addEventListener('visibilitychange', () => { if (document.hidden) video.pause(); });

  const first = $$('.lesson-btn', nav).find((b) => b.getAttribute('aria-disabled') !== 'true');
  if (first) {
    $$('.lesson-btn', nav).forEach((b) => b.classList.toggle('is-active', b === first));
    titleEl.textContent = first.dataset.title;
    courseEl.textContent = first.dataset.course;
    empty.querySelector('p').textContent = 'Нажмите на урок, чтобы начать просмотр';
  }
}

// ---------- Колесо баланса ----------
const canvas = $('[data-wheel]');
if (canvas) {
  const SPHERES = ['Карьера', 'Финансы', 'Здоровье', 'Отношения', 'Семья', 'Окружение', 'Развитие', 'Отдых'];
  const KEY = 'prioritet-wheel';
  let values = SPHERES.map(() => 6);
  try { const saved = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(saved) && saved.length === 8) values = saved; } catch { /* нет данных */ }
  const shown = [...values];
  const sliders = $('[data-wheel-sliders]');
  sliders.innerHTML = SPHERES.map((s, i) => `<label>${s}<output data-out="${i}">${values[i]}</output><input type="range" min="1" max="10" step="1" value="${values[i]}" data-sphere="${i}" aria-label="${s}"></label>`).join('');
  const ctx = canvas.getContext('2d');
  const hint = $('[data-wheel-hint]');
  const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const font = cssVar('--font-body');

  function draw() {
    const W = canvas.width, C = W / 2, R = W * 0.33;
    const accent = cssVar('--accent-hi'), grid = cssVar('--line-strong'), label = cssVar('--text-2'), dotC = cssVar('--text');
    ctx.clearRect(0, 0, W, W);
    const n = SPHERES.length;
    const ang = (i) => -Math.PI / 2 + (i / n) * Math.PI * 2;
    // Сетка
    for (let ring = 1; ring <= 5; ring++) {
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const a = ang(i % n), r = (R * ring) / 5;
        const x = C + Math.cos(a) * r, y = C + Math.sin(a) * r;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.strokeStyle = grid;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    for (let i = 0; i < n; i++) {
      ctx.beginPath(); ctx.moveTo(C, C); ctx.lineTo(C + Math.cos(ang(i)) * R, C + Math.sin(ang(i)) * R); ctx.stroke();
    }
    // Значения
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const r = (R * shown[i % n]) / 10;
      const x = C + Math.cos(ang(i % n)) * r, y = C + Math.sin(ang(i % n)) * r;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.22;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    for (let i = 0; i < n; i++) {
      const r = (R * shown[i]) / 10;
      ctx.beginPath();
      ctx.arc(C + Math.cos(ang(i)) * r, C + Math.sin(ang(i)) * r, 5, 0, Math.PI * 2);
      ctx.fillStyle = dotC;
      ctx.fill();
    }
    // Подписи
    ctx.font = `700 21px ${font}`;
    ctx.fillStyle = label;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < n; i++) {
      const a = ang(i);
      ctx.fillText(SPHERES[i], C + Math.cos(a) * (R + 42), C + Math.sin(a) * (R + 26));
    }
  }

  function updateHint() {
    const min = Math.min(...values);
    const weak = SPHERES.filter((_, i) => values[i] === min);
    hint.textContent = `Точка роста: ${weak.join(', ').toLowerCase()} (${min} из 10)`;
  }

  let raf = 0;
  function animate() {
    let moving = false;
    for (let i = 0; i < 8; i++) {
      const d = values[i] - shown[i];
      if (Math.abs(d) > 0.01) { shown[i] += d * (reduced ? 1 : 0.18); moving = true; } else shown[i] = values[i];
    }
    draw();
    raf = moving ? requestAnimationFrame(animate) : 0;
  }
  sliders.addEventListener('input', (e) => {
    const i = Number(e.target.dataset.sphere);
    if (Number.isNaN(i)) return;
    values[i] = Number(e.target.value);
    $(`[data-out="${i}"]`, sliders).textContent = values[i];
    localStorage.setItem(KEY, JSON.stringify(values));
    updateHint();
    if (!raf) raf = requestAnimationFrame(animate);
  });
  $('[data-wheel-save]').addEventListener('click', () => {
    const out = document.createElement('canvas');
    out.width = canvas.width; out.height = canvas.height + 60;
    const o = out.getContext('2d');
    o.fillStyle = cssVar('--bg'); o.fillRect(0, 0, out.width, out.height);
    o.drawImage(canvas, 0, 0);
    o.font = `700 18px ${font}`; o.fillStyle = cssVar('--accent-hi'); o.textAlign = 'center';
    o.fillText('Колесо баланса · центр «Приоритет»', out.width / 2, out.height - 28);
    const a = document.createElement('a');
    a.download = 'koleso-balansa.png';
    a.href = out.toDataURL('image/png');
    a.click();
  });
  document.fonts.ready.then(() => { draw(); updateHint(); });
  window.addEventListener('theme:change', () => draw());
}

// ---------- Матрица приоритетов (перетаскивание мышью и пальцем) ----------
const matrix = $('[data-matrix]');
if (matrix) {
  const KEY = 'prioritet-matrix';
  let tasks = [];
  try { tasks = JSON.parse(localStorage.getItem(KEY)) || []; } catch { tasks = []; }
  if (!tasks.length) {
    tasks = [
      { id: 1, text: 'Позвонить ключевому клиенту', q: 'do' },
      { id: 2, text: 'Пройти курс по продажам', q: 'plan' },
      { id: 3, text: 'Ответить на рассылки', q: 'delegate' },
      { id: 4, text: 'Листать ленту', q: 'drop' },
    ];
  }
  const save = () => localStorage.setItem(KEY, JSON.stringify(tasks));
  function render() {
    $$('[data-quad]', matrix).forEach((q) => {
      $('ul', q).innerHTML = tasks.filter((t) => t.q === q.dataset.quad).map((t) => `<li class="task" data-task="${t.id}"><i class="ph ph-dots-six-vertical" aria-hidden="true"></i><span>${escapeHtml(t.text)}</span><button type="button" data-del="${t.id}" aria-label="Удалить задачу"><i class="ph ph-x"></i></button></li>`).join('');
    });
  }
  render();

  $('[data-matrix-form]').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#task-input');
    const text = input.value.trim();
    if (!text) return;
    tasks.push({ id: Date.now(), text, q: 'plan' });
    input.value = '';
    save(); render();
    const li = $(`[data-task="${tasks[tasks.length - 1].id}"]`, matrix);
    if (!reduced) gsap.from(li, { scale: 0.6, opacity: 0, duration: 0.6, ease: 'back.out(2)' });
  });
  matrix.addEventListener('click', (e) => {
    const del = e.target.closest('[data-del]');
    if (!del) return;
    tasks = tasks.filter((t) => String(t.id) !== del.dataset.del);
    save(); render();
  });

  // Перетаскивание через Pointer Events
  let drag = null;
  matrix.addEventListener('pointerdown', (e) => {
    const li = e.target.closest('.task');
    if (!li || e.target.closest('button')) return;
    e.preventDefault();
    const r = li.getBoundingClientRect();
    const ghost = li.cloneNode(true);
    Object.assign(ghost.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, zIndex: 115, pointerEvents: 'none', boxShadow: '0 20px 40px -10px rgba(0,0,0,.6)', transform: 'rotate(-3deg) scale(1.04)' });
    document.body.appendChild(ghost);
    li.classList.add('is-dragging');
    drag = { li, ghost, dx: e.clientX - r.left, dy: e.clientY - r.top, id: li.dataset.task };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    drag.ghost.style.left = `${e.clientX - drag.dx}px`;
    drag.ghost.style.top = `${e.clientY - drag.dy}px`;
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-quad]');
    $$('[data-quad]', matrix).forEach((q) => q.classList.toggle('is-over', q === over));
  });
  window.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-quad]');
    const t = tasks.find((x) => String(x.id) === drag.id);
    if (over && t) { t.q = over.dataset.quad; save(); }
    drag.ghost.remove();
    drag = null;
    $$('[data-quad]', matrix).forEach((q) => q.classList.remove('is-over'));
    render();
  });
}
