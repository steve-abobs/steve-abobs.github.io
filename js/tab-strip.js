const radius = 175;
const maxZoom = 1.25;

export function tabStrip(strip, tabs, reduce, choose) {
  const fine = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  let centers;
  let left;
  let zoomed = false;

  function reset() {
    if (!zoomed) return;
    zoomed = false;
    for (const tab of tabs) {
      const style = tab.firstElementChild.style;
      for (const key of ['--zoom', '--offset', '--light']) style.removeProperty(key);
    }
  }

  function reveal(tab, smooth = true) {
    const start = tab.offsetLeft;
    const end = start + tab.offsetWidth;
    const peek = Math.min(60, Math.max(0, (strip.clientWidth - tab.offsetWidth) / 2));
    const min = end + peek - strip.clientWidth;
    const x = Math.max(min, Math.min(start - peek, strip.scrollLeft));
    strip.scrollTo({ left: x, behavior: smooth && !reduce.matches ? 'smooth' : 'instant' });
  }

  function measure() {
    reset();
    left = strip.getBoundingClientRect().left;
    centers = tabs.map(tab => ({
      center: tab.offsetLeft + tab.offsetWidth / 2,
      width: tab.firstElementChild.offsetWidth,
      room: (tab.offsetWidth - tab.firstElementChild.offsetWidth) / 2 - 3,
    }));
    reveal(tabs.find(tab => tab.tabIndex === 0), false);
  }

  strip.addEventListener('pointermove', event => {
    if (reduce.matches || !fine.matches || event.pointerType === 'touch') return;
    zoomed = true;
    const x = event.clientX - left + strip.scrollLeft;
    const weights = centers.map(({ center }) => {
      const t = Math.max(0, 1 - Math.abs(center - x) / radius);
      return t * t * (3 - 2 * t);
    });
    tabs.forEach((tab, i) => {
      const { width, room } = centers[i];
      // Даже при широких промежутках соседи откликаются на рост слова под курсором.
      const before = weights[i - 1] || 0;
      const after = weights[i + 1] || 0;
      const weight = Math.max(weights[i], 0.22 * Math.max(before, after));
      const base = tab.tabIndex === 0 ? 1.12 : 1;
      const zoom = Math.min(1 + 2 * room / width, base + (maxZoom - base) * weight);
      const space = Math.max(0, room - width * (zoom - 1) / 2);
      const push = (before - after) * Math.min(space, 7);
      const style = tab.firstElementChild.style;
      style.setProperty('--zoom', zoom);
      style.setProperty('--offset', push + 'px');
      style.setProperty('--light', Math.round(160 + 60 * weight));
    });
  });
  for (const type of ['pointerleave', 'pointercancel', 'scroll']) strip.addEventListener(type, reset);
  reduce.addEventListener('change', reset);
  document.fonts.ready.then(measure);
  window.addEventListener('resize', measure);

  tabs.forEach((tab, i) => tab.addEventListener('click', () => choose(i)));
  strip.addEventListener('keydown', event => {
    const i = tabs.indexOf(event.target);
    if (i < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
    const keys = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    choose(keys[event.key], true);
  });
  measure();

  return tab => {
    reset();
    reveal(tab);
  };
}
