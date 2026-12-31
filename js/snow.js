/* Падающий снег: три пласта с разной глубиной, размером и ветром */
(() => {
  const canvas = document.querySelector('[data-snow]');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    console.error('Снег: браузер не дал 2D-контекст холста');
    return;
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LAYERS = [
    { area: 15000, sizeMin: 1, sizeMax: 2.2, speedMin: 12, speedMax: 24, drift: 10, swayMin: 8, swayMax: 18, alphaMin: 0.35, alphaMax: 0.6 },
    { area: 24000, sizeMin: 2.2, sizeMax: 4, speedMin: 26, speedMax: 46, drift: 18, swayMin: 14, swayMax: 30, alphaMin: 0.5, alphaMax: 0.78 },
    { area: 48000, sizeMin: 4, sizeMax: 6.6, speedMin: 50, speedMax: 82, drift: 28, swayMin: 22, swayMax: 46, alphaMin: 0.55, alphaMax: 0.85 },
  ];

  let width = 0;
  let height = 0;
  let flakes = [];
  let frameId = 0;
  let lastTime = 0;

  const random = (min, max) => min + Math.random() * (max - min);

  const createFlakes = () => {
    flakes = [];
    const area = width * height;
    LAYERS.forEach((layer, layerIndex) => {
      const count = Math.max(6, Math.round(area / layer.area));
      for (let i = 0; i < count; i += 1) {
        flakes.push({
          layer: layerIndex,
          x: Math.random() * width,
          y: Math.random() * height,
          radius: random(layer.sizeMin, layer.sizeMax),
          speed: random(layer.speedMin, layer.speedMax),
          drift: random(layer.drift * 0.4, layer.drift),
          sway: random(layer.swayMin, layer.swayMax),
          phase: Math.random() * Math.PI * 2,
          phaseSpeed: random(0.6, 1.6),
          alpha: random(layer.alphaMin, layer.alphaMax),
        });
      }
    });
    // Крупные хлопья рисуем последними, чтобы они были поверх мелких
    flakes.sort((a, b) => a.layer - b.layer);
  };

  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    createFlakes();
  };

  const draw = () => {
    ctx.clearRect(0, 0, width, height);
    for (const flake of flakes) {
      ctx.beginPath();
      ctx.fillStyle = `rgba(245, 249, 255, ${flake.alpha.toFixed(2)})`;
      ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const step = (time) => {
    if (!lastTime) lastTime = time;
    const delta = Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;

    for (const flake of flakes) {
      flake.phase += flake.phaseSpeed * delta;
      flake.y += flake.speed * delta;
      flake.x += (flake.drift + Math.sin(flake.phase) * flake.sway) * delta;

      if (flake.y - flake.radius > height) {
        flake.y = -flake.radius;
        flake.x = Math.random() * width;
      }
      if (flake.x > width + flake.radius) flake.x = -flake.radius;
      if (flake.x < -flake.radius) flake.x = width + flake.radius;
    }

    draw();
    frameId = window.requestAnimationFrame(step);
  };

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      resize();
      if (reduceMotion) draw();
    }, 150);
  });

  resize();
  if (reduceMotion) {
    draw();
  } else {
    frameId = window.requestAnimationFrame(step);
  }

  document.addEventListener('visibilitychange', () => {
    if (reduceMotion) return;
    if (document.hidden) {
      window.cancelAnimationFrame(frameId);
      lastTime = 0;
    } else if (!frameId) {
      frameId = window.requestAnimationFrame(step);
    }
  });
})();
