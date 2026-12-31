/* Музыка: воспроизведение аудиозаписи из папки docs по кнопке */
(() => {
  const button = document.querySelector('[data-music]');
  if (!button) return;

  const audio = document.querySelector('[data-music-audio]');
  if (!audio) {
    console.error('Музыка: в разметке нет аудиоэлемента');
    button.disabled = true;
    button.textContent = 'Звук недоступен';
    return;
  }

  const LABEL_PLAY = 'Включить музыку';
  const LABEL_PAUSE = 'Выключить музыку';
  const LABEL_ERROR = 'Звук не запустился — попробуйте ещё раз';

  const setButtonState = (playing) => {
    button.setAttribute('aria-pressed', String(playing));
    button.textContent = playing ? LABEL_PAUSE : LABEL_PLAY;
  };

  audio.addEventListener('play', () => setButtonState(true));
  audio.addEventListener('pause', () => setButtonState(false));

  button.addEventListener('click', async () => {
    if (!audio.paused) {
      audio.pause();
      setButtonState(false);
      return;
    }

    // Состояние кнопки переключаем сразу, чтобы отклик был мгновенным
    setButtonState(true);
    try {
      await audio.play();
    } catch (error) {
      console.error('Музыка: не удалось воспроизвести запись', error);
      setButtonState(false);
      button.textContent = LABEL_ERROR;
    }
  });
})();
