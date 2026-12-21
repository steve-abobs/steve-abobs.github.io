const duration = 500;
const blurDesktop = 18;
const blurMobile = 11;

// Три перекрывающихся градиента приближают кубический рост размытия
// от неподвижной опоры к краю. Фильтруем только видимую часть нового слоя.
function optics(panel, forward, top, height) {
  const edge = forward ? 'left' : 'right';
  const narrow = innerWidth <= 740;
  const radius = narrow ? blurMobile : blurDesktop;
  const layers = [[0.86, 0.13], [0.55, 0.42], [0.28, 1]].map(([width, strength]) => {
    const layer = document.createElement('div');
    layer.className = 'optics';
    layer.setAttribute('aria-hidden', 'true');
    layer.style.top = top + 'px';
    layer.style.height = height + 'px';
    layer.style.setProperty('--toward', forward ? 'to right' : 'to left');
    panel.append(layer);
    return { layer, width, strength };
  });

  return {
    draw(p, simplify) {
      const weight = Math.sin(Math.PI * p);
      layers.forEach(({ layer, width, strength }, i) => {
        const style = layer.style;
        style[edge] = (1 - p) * 100 + '%';
        style.width = p * width * 100 + '%';
        style.setProperty('--shade', weight * (i === 0 ? 0.045 : 0.115));
        // На медленных устройствах оставляем один узкий фильтр и светотень.
        style.setProperty('--filter', simplify && i !== 2 ? 'none' :
          'blur(' + weight * radius * strength + 'px)');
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
  const effects = !reduce && optics(to, forward, Math.max(0, -visibleTop),
    Math.max(0, Math.min(target, innerHeight - visibleTop)));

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
    if (effects) effects.draw(p, simplify);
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
      const k = start === 0 ? 1 - (1 - t) ** 4 * (1 + 4 * t) : 1 - (1 - t) ** 3;
      draw(start + distance * k);
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }

  draw(0);
  return { draw, animate, finish };
}
