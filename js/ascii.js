const ASCII_CONFIG = {
  source: './assets/images/cat.jpeg',
  alphabet: " .'`^,:;~-_+<>!iIl?|\\/()[]{}1tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  fontSize: 10,          // Базовый кегль в CSS-пикселях
  density: 1,            // Больше значение — мельче сетка
  maxColumns: 232,
  maxDpr: 2.5,           // Ограничение размера буферов на экранах HiDPI
  contrast: 1.09,        // Контраст относительно среднего серого
  gamma: 2.15,           // Выше — глубже тени
  brightness: 1.22,      // Яркость символов
  detail: 1.15,          // Усиление локального контраста
  edgeFade: 0.16,        // Доля ширины у каждого края
  verticalFade: 0.23,    // Затухание фона под надписями
  // Рамки надписей в долях ширины и высоты [слева, сверху, справа, снизу].
  // Внутри рамок берём светлые штрихи из исходного JPEG на более частой сетке.
  captions: [[0.248, 0.04, 0.767, 0.146], [0.1, 0.865, 0.892, 0.986]],
  introDuration: 2000,    // Сборка кадра, мс
  introFps: 30,           // Частота перебора знаков при сборке
  idleMutationRate: 0.02, // Доля замен за 150 мс
  idleFps: 8,
  lensRadius: 0.11,       // Доля ширины окна
  lensStrength: 0.42,     // Радиальное смещение
  lensScale: 0.34,        // Увеличение знаков в центре
  lensBrightness: 0.2,    // Добавка к яркости
  responseTime: 90,       // Время отклика в мс
  returnTime: 380,        // Время затухания в мс
};

const config = ASCII_CONFIG;
const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
function smooth(x) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}

function surface(width, height) {
  const buffer = document.createElement('canvas');
  buffer.width = width;
  buffer.height = height;
  return buffer;
}

// Тёмная обводка букв на фото замкнута. Заливаем фон от краёв каждой
// рамки, оставляя только пиксели внутри обводки, включая узкие штрихи.
function isolateText(pixels, width, height) {
  const ink = new Float32Array(pixels.length);
  for (const box of config.captions) {
    const [left, top, right, bottom] = box.map((v, i) => Math.round(v * (i % 2 ? height : width)));
    const queue = [];
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) {
        const i = y * width + x;
        if (x === left || x === right - 1 || y === top || y === bottom - 1) queue.push(i);
        else ink[i] = smooth((pixels[i] - 0.5) * 2);
      }
    }
    for (const i of queue) {
      for (const j of [i - 1, i + 1, i - width, i + width]) {
        if (ink[j] > 0) {
          ink[j] = 0;
          queue.push(j);
        }
      }
    }
  }
  return ink;
}

// Интегральное изображение позволяет усреднять любую область за четыре чтения.
// Фотография декодируется только один раз, даже при смене размера сетки.
function sampleImage(image) {
  const { naturalWidth: width, naturalHeight: height } = image;
  const ctx = surface(width, height).getContext('2d');
  ctx.drawImage(image, 0, 0);
  const rgba = ctx.getImageData(0, 0, width, height).data;
  const pixels = new Float32Array(width * height);
  for (let i = 0, p = 0; i < pixels.length; i++, p += 4) {
    pixels[i] = (0.2126 * rgba[p] + 0.7152 * rgba[p + 1] + 0.0722 * rgba[p + 2]) / 255;
  }
  return [integral(pixels, width, height), integral(isolateText(pixels, width, height), width, height)];
}

function integral(pixels, width, height) {
  const stride = width + 1;
  const sums = new Float64Array(stride * (height + 1));
  for (let y = 0; y < height; y++) {
    let line = 0;
    for (let x = 1; x <= width; x++) {
      line += pixels[y * width + x - 1];
      sums[(y + 1) * stride + x] = sums[y * stride + x] + line;
    }
  }
  return function mean(u, v, w, h) {
    const x0 = clamp(Math.round((u - w / 2) * width), 0, width - 1);
    const y0 = clamp(Math.round((v - h / 2) * height), 0, height - 1);
    const x1 = clamp(Math.round((u + w / 2) * width), x0 + 1, width);
    const y1 = clamp(Math.round((v + h / 2) * height), y0 + 1, height);
    return (sums[y1 * stride + x1] - sums[y0 * stride + x1]
      - sums[y1 * stride + x0] + sums[y0 * stride + x0]) / ((x1 - x0) * (y1 - y0));
  };
}

