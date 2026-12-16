// Онлайн-запись на консультацию: вид, формат, дата, время, контакты.
import { $, $$, reduced, bindPhoneMask, submitLead, successMarkup, toast } from './core.js';

const { gsap } = window;
const state = { type: null, format: null, date: null, slot: null };
const sum = { type: $('[data-sum-type]'), format: $('[data-sum-format]'), date: $('[data-sum-date]') };
const DAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

function radio(list, el, attr = 'aria-checked') {
  list.forEach((x) => {
    const on = x === el;
    x.setAttribute(attr, String(on));
    if (x.hasAttribute('aria-pressed')) x.setAttribute('aria-pressed', String(on));
    x.classList.toggle('is-active', on);
  });
}
function render() {
  sum.type.textContent = state.type || '';
  sum.format.textContent = state.format || '';
  if (state.date) {
    const d = state.date;
    sum.date.textContent = `${d.getDate()} ${MONTHS[d.getMonth()]}${state.slot ? `, ${state.slot}` : ''}`;
  } else sum.date.textContent = 'Выберите дату';
  if (!reduced) gsap.fromTo('.booking-summary strong', { opacity: 0.4 }, { opacity: 1, duration: 0.4 });
}

// Вид консультации
const types = $$('[data-type]');
types.forEach((t) => t.addEventListener('click', () => {
  radio(types, t);
  state.type = t.dataset.title;
  render();
}));
state.type = types[0]?.dataset.title;

// Формат
const formats = $$('[data-format]');
formats.forEach((f) => f.addEventListener('click', () => { radio(formats, f); state.format = f.dataset.format; render(); }));
state.format = formats[0]?.dataset.format;

// Даты на 2 недели вперёд (воскресенье выходной)
const daysEl = $('[data-days]');
const today = new Date();
for (let i = 1; i <= 14; i++) {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
  const off = d.getDay() === 0;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'day';
  b.disabled = off;
  b.setAttribute('role', 'radio');
  b.setAttribute('aria-checked', 'false');
  b.setAttribute('aria-pressed', 'false');
  b.setAttribute('aria-label', `${d.getDate()} ${MONTHS[d.getMonth()]}${off ? ', выходной' : ''}`);
  b.innerHTML = `<small>${DAYS[d.getDay()]}</small><strong>${d.getDate()}</strong>`;
  b.addEventListener('click', () => { radio($$('.day', daysEl), b); state.date = d; render(); });
  daysEl.appendChild(b);
}

// Время
const slots = $$('[data-slot]');
slots.forEach((s) => s.addEventListener('click', () => { radio(slots, s); state.slot = s.dataset.slot; render(); }));
render();

// Отправка
const form = $('[data-booking-form]');
$$('[data-phone]', form).forEach(bindPhoneMask);
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!state.date || !state.slot) {
    toast('Выберите дату и время встречи', 'ph-calendar-x');
    $('[data-days]').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    return;
  }
  const details = {
    'Консультация': state.type,
    'Формат': state.format,
    'Дата': `${state.date.getDate()} ${MONTHS[state.date.getMonth()]} ${state.date.getFullYear()}`,
    'Время': state.slot,
  };
  if (await submitLead(form, { details, topic: `Запись на консультацию: ${state.type}` })) {
    const host = form.closest('[data-form-host]');
    host.innerHTML = successMarkup('Вы записаны!', `${details['Консультация']}, ${details['Дата']} в ${details['Время']}. Мы подтвердим встречу по телефону.`);
    if (!reduced) gsap.from(host.firstElementChild, { opacity: 0, scale: 0.95, duration: 0.8 });
  }
});
