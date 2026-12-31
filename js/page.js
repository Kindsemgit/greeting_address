/* Звёздное небо: детерминированный «разброс», чтобы картинка не менялась при каждом заходе */
(() => {
  const container = document.querySelector('[data-stars]');
  if (!container) return;

  const COUNT = 44;
  let seed = 2027;
  const nextRandom = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const fragment = document.createDocumentFragment();
  for (let i = 0; i < COUNT; i += 1) {
    const star = document.createElement('span');
    star.className = 'star';
    const size = 1 + nextRandom() * 2.2;
    star.style.left = `${(nextRandom() * 100).toFixed(2)}%`;
    star.style.top = `${(nextRandom() * 74).toFixed(2)}%`;
    star.style.width = `${size.toFixed(1)}px`;
    star.style.height = `${size.toFixed(1)}px`;
    star.style.animationDelay = `${(-nextRandom() * 4).toFixed(2)}s`;
    star.style.animationDuration = `${(2.4 + nextRandom() * 3).toFixed(2)}s`;
    fragment.appendChild(star);
  }
  container.appendChild(fragment);
})();
