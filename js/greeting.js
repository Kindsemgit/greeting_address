/* Персонализация открытки: имена из адресной строки, форма и копирование ссылки */
(() => {
  const form = document.querySelector('[data-personalize]');
  if (!form) return;

  const salute = document.querySelector('[data-salute]');
  const sign = document.querySelector('[data-sign]');
  const status = document.querySelector('[data-status]');
  const shareButton = document.querySelector('[data-share]');
  const toInput = form.querySelector('[name="to"]');
  const fromInput = form.querySelector('[name="from"]');

  if (!salute || !sign || !toInput || !fromInput) {
    console.error('Поздравление: в разметке не хватает полей открытки');
    return;
  }

  const DEFAULT_SALUTE = salute.textContent;
  const DEFAULT_SIGN = sign.textContent;
  const MAX_LENGTH = 40;

  const clean = (value) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, MAX_LENGTH);

  const setStatus = (message) => {
    if (status) status.textContent = message;
  };

  const applyNames = (names, options = {}) => {
    const to = clean(names.to);
    const from = clean(names.from);

    salute.textContent = to ? `С Новым годом, ${to}!` : DEFAULT_SALUTE;
    sign.textContent = from ? `С теплом, ${from}!` : DEFAULT_SIGN;
    toInput.value = to;
    fromInput.value = from;

    if (options.updateUrl !== false) {
      try {
        const url = new URL(window.location.href);
        if (to) {
          url.searchParams.set('to', to);
        } else {
          url.searchParams.delete('to');
        }
        if (from) {
          url.searchParams.set('from', from);
        } else {
          url.searchParams.delete('from');
        }
        window.history.replaceState(null, '', url.toString());
      } catch (error) {
        console.error('Поздравление: не удалось обновить адрес', error);
      }
    }

    if (options.announce) {
      setStatus(to || from ? 'Готово! Поздравление теперь личное.' : 'Имена очищены — вернулось общее поздравление.');
    }
  };

  const copyText = async (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.left = '0';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand('copy');
    area.remove();
    return copied;
  };

  const params = new URLSearchParams(window.location.search);
  applyNames({ to: params.get('to'), from: params.get('from') }, { updateUrl: false });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    applyNames({ to: toInput.value, from: fromInput.value }, { announce: true });
  });

  if (shareButton) {
    shareButton.addEventListener('click', async () => {
      applyNames({ to: toInput.value, from: fromInput.value });
      try {
        const copied = await copyText(window.location.href);
        setStatus(copied ? 'Ссылка скопирована — отправляйте!' : 'Не удалось скопировать автоматически. Скопируйте адрес из адресной строки браузера.');
      } catch (error) {
        console.error('Поздравление: буфер обмена недоступен', error);
        setStatus('Не удалось скопировать автоматически. Скопируйте адрес из адресной строки браузера.');
      }
    });
  }
})();
