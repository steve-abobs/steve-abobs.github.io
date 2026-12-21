const DUST = {
  density: 0.62,     // Частиц на квадратный CSS-пиксель
  speed: 0.85,       // Скорость дрейфа
  hoverSpeed: 1.65,
  fps: 30,
  maxDpr: 2,
};

const random = Math.random;
const clamp = x => Math.min(1, Math.max(0, x));

// Координаты храним в долях области, чтобы не пересоздавать частицы при ресайзе.
function particle() {
  const x = random();
  const y = random();
  return {
    x, y,
    size: 0.5 + random(),
    phase: random() * Math.PI * 2,
    rate: 0.6 + random() * 1.7,
    intensity: 0.38 + random() * 0.62,
    scatterX: random() * 22 - 11,
    scatterY: random() * 18 - 9,
  };
}

export function createSpoiler(canvas, button, motion) {
  const ctx = canvas.getContext('2d');
  const particles = [];
  let width, height, count;
  let visible = false;
  let raf = 0;
  let last = 0;
  let time = 0;
  let hover = 0;
  let start = 0;
  let onText;
  let nextText = 0;
  let finished = false;

  function draw(elapsed) {
    ctx.clearRect(0, 0, width, height);
    if (elapsed >= 450) {
      canvas.style.visibility = 'hidden';
      return;
    }
    const boost = clamp(elapsed / 200);
    const scatter = clamp((elapsed - 150) / 300);
    const light = (1 + hover * 0.23 + boost * 0.55) * (1 - scatter);
    ctx.fillStyle = '#c2c2c2';
    for (let i = 0; i < count; i++) {
      const p = particles[i];
      const phase = p.phase + p.rate * time;
      // Общая волна создаёт локальные скопления, вторая даёт независимый дрейф.
      const x = p.x * width + Math.sin(p.x * 36 + time) * 1.5 + Math.cos(phase) * 2;
      const y = p.y * height + Math.sin(phase * 1.35) * 1.7;
      const fade = clamp(Math.min(x, width - x, y, height - y) / 2.8);
      const pulse = 0.54 + 0.46 * Math.sin(phase * 1.9);
      ctx.globalAlpha = clamp(light * p.intensity * pulse * fade);
      ctx.fillRect(x + p.scatterX * scatter, y + p.scatterY * scatter, p.size, p.size);
    }
  }

  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (now - last < 1000 / DUST.fps - 1) return;
    const dt = Math.min(now - last, 60) / 1000;
    last = now;
    const elapsed = onText ? Math.max(0, now - start) : 0;
    const active = button.matches(':hover, :focus-visible');
    hover += (Number(active) - hover) * (1 - Math.exp(-dt * 10));
    time += dt * DUST.speed * (1 + hover * (DUST.hoverSpeed - 1) + 5 * clamp(elapsed / 200));
    if (canvas.style.visibility !== 'hidden') draw(elapsed);
    if (onText && elapsed >= 650) finish();
    else if (onText && elapsed >= nextText) {
      onText((elapsed - 250) / 400);
      nextText = elapsed + 30;
    }
  }

  function update() {
    cancelAnimationFrame(raf);
    if (finished) return;
    if (!visible || document.hidden || motion.matches) {
      if (onText) finish();
      else if (visible && !document.hidden) draw(0);
      return;
    }
    last = 0;
    raf = requestAnimationFrame(tick);
  }

  function finish() {
    finished = true;
    cancelAnimationFrame(raf);
    intersection.disconnect();
    size.disconnect();
    document.removeEventListener('visibilitychange', update);
    motion.removeEventListener('change', update);
    onText(1);
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, DUST.maxDpr);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    count = Math.round(width * height * DUST.density);
    while (particles.length < count) particles.push(particle());
    if (visible && !document.hidden) draw(onText ? performance.now() - start : 0);
  }

  const size = new ResizeObserver(resize);
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  });
  size.observe(canvas);
  intersection.observe(canvas);
  document.addEventListener('visibilitychange', update);
  motion.addEventListener('change', update);

  return {
    reveal(callback) {
      start = performance.now();
      nextText = 250;
      onText = callback;
      update();
    },
  };
}
