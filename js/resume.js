import { monthsSince, formatTenure } from './tenure.js';
import { tabStrip } from './tab-strip.js';
import { unfold } from './unfold.js';
import { gestures } from './gestures.js';

const resume = document.querySelector('#resume');
const strip = resume.querySelector('.tab-strip');
const tabs = [...strip.querySelectorAll('[role=tab]')];
const stage = resume.querySelector('.panels');
const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
const previous = resume.querySelector('.previous');
const next = resume.querySelector('.next');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const tenure = resume.querySelector('[data-since]');

function updateTenure() {
  const text = formatTenure(monthsSince(tenure.dataset.since, new Date()));
  if (tenure.textContent !== text) tenure.textContent = text;
}

function watchBeams() {
  const beams = resume.querySelectorAll('.ongoing .beam');
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      entry.target.classList.toggle('visible', entry.isIntersecting && !document.hidden);
    }
  });
  function observe() {
    observer.disconnect();
    for (const beam of beams) {
      beam.classList.remove('visible');
      if (!document.hidden) observer.observe(beam);
    }
  }
  observe();
  document.addEventListener('visibilitychange', observe);
}

function positionArrows() {
  if (!previous.offsetWidth) return;
  const { top, bottom, height } = stage.getBoundingClientRect();
  if (bottom < 0 || top > innerHeight) return;
  const start = Math.max(top, strip.offsetHeight);
  const end = Math.min(innerHeight, bottom);
  const y = Math.max(24, Math.min(height - 24, (start + end) / 2 - top));
  stage.parentElement.style.setProperty('--arrow-y', y + 'px');
}

function mount() {
  let selected = Math.max(0, panels.findIndex(panel => '#' + panel.id === location.hash));
  let transition;
  let reveal;

  // При перетаскивании выбор остаётся прежним до отпускания пальца.
  function select(index, focus) {
    const active = document.activeElement;
    if (focus || strip.contains(active) || panels[selected].contains(active) ||
        (active === previous && index === 0) || (active === next && index === tabs.length - 1)) {
      tabs[index].focus({ preventScroll: true });
    }
    selected = index;
    tabs.forEach((tab, i) => {
      const current = i === index;
      tab.tabIndex = current ? 0 : -1;
      tab.setAttribute('aria-selected', current);
      panels[i].inert = !current;
      panels[i].setAttribute('aria-hidden', !current);
    });
    previous.disabled = !index;
    next.disabled = index === tabs.length - 1;
    reveal?.(tabs[index]);
  }

  function finish() {
    if (!transition) return;
    transition.effect.finish(selected === transition.index);
    transition = null;
    positionArrows();
  }

  function prepare(index) {
    updateTenure();
    const effect = unfold(stage, strip, panels[selected], panels[index], index > selected, reduce.matches);
    transition = { index, effect, dragging: true };
  }

  function release(commit, focus = false) {
    if (!transition?.dragging) return;
    transition.dragging = false;
    if (commit) select(transition.index, focus);
    transition.effect.animate(commit, finish);
  }

  function choose(index, focus = false) {
    if (!tabs[index]) return;
    resetDrag();
    finish();
    if (index === selected) {
      select(index, focus);
      return;
    }
    prepare(index);
    release(true, focus);
  }

  function preview(direction, p) {
    if (transition && !transition.dragging) finish();
    const index = selected + direction;
    if (!panels[index]) return;
    if (!transition) prepare(index);
    transition.effect.draw(p);
  }

  const resetDrag = gestures(stage, { preview, release, step: dir => choose(selected + dir) });
  resume.classList.add('ready');
  strip.hidden = previous.hidden = next.hidden = false;
  panels.forEach((panel, i) => {
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tabs[i].id);
    panel.tabIndex = 0;
    panel.querySelector('h2').classList.add('sr-only');
    panel.hidden = i !== selected;
  });
  select(selected);
  reveal = tabStrip(strip, tabs, reduce, choose);
  previous.addEventListener('click', () => choose(selected - 1));
  next.addEventListener('click', () => choose(selected + 1));
  window.addEventListener('scroll', positionArrows, { passive: true });
  new ResizeObserver(positionArrows).observe(stage);

  function interrupt() {
    resetDrag();
    finish();
    positionArrows();
  }
  window.addEventListener('resize', interrupt);
  reduce.addEventListener('change', interrupt);
  document.addEventListener('visibilitychange', () => {
    interrupt();
    if (!document.hidden) updateTenure();
  });

  function anchor() {
    const index = panels.findIndex(panel => '#' + panel.id === location.hash);
    if (index < 0) return;
    choose(index);
    resume.scrollIntoView({ behavior: 'instant' });
  }
  window.addEventListener('hashchange', anchor);
  anchor();
}

try {
  updateTenure();
  if ('IntersectionObserver' in window) watchBeams();
  if ('ResizeObserver' in window && 'inert' in HTMLElement.prototype) mount();
} catch (error) {
  // При неполной поддержке браузером весь текст доступен в обычном потоке.
  resume.classList.remove('ready');
  strip.hidden = previous.hidden = next.hidden = true;
  for (const panel of stage.querySelectorAll('.panel')) {
    panel.hidden = panel.inert = false;
    panel.removeAttribute('role');
    panel.removeAttribute('tabindex');
    panel.removeAttribute('aria-hidden');
    panel.setAttribute('aria-labelledby', panel.querySelector('h2').id);
    panel.querySelector('h2').classList.remove('sr-only');
  }
  console.error(error);
}
