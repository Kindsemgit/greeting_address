/* Салют: автоматические залпы, клик по небу и кнопка запуска */
(() => {
  const canvas = document.querySelector('[data-fireworks]');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    console.error('Салют: браузер не дал 2D-контекст холста');
    return;
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PALETTE = ['#ffd166', '#ff6b7a', '#4fe3c1', '#6fd0ff', '#a78bfa', '#f5f9ff'];
  const GRAVITY = 56;
  const MAX_PARTICLES = 1500;

  let width = 0;
  let height = 0;
  let particles = [];
  let frameId = 0;
  let lastTime = 0;
  let autoTimer = 0;
  let isLooping = false;

  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  };

  const paint = () => {
    ctx.clearRect(0, 0, width, height);
    for (const particle of particles) {
      const progress = particle.life / particle.maxLife;
      const alpha = Math.max(0, 1 - progress);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = particle.color;
      ctx.lineWidth = particle.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(particle.px, particle.py);
      ctx.lineTo(particle.x, particle.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };

  const step = (time) => {
    if (!lastTime) lastTime = time;
    const delta = Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;

    for (const particle of particles) {
      particle.px = particle.x;
      particle.py = particle.y;
      particle.vy += GRAVITY * particle.gravityScale * delta;
      particle.vx *= 0.985;
      particle.vy *= 0.985;
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      particle.life -= delta;
    }
    particles = particles.filter((particle) => particle.life > 0);

    paint();

    if (particles.length > 0) {
      frameId = window.requestAnimationFrame(step);
    } else {
      isLooping = false;
      frameId = 0;
      lastTime = 0;
      ctx.clearRect(0, 0, width, height);
    }
  };

  const ensureLoop = () => {
    if (isLooping) return;
    isLooping = true;
    lastTime = 0;
    frameId = window.requestAnimationFrame(step);
  };

  const burst = (x, y, options = {}) => {
    const scale = Math.min(Math.max(Math.min(width, height) / 760, 0.65), 1.35);
    const count = options.count || Math.round(64 + Math.random() * 26);
    const speed = (options.power || 1) * 240 * scale;
    const primary = options.color || PALETTE[Math.floor(Math.random() * PALETTE.length)];
    const secondary = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    const room = MAX_PARTICLES - particles.length;
    const total = Math.min(count, Math.max(0, room));

    for (let i = 0; i < total; i += 1) {
      const angle = (Math.PI * 2 * i) / total + Math.random() * 0.12;
      const velocity = speed * (0.25 + Math.random() * 0.75);
      const maxLife = 0.85 + Math.random() * 0.85;
      particles.push({
        x,
        y,
        px: x,
        py: y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life: maxLife,
        maxLife,
        color: Math.random() < 0.72 ? primary : secondary,
        size: 1.4 + Math.random() * 2,
        gravityScale: 0.75 + Math.random() * 0.4,
      });
    }

    if (total > 0) ensureLoop();
  };

  const burstAtRandom = (power = 1) => {
    const x = width * (0.15 + Math.random() * 0.7);
    const y = height * (0.12 + Math.random() * 0.38);
    burst(x, y, { power });
  };

  const launchSalute = () => {
    for (let i = 0; i < 3; i += 1) {
      window.setTimeout(() => {
        burstAtRandom(1 + Math.random() * 0.25);
      }, i * 220);
    }
  };

  const scheduleAuto = () => {
    if (reduceMotion) return;
    autoTimer = window.setTimeout(() => {
      if (!document.hidden) burstAtRandom(0.85 + Math.random() * 0.3);
      scheduleAuto();
    }, 2400 + Math.random() * 1900);
  };

  document.addEventListener('pointerdown', (event) => {
    if (reduceMotion) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target && target.closest('a, button, input, textarea, select, label, form')) return;
    burst(event.clientX, event.clientY, { power: 1 });
  });

  const launchButton = document.querySelector('[data-firework-launch]');
  if (launchButton) {
    launchButton.addEventListener('click', launchSalute);
  }

  document.addEventListener('newyear-arrived', () => {
    for (let i = 0; i < 8; i += 1) {
      window.setTimeout(() => burstAtRandom(1.15), i * 420);
    }
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      resize();
      paint();
    }, 150);
  });

  resize();
  scheduleAuto();
})();
