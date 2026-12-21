const alphabet = '#7@%&0x!$^*?+~01<>{}[]/_';
const duration = 510;
const interval = 32;

export function scrambleFrame(letters, progress) {
  const fixed = Math.floor(letters.length * progress);
  return letters.map((letter, i) =>
    i < fixed || /\s/.test(letter) ? letter : alphabet[Math.floor(Math.random() * alphabet.length)]
  ).join('');
}

// Исходный текст всегда задаёт размеры и доступное имя заголовка.
export function scramble(trigger, heading, motion) {
  const original = Array.from(heading.textContent);
  const overlay = document.createElement('span');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.className = 'scrambled';
  let timer;

  function stop() {
    clearTimeout(timer);
    overlay.remove();
    heading.classList.remove('scrambling');
  }

  function play() {
    if (motion.matches || overlay.isConnected) return;
    const start = performance.now();
    heading.classList.add('scrambling');
    heading.append(overlay);
    function tick() {
      const elapsed = performance.now() - start;
      if (elapsed >= duration || document.hidden || motion.matches) {
        stop();
        return;
      }
      overlay.textContent = scrambleFrame(original, elapsed / duration);
      timer = setTimeout(tick, interval);
    }
    tick();
  }

  trigger.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch') play();
  });
  trigger.addEventListener('focus', () => {
    if (trigger.matches(':focus-visible')) play();
  });
  trigger.addEventListener('pointerleave', stop);
  trigger.addEventListener('blur', stop);
  document.addEventListener('visibilitychange', stop);
}