// Сортируем символы по реальной площади краски выбранного шрифта.
function glyphAtlas(width, height, bold) {
  const letters = Array.from(config.alphabet);
  const canvas = surface(letters.length * width, height);
  const ctx = canvas.getContext('2d');
  const size = width * (bold ? 1.8 : 1.58);
  ctx.font = `${bold ? 800 : 580} ${size}px "JetBrains Mono", monospace`;
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  letters.forEach((letter, i) => {
    ctx.fillText(letter, (i + 0.5) * width, Math.round(height / 2 + size * 0.36));
  });
  const pixels = ctx.getImageData(0, 0, canvas.width, height).data;
  const coverage = letters.map((_, i) => {
    let ink = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) ink += pixels[4 * (y * canvas.width + i * width + x) + 3];
    }
    return ink;
  });
  const offsets = letters.map((_, i) => i).sort((a, b) => coverage[a] - coverage[b]).map(i => i * width);
  return { canvas, width, height, offsets };
}

function createGrid(canvas, [mean, letter], dpr) {
  const width = canvas.width;
  const height = Math.round(canvas.height / 1.12);
  const padding = Math.round((canvas.height - height) / 2);
  const step = config.fontSize * 0.6 * clamp(width / dpr / 1000, 0.56, 1) / config.density;
  const cw = Math.max(3, Math.round(step * dpr), Math.ceil(width / config.maxColumns));
  const ch = Math.round(cw * 1.56);
  const atlas = glyphAtlas(cw, ch, false);
  const fine = glyphAtlas(Math.max(2, Math.round(cw / 3.2)), Math.max(3, Math.round(ch / 3.8)), true);
  const cells = [];
  const boxes = config.captions;
  // При изменении ширины окна сохраняем выбор знаков на прежних позициях.
  let seed = 375;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function add(x, y, tile, tone, light) {
    if (light < 0.018) return;
    const base = clamp(Math.round(tone * (tile.offsets.length - 1)), 1, tile.offsets.length - 1);
    const rank = clamp(base + Math.floor(random() * 11) - 5, 1, tile.offsets.length - 1);
    const wave = Math.hypot(x / width - 0.55, y / height - 0.5);
    const arrival = random() * 0.47 + wave * 0.16;
    cells.push({
      x, y: y + padding, tile, base, rank, light, alpha: light,
      arrival, settle: 0.51 + 0.33 * wave + random() * 0.25,
      cx: x + tile.width / 2, cy: y + padding + tile.height / 2,
    });
  }

  for (let y = 0; y < height; y += ch) {
    const v = (y + ch / 2) / height;
    const vertical = config.verticalFade > 0
      ? smooth((Math.min(v, 1 - v) / config.verticalFade - 0.15) / 0.85) : 1;
    for (let x = 0; x < width; x += cw) {
      const u = (x + cw / 2) / width;
      const fade = vertical * (config.edgeFade > 0 ? smooth(Math.min(u, 1 - u) / config.edgeFade) : 1);
      if (fade < 0.01) continue;
      if (boxes.length && letter(u, v, (cw + fine.width) / width, (ch + fine.height) / height) > 0.01) continue;
      const luma = mean(u, v, cw / width, ch / height);
      const local = mean(u, v, 0.063, 0.093);
      const value = (luma - 0.5) * config.contrast + 0.5 + (luma - local) * config.detail * (1.55 - local);
      // Тени адаптируются к окружению, чтобы сохранить блики в глазах.
      const shadows = 1 - smooth((local - 0.42) / 0.18);
      const glint = Math.max(0, mean(u, v, 0.006, 0.009) - local);
      const tone = Math.pow(clamp(value + shadows * (0.03 + glint * 2.45)), config.gamma * (1 - 0.43 * shadows));
      add(x, y, atlas, Math.pow(tone * fade, 0.74), clamp((0.095 + tone) * config.brightness * fade));
    }
  }

  const portraitCount = cells.length;
  // Уплотняем только светлые штрихи букв, сохраняя исходные формы и обводку.
  for (const [left, top, right, bottom] of boxes) {
    for (let y = Math.floor(top * height); y < bottom * height; y += fine.height) {
      for (let x = Math.floor(left * width); x < right * width; x += fine.width) {
        const u = (x + fine.width / 2) / width;
        const v = (y + fine.height / 2) / height;
        const ink = smooth(letter(u, v, fine.width / width, fine.height / height) * 1.15);
        add(x, y, fine, 0.92 + ink * 0.08, ink);
      }
    }
  }
  return { cells, portraitCount, margin: ch };
}

function stamp(ctx, cell) {
  const { tile, x, y, rank, alpha } = cell;
  const { canvas, width, height, offsets } = tile;
  ctx.globalAlpha = alpha;
  ctx.drawImage(canvas, offsets[rank], 0, width, height, x, y, width, height);
}

