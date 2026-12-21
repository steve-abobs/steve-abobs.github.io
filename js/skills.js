// Элементы скрываются только при наличии наблюдателя и лишь до первого входа.
export function reveal(items, motion, stagger) {
  if (motion.matches || !('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => {
    let order = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const item = entry.target;
      observer.unobserve(item);
      item.style.setProperty('--delay', Math.min(1200, order++ * stagger) + 'ms');
      item.classList.replace('waiting', 'entering');
    }
  });
  items.forEach((item, index) => {
    item.style.setProperty('--duration', 550 + (index * 137) % 400 + 'ms');
    item.classList.add('waiting');
    item.addEventListener('animationend', () => item.classList.remove('entering'), { once: true });
    item.addEventListener('animationcancel', () => item.classList.remove('entering'), { once: true });
    item.addEventListener('focus', () => {
      observer.unobserve(item);
      item.classList.remove('waiting', 'entering');
    }, { once: true });
    observer.observe(item);
  });
  motion.addEventListener('change', () => {
    observer.disconnect();
    items.forEach(item => item.classList.remove('waiting', 'entering'));
  }, { once: true });
}
