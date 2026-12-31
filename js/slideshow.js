/* Слайд-шоу: полноэкранный показ фотографий, показ идёт по кругу до закрытия */
(() => {
  const overlay = document.querySelector('[data-slideshow]');
  if (!overlay) return;

  const slides = Array.from(overlay.querySelectorAll('[data-slideshow-slide]'));
  const closeButton = overlay.querySelector('[data-slideshow-close]');
  const triggers = document.querySelectorAll('[data-slideshow-start]');

  if (!slides.length) {
    console.error('Слайд-шоу: в разметке нет слайдов');
    return;
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ENTER_MS = reduceMotion ? 100 : 900;
  const HOLD_MS = reduceMotion ? 3000 : 2300;
  const EXIT_MS = reduceMotion ? 100 : 700;
  const GAP_MS = reduceMotion ? 120 : 280;
  const OPEN_DELAY_MS = reduceMotion ? 150 : 500;

  let isOpen = false;
  let currentIndex = -1;
  let timerId = 0;
  let lastFocused = null;

  const clearTimer = () => {
    window.clearTimeout(timerId);
    timerId = 0;
  };

  const showNextSlide = () => {
    clearTimer();
    currentIndex = (currentIndex + 1) % slides.length;
    const slide = slides[currentIndex];
    slide.classList.add('is-active');

    timerId = window.setTimeout(() => {
      slide.classList.remove('is-active');
      timerId = window.setTimeout(showNextSlide, EXIT_MS + GAP_MS);
    }, ENTER_MS + HOLD_MS);
  };

  const openSlideshow = (trigger) => {
    if (isOpen) return;
    isOpen = true;
    lastFocused = trigger || document.activeElement;
    currentIndex = -1;
    overlay.classList.add('is-open');
    overlay.removeAttribute('aria-hidden');
    clearTimer();
    timerId = window.setTimeout(showNextSlide, OPEN_DELAY_MS);
    if (closeButton) closeButton.focus();
  };

  const closeSlideshow = () => {
    if (!isOpen) return;
    isOpen = false;
    clearTimer();
    slides.forEach((slide) => slide.classList.remove('is-active'));
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
    if (lastFocused instanceof HTMLElement) lastFocused.focus();
    lastFocused = null;
  };

  triggers.forEach((trigger) => {
    trigger.addEventListener('click', () => openSlideshow(trigger));
  });

  if (closeButton) {
    closeButton.addEventListener('click', (event) => {
      event.stopPropagation();
      closeSlideshow();
    });
  }

  overlay.addEventListener('click', (event) => {
    const target = event.target;
    // Клик по самой фотографии не закрывает показ, по фону и туману — закрывает
    if (target instanceof Element && target.closest('.slideshow__slide.is-active .slideshow__photo')) return;
    closeSlideshow();
  });

  document.addEventListener('keydown', (event) => {
    if (!isOpen) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeSlideshow();
      return;
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      if (closeButton) closeButton.focus();
    }
  });
})();