// Координаты в пикселях буфера. Время в мс, сглаживание независимо от FPS.
function createLens(canvas, wake) {
  const lens = { x: 0, y: 0, targetX: 0, targetY: 0, active: false, power: 0, radius: 0 };
  function point(event) {
    if (!event.isPrimary || (event.pointerType === 'touch' && !event.buttons)) return;
    const rect = canvas.getBoundingClientRect();
    lens.targetX = (event.clientX - rect.left) * canvas.width / rect.width;
    lens.targetY = (event.clientY - rect.top) * canvas.height / rect.height;
    if (!lens.power) {
      lens.x = lens.targetX;
      lens.y = lens.targetY;
    }
    lens.active = true;
    wake();
  }
  function release() { lens.active = false; }

  canvas.addEventListener('pointermove', point);
  canvas.addEventListener('pointerdown', point);
  canvas.addEventListener('pointerenter', point);
  canvas.addEventListener('pointerleave', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerup', event => {
    if (event.pointerType !== 'mouse') release();
  });
  window.addEventListener('blur', release);
  window.addEventListener('scroll', release, { passive: true });
  return lens;
}

function advance(lens, elapsed) {
  const follow = 1 - Math.exp(-3 * elapsed / config.responseTime);
  lens.x += (lens.targetX - lens.x) * follow;
  lens.y += (lens.targetY - lens.y) * follow;
  if (lens.active) lens.power += (1 - lens.power) * follow;
  else lens.power *= Math.exp(-5 * elapsed / config.returnTime);
  if (!lens.active && lens.power < 0.006) lens.power = 0;
}

// Вне квадрата линзы остаётся готовый кадр. Перерисовываем только ячейки,
// которые попадают в квадрат, включая частично видимые на его границе.
function distort(ctx, grid, lens, elapsed) {
  const { x, y, power, radius } = lens;
  const left = Math.floor(x - radius);
  const top = Math.floor(y - radius);
  const size = Math.ceil(2 * radius) + 2;
  const limit = radius + grid.margin;
  const strength = clamp(config.lensStrength, 0, 0.65);
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, size, size);
  ctx.clip();
  ctx.clearRect(left, top, size, size);
  for (const cell of grid.cells) {
    const dx = cell.cx - x;
    const dy = cell.cy - y;
    if (Math.abs(dx) > limit || Math.abs(dy) > limit) continue;
    const t2 = (dx * dx + dy * dy) / (radius * radius);
    if (t2 >= 1) {
      stamp(ctx, cell);
      continue;
    }
    // f(r) = r(1 + k(1 - r²)²) возрастает при k < 1.25.
    // На краю смещение и его производная равны нулю.
    const influence = power * (1 - t2) ** 2;
    const shift = strength * influence;
    // Слегка компенсируем уплотнение строк к краям.
    const scale = 1 + config.lensScale * influence - shift * t2;
    const { tile } = cell;
    const w = tile.width * scale;
    const h = tile.height * scale;
    if (Math.random() < elapsed * influence * 0.003) changeGlyph(cell, grid);
    ctx.globalAlpha = clamp(cell.alpha * (1 + config.lensBrightness * influence));
    ctx.drawImage(tile.canvas, tile.offsets[cell.rank], 0, tile.width, tile.height,
      cell.cx + dx * shift - w / 2, cell.cy + dy * shift - h / 2, w, h);
  }
  ctx.restore();
}

// За кадр меняем только случайную долю ячеек. Волна меняет их яркость
// одновременно с заменой глифа, без полной перерисовки остальных ячеек.
function idle(grid, time, elapsed) {
  const count = grid.portraitCount * config.idleMutationRate * elapsed / 150;
  for (let i = 0; i < count; i++) {
    const cell = grid.cells[Math.floor(Math.random() * grid.portraitCount)];
    const wave = Math.sin(time / 1600 + (cell.cx + cell.cy) / grid.cache.canvas.width * 9);
    cell.alpha = clamp(cell.light * (0.985 + wave * 0.04 + Math.random() * 0.08 - 0.04));
    changeGlyph(cell, grid);
  }
}

function changeGlyph(cell, grid) {
  const { tile, base } = cell;
  cell.rank = clamp(base + Math.floor(Math.random() * 9) - 4, 1, tile.offsets.length - 1);
  grid.cache.clearRect(cell.x, cell.y, tile.width, tile.height);
  stamp(grid.cache, cell);
}

