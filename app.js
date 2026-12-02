'use strict';

const rooms = [
  { id: 'looking-glass', name: 'Зазеркалье', capacity: 12, first: 2000, next: 2000, description: 'За дверцей шкафа прячется комната для чаепитий. На зелёном полу хватит места и для танцев под Just Dance.' },
  { id: 'matrix', name: 'Матрица', capacity: 10, first: 2000, next: 1000, description: 'Широкий стол для большой настолки: разложите карту, планшеты игроков и все колоды сразу. Вокруг стола стоят мягкие пуфы.' },
  { id: 'soviet', name: 'Советская', capacity: 8, first: 2000, next: 1000, description: 'Круглый стол, знакомая мебель и детали советской квартиры. Здесь можно устроить чаепитие или разложить настольную ролевую игру.' },
  { id: 'friends', name: 'Джо и Чендлер', capacity: 6, first: 2000, next: 1000, description: 'Для тех, кто хочет занять кресло-качалку и включить PlayStation 4. Вместо игры можно устроить небольшой киновечер.' },
  { id: 'central', name: 'Зал Друзей', capacity: 10, first: 2000, next: 2000, description: 'Кофейня с диваном в духе сериала «Друзья». Для отдельной встречи этот зал сдают вместе с комнатой «Джо и Чендлер».' },
  { id: 'lounge', name: 'Гостиная', capacity: 30, first: 3000, next: 3000, minimum: 2, description: 'Большая комната для квартирника или праздника. Здесь есть проектор, караоке, кикер и места для настолок. Аренда от двух часов.' },
];
const tariffs = { minute: 3.5, weekday: 700, weekend: 900, hostHour: 1000 };
const byId = (id) => document.getElementById(id);
const form = byId('settings');
const guestCount = byId('guests');
const duration = byId('hours');
const roomSelect = byId('room-choice');
const dialog = byId('booking');
const dateField = byId('date');
const timeField = byId('arrival');
const book = byId('book');
const copy = byId('copy');
const moneyFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const rub = (value) => moneyFormat.format(value) + ' ₽';
const write = (id, value) => { byId(id).textContent = value; };
const checked = (name) => form.elements.namedItem(name).value;
let galleryIndex = 0;
let roomPreference = 'auto';
let estimate;

function plural(n, forms) {
  const mod10 = n % 10, mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
}
const guestsText = (n) => n + ' ' + plural(n, ['гость', 'гостя', 'гостей']);
const hoursText = (n) => n + ' ' + plural(n, ['час', 'часа', 'часов']);

function fittingRooms(guests) {
  return rooms.filter(room => room.capacity >= guests).sort((a, b) => a.capacity - b.capacity || a.next - b.next);
}

function updateRoomOptions(options) {
  if (!options.some(room => room.id === roomPreference)) roomPreference = 'auto';
  const key = options.map(room => room.id).join(' ');
  if (roomSelect.dataset.options !== key) {
    roomSelect.replaceChildren(new Option('Подобрать по числу гостей', 'auto'),
      ...options.map(room => new Option(room.name + ' · до ' + room.capacity, room.id)));
    roomSelect.dataset.options = key;
  }
  roomSelect.value = roomPreference;
}

function calculate(guests, hours, room) {
  const day = checked('day');
  const isRoom = checked('format') === 'room';
  const host = byId('host').checked ? tariffs.hostHour * hours : 0;
  const minutesCost = tariffs.minute * hours * 60;
  const capped = minutesCost >= tariffs[day];
  const paidHours = Math.max(hours, room.minimum || 1);
  const roomBase = room.first + (paidHours - 1) * room.next;
  const discounted = paidHours >= 5;
  const base = isRoom ? Math.round(roomBase * (discounted ? 0.9 : 1)) : guests * Math.min(minutesCost, tariffs[day]);
  return { guests, hours, room, day, isRoom, base, host, total: base + host, capped, paidHours, discounted };
}

