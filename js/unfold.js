const duration = 460;
const tailScale = 3;
const blurDesktop = 22;
const blurMobile = 14;

// Пик размытия идёт по границе раскрытия. Длинный хвост остаётся на новой панели.
function optics(stage, height, forward) {
  const mobile = innerWidth <= 740;
  const radius = mobile ? blurMobile : blurDesktop;
  const leading = 100 / (1 + tailScale);
  const layers = [[mobile ? 41 : 38, 0.25], [mobile ? 23 : 20, 1]].map(([reach, strength]) => {
    const layer = document.createElement('div');
    layer.className = 'optics';
    layer.setAttribute('aria-hidden', 'true');
    layer.style.height = height + 'px';
    layer.style.width = reach * (1 + tailScale) + '%';
    layer.style.setProperty('--peak', (forward ? leading : 100 - leading) + '%');
    stage.append(layer);
    return { layer, strength };
  });

  return {
    draw(edge, top, weight, simplify) {
      layers.forEach(({ layer, strength }, i) => {
        // При низкой частоте кадров сохраняем широкую зону размытия.
        if (simplify && i === 1) {
          layer.hidden = true;
          return;
        }
        const style = layer.style;
        style.top = top + 'px';
        style.left = edge + '%';
        style.setProperty('--shade', weight * 0.055);
        // Тонкие штрихи на чёрном фоне теряют яркость при сильном размытии.
        const amount = weight * (simplify ? 0.65 : strength);
        style.setProperty('--filter', `blur(${radius * amount}px) brightness(${1 + 0.7 * amount})`);
      });
    },
    remove() { layers.forEach(({ layer }) => layer.remove()); },
  };
}

export function unfold(stage, strip, from, to, forward, reduce) {
  const { top, height } = stage.getBoundingClientRect();
  const startY = scrollY;
  const offset = Math.max(0, strip.offsetHeight - top);
  let frame;
  let progress = 0;
  let simplify = false;

  stage.classList.add('opening');
  stage.style.height = height + 'px';
  to.classList.add('incoming');
  to.hidden = false;
  const target = to.getBoundingClientRect().height;
  const visibleTop = top + offset;
  const effects = !reduce && optics(stage, Math.max(0, innerHeight - visibleTop), forward);

  function draw(p) {
    progress = p;
    // Компенсация прокрутки удерживает обе колонки текста на месте.
    const delta = offset * p;
    if (offset) {
      from.style.transform = 'translateY(' + -delta + 'px)';
      to.style.top = (offset - delta) + 'px';
    }
    const size = height + (target - height) * p;
    stage.style.height = size + 'px';
    to.style.minHeight = Math.max(0, size - offset + delta) + 'px';
    const hidden = (1 - p) * 100 + '%';
    to.style.clipPath = forward ? 'inset(0 0 0 ' + hidden + ')' : 'inset(0 ' + hidden + ' 0 0)';
    if (effects) {
      const weight = Math.min(1, 1.4 * Math.sin(Math.PI * p));
      effects.draw((forward ? 1 - p : p) * 100, offset - delta, weight, simplify);
    }
    if (offset) window.scrollTo({ top: startY - delta, behavior: 'instant' });
  }

  function finish(commit) {
    cancelAnimationFrame(frame);
    if (effects) effects.remove();
    from.hidden = commit;
    to.hidden = !commit;
    from.style.removeProperty('transform');
    to.classList.remove('incoming');
    for (const key of ['top', 'min-height', 'clip-path']) to.style.removeProperty(key);
    stage.classList.remove('opening');
    stage.style.removeProperty('height');
    if (offset) window.scrollTo({ top: startY - (commit ? offset : 0), behavior: 'instant' });
  }

  function animate(commit, done) {
    const start = progress;
    const distance = Number(commit) - start;
    if (reduce || Math.abs(distance) < 0.001) return done();
    const length = duration * Math.sqrt(Math.abs(distance));
    const begin = performance.now();
    let last = begin;
    function tick(now) {
      const t = Math.max(0, (now - begin) / length);
      if (t >= 1) return done();
      if (now - last > 48) simplify = true;
      last = now;
      // Короткий разгон при старте с места, мягкая остановка после жеста.
      const k = start === 0 ? t * t * (3 - 2 * t) : 1 - (1 - t) ** 3;
      draw(start + distance * k);
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }

  draw(0);
  return { draw, animate, finish };
}