// Во время сборки только проявившиеся ячейки попадают в постоянный слой.
function decode(ctx, grid, progress) {
  ctx.globalAlpha = 1;
  if (grid.decoded < 0.51) ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  else ctx.drawImage(grid.cache.canvas, 0, 0);
  for (let i = 0; i < grid.cells.length; i++) {
    const cell = grid.cells[i];
    if (cell.settle <= progress) {
      if (cell.settle > grid.decoded) {
        stamp(grid.cache, cell);
        stamp(ctx, cell);
      }
      continue;
    }
    const age = progress - cell.arrival;
    if (age <= 0) continue;
    const { tile, x, y } = cell;
    const focus = smooth((progress - 0.14) / (cell.settle - 0.14));
    const noise = Math.random();
    const rank = Math.round((1 - focus) * noise * (tile.offsets.length - 1) + focus * cell.rank);
    const flicker = (0.16 + noise * 0.32) * (i < grid.portraitCount ? 1 : 0.32);
    ctx.globalAlpha = smooth(age * 7) * ((1 - focus) * flicker * Math.sqrt(cell.light) + focus * cell.light);
    ctx.drawImage(tile.canvas, tile.offsets[rank], 0, tile.width, tile.height, x, y, tile.width, tile.height);
  }
  ctx.globalAlpha = 1;
  grid.decoded = progress;
}

async function start(canvas) {
  const image = new Image();
  image.src = config.source;
  await Promise.all([image.decode(), document.fonts.load('580 12px "JetBrains Mono"').catch(() => {})]);
  const samples = sampleImage(image);
  const ctx = canvas.getContext('2d', { alpha: false });
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  canvas.style.setProperty('--aspect', image.naturalWidth / image.naturalHeight);
  const lens = createLens(canvas, wake);
  let grid;
  let visible = false;
  let raf = 0;
  let timer = 0;
  let densityTimer = 0;
  let pixelRatio;
  let lastTime = 0;
  let time = 0;
  let lastIdle = 0;
  let lastDecode = -Infinity;
  let intro = !motion.matches && config.introDuration > 0;
  const section = canvas.closest('.intro');
  section.classList.toggle('decoding', intro);

  function finish() {
    intro = false;
    section.classList.remove('decoding');
    for (const cell of grid.cells) {
      if (cell.settle > grid.decoded) stamp(grid.cache, cell);
    }
    ctx.drawImage(grid.cache.canvas, 0, 0);
  }

  function resize() {
    pixelRatio = window.devicePixelRatio;
    const dpr = clamp(pixelRatio || 1, canvas.clientWidth < 590 ? 2 : 1, config.maxDpr);
    const rect = canvas.getBoundingClientRect();
    const width = Math.round(rect.width * dpr);
    const height = Math.round(rect.height * dpr);
    lens.radius = Math.min(height * 0.32, clamp(window.innerWidth * config.lensRadius, 90, 190) * dpr);
    if (!width || !height || (grid && width === canvas.width && height === canvas.height)) return;
    canvas.width = width;
    canvas.height = height;
    lens.active = false;
    lens.power = 0;
    grid = createGrid(canvas, samples, dpr);
    grid.cache = surface(width, height).getContext('2d', { alpha: false });
    grid.decoded = 0;
    if (!intro || motion.matches) finish();
    wake();
  }

  function wake() {
    clearTimeout(timer);
    if (!raf && grid && visible && !document.hidden && !motion.matches) raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    raf = 0;
    const elapsed = lastTime ? Math.min(now - lastTime, 250) : 16;
    lastTime = now;
    time += elapsed;
    if (intro) {
      if (time < config.introDuration) {
        if (time - lastDecode >= 1000 / config.introFps - 1) {
          decode(ctx, grid, time / config.introDuration);
          lastDecode = time;
        }
        wake();
        return;
      }
      finish();
      lastIdle = time;
    }

    const interval = 1000 / config.idleFps;
    if (time - lastIdle >= interval - 1) {
      idle(grid, time, time - lastIdle);
      lastIdle = time;
    }
    const dt = Math.min(elapsed, 32);
    advance(lens, dt);
    ctx.drawImage(grid.cache.canvas, 0, 0);
    if (lens.power) {
      distort(ctx, grid, lens, dt);
      wake();
    } else {
      timer = setTimeout(wake, interval);
    }
  }

  function update() {
    cancelAnimationFrame(raf);
    clearInterval(densityTimer);
    raf = lastTime = 0;
    const paused = document.hidden || !visible;
    section.classList.toggle('paused', paused);
    if (!paused) {
      // При смене монитора без изменения размеров окна браузер может
      // не отправить ни resize, ни событие изменения CSS resolution.
      const checkDensity = () => {
        if (window.devicePixelRatio !== pixelRatio) resize();
      };
      checkDensity();
      densityTimer = setInterval(checkDensity, 500);
    }
    if (paused || motion.matches) lens.active = false;
    if (motion.matches) {
      lens.power = 0;
      if (grid && intro) finish();
      else if (grid) ctx.drawImage(grid.cache.canvas, 0, 0);
    }
    wake();
  }

  new ResizeObserver(resize).observe(canvas);
  window.addEventListener('resize', resize);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(canvas);
  document.addEventListener('visibilitychange', update);
  motion.addEventListener('change', update);
}

await start(document.querySelector('#portrait'));