function refresh() {
  for (const button of form.querySelectorAll('[data-step]')) {
    const field = byId(button.dataset.step);
    const limit = Number(button.dataset.by) > 0 ? field.max : field.min;
    button.disabled = field.valueAsNumber === Number(limit);
  }
  const valid = guestCount.validity.valid && duration.validity.valid;
  book.disabled = !valid;
  if (!valid) {
    write('total', '…');
    write('receipt-title', 'Проверьте параметры');
    for (const id of ['receipt-meta','share','base','host-price','calc-note']) write(id, '');
    write('calc-note', 'Укажите от 1 до 30 гостей и от 1 до 11 полных часов.');
    estimate = null;
    return;
  }
  const guests = guestCount.valueAsNumber, hours = duration.valueAsNumber;
  const options = fittingRooms(guests);
  updateRoomOptions(options);
  const room = options.find(item => item.id === roomPreference) || options[0];
  estimate = calculate(guests, hours, room);
  const { isRoom, day, host, base, total, capped, paidHours, discounted } = estimate;
  byId('room-field').hidden = !isRoom;
  write('room-hint', 'Подходит «' + room.name + '», до ' + room.capacity + ' гостей.' +
    (room.id === 'central' ? ' В аренду входят две комнаты.' : ''));
  write('receipt-title', isRoom ? 'Зал «' + room.name + '»' : 'Общий стол');
  write('receipt-meta', [guestsText(guests), hoursText(hours), day === 'weekday' ? 'в будни' : 'в выходной'].join(' · '));
  write('base-label', isRoom ? 'Аренда по тарифу зала' : 'Время в антикафе');
  write('base', rub(base));
  write('host-price', host ? rub(host) : 'Без ведущего');
  write('total-label', isRoom ? 'Ориентир за компанию' : 'За всю компанию');
  write('total', rub(total));
  write('share', (total % guests ? '≈ ' : '') + rub(Math.round(total / guests * 100) / 100) + ' с человека');
  const notes = [];
  if (isRoom) {
    if (paidHours > hours) notes.push('Минимум аренды 2 часа, он включён в расчёт.');
    if (discounted) notes.push('Скидка 10% на аренду от 5 часов учтена.');
    notes.push('В правилах закрепления комнаты указан минимум в 5 стоп-чеков. Итог по вашей дате подтвердит администратор.');
  } else if (capped) {
    notes.push('Учтён дневной максимум ' + rub(tariffs[day]) + ' с гостя.');
  }
  write('calc-note', notes.join(' '));
  updateGalleryAction();
  if (dialog.open) updateMessage();
}

form.addEventListener('click', event => {
  const button = event.target.closest('[data-step]');
  if (!button) return;
  const field = byId(button.dataset.step);
  const current = Number.isFinite(field.valueAsNumber) ? field.valueAsNumber : Number(field.min);
  field.value = Math.min(Number(field.max), Math.max(Number(field.min), Math.trunc(current) + Number(button.dataset.by)));
  refresh();
});
form.addEventListener('input', event => {
  if (event.target === roomSelect) roomPreference = roomSelect.value;
  if (event.target.name === 'day' && dateField.value) dateField.value = '';
  refresh();
});

