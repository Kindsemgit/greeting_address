/* Обратный отсчёт до ближайшего Нового года и год в заголовках */
(() => {
  const root = document.querySelector('[data-countdown]');
  if (!root) return;

  const label = root.querySelector('[data-countdown-label]');
  const list = root.querySelector('[data-countdown-list]');
  const yearNodes = document.querySelectorAll('[data-year]');
  const units = {
    days: root.querySelector('[data-unit="days"]'),
    hours: root.querySelector('[data-unit="hours"]'),
    minutes: root.querySelector('[data-unit="minutes"]'),
    seconds: root.querySelector('[data-unit="seconds"]'),
  };

  if (!label || !list || !units.days || !units.hours || !units.minutes || !units.seconds) {
    console.error('Отсчёт: в разметке не хватает элементов');
    return;
  }

  const pad = (value) => String(value).padStart(2, '0');
  let timerId = 0;
  let arrivalSent = false;

  const setDoneState = () => {
    root.classList.add('countdown--done');
    label.textContent = 'С Новым годом!';
    list.hidden = true;
    window.clearInterval(timerId);
    if (!arrivalSent) {
      arrivalSent = true;
      document.dispatchEvent(new CustomEvent('newyear-arrived'));
    }
  };

  const renderYear = (year) => {
    yearNodes.forEach((node) => {
      node.textContent = String(year);
    });
  };

  const tick = () => {
    const now = new Date();

    // Первые сутки года — праздничное состояние вместо отсчёта
    if (now.getMonth() === 0 && now.getDate() === 1) {
      renderYear(now.getFullYear());
      setDoneState();
      return;
    }

    // Ближайший Новый год — 1 января следующего года
    const target = new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0);
    renderYear(target.getFullYear());

    const totalSeconds = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));

    if (totalSeconds === 0) {
      setDoneState();
      return;
    }

    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    units.days.textContent = pad(days);
    units.hours.textContent = pad(hours);
    units.minutes.textContent = pad(minutes);
    units.seconds.textContent = pad(seconds);
  };

  tick();
  if (!arrivalSent) timerId = window.setInterval(tick, 1000);
})();