function showRoom(index) {
  galleryIndex = (index + rooms.length) % rooms.length;
  const room = rooms[galleryIndex];
  const photo = byId('room-photo');
  photo.src = 'assets/img/' + room.id + '.webp';
  photo.alt = 'Интерьер зала «' + room.name + '»';
  write('room-name', room.name);
  write('room-description', room.description);
  write('capacity', 'До ' + room.capacity + ' гостей');
  write('photo-count', String(galleryIndex + 1).padStart(2, '0') + ' / 06');
  updateGalleryAction();
}
function updateGalleryAction() {
  const room = rooms[galleryIndex];
  const currentGuests = guestCount.valueAsNumber || 1;
  write('try-room', currentGuests > room.capacity ? 'Посчитать для ' + room.capacity + ' гостей' : 'Посчитать этот зал');
}
byId('prev').addEventListener('click', () => showRoom(galleryIndex - 1));
byId('next').addEventListener('click', () => showRoom(galleryIndex + 1));
byId('try-room').addEventListener('click', () => {
  const room = rooms[galleryIndex];
  if (!guestCount.validity.valid || guestCount.valueAsNumber > room.capacity) guestCount.value = room.capacity;
  if (!duration.validity.valid) duration.value = 2;
  form.elements.format.value = 'room';
  roomPreference = room.id;
  refresh();
  byId('plan').scrollIntoView();
  roomSelect.focus({ preventScroll: true });
});

function localToday() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
function parsedDate(value) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12));
}
function lateVisit(hours) {
  if (!timeField.value) return false;
  const [h, m] = timeField.value.split(':').map(Number);
  return h < 12 || h + m / 60 + hours > 23;
}
function updateMessage() {
  if (!estimate) return;
  const { guests, hours, isRoom, room, day, total, host } = estimate;
  const date = dateField.value;
  const formatted = date ? new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone:'UTC' }).format(parsedDate(date)) : '';
  const invalidDate = !dateField.validity.valid;
  const invalidTime = !timeField.validity.valid;
  const late = lateVisit(hours);
  const dayWords = day === 'weekday' ? 'в будни' : 'в выходной';
  const when = [formatted || dayWords, timeField.value ? 'в ' + timeField.value : ''].filter(Boolean).join(' ');
  const durationText = 'на ' + hoursText(hours);
  const format = isRoom ? 'зал "' + room.name + '"' : 'общий стол';
  const question = date ? 'Свободен ли ' + format + ' на это время?' : 'Подскажите, в какие дни свободен ' + format + '?';
  const who = guests === 1 ? 'Хочу прийти ' : 'Нас ' + guests + '. Хотим прийти ';
  const parts = ['Добрый день! ' + who + when + ' ' + durationText + '.',
    host ? 'Нужен ведущий игр на весь вечер.' : 'Ведущий не нужен.',
    question];
  if (late) parts.push('Подскажите, можно ли прийти в эти часы и сколько это будет стоить?');
  else if (isRoom) parts.push('По тарифу получилось ' + rub(total) + '. Подскажите итог с учетом условий брони?');
  else parts.push('По расчету вышло ' + rub(total) + ' на всех. Верно?');
  byId('message').value = invalidDate || invalidTime ? '' : parts.join(' ');
  copy.disabled = invalidDate || invalidTime;
  write('dialog-hint', invalidDate ? 'Укажите сегодняшнюю или будущую дату.' : invalidTime ? 'Проверьте время начала.' : late ? 'Для этого времени действует отдельный порядок. В сообщении спросим цену у администратора.' : date ? 'Для расчёта выбран тариф ' + (day === 'weekday' ? 'буднего' : 'выходного') + ' дня.' : '');
  write('copy-status', '');
}
book.addEventListener('click', () => {
  dateField.min = localToday();
  dialog.showModal();
  updateMessage();
});
dateField.addEventListener('input', () => {
  if (dateField.value && dateField.validity.valid) {
    const weekday = parsedDate(dateField.value).getUTCDay();
    form.elements.day.value = weekday === 0 || weekday === 6 ? 'weekend' : 'weekday';
    refresh();
  } else updateMessage();
});
timeField.addEventListener('input', updateMessage);
byId('close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
});
copy.addEventListener('click', async () => {
  const message = byId('message');
  try {
    await navigator.clipboard.writeText(message.value);
    write('copy-status', 'Скопировано. Откройте ВК и вставьте сообщение в чат.');
  } catch {
    message.focus();
    message.select();
    write('copy-status', 'Текст выделен. Выберите «Скопировать» в меню устройства.');
  }
});
refresh();
showRoom(0);
