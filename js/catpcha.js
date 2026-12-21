const answers = new Set([
  'кот', 'котик', 'кошка', 'котёнок', 'котенок', 'котейка', 'киса', 'киска',
  'котяра', 'котэ', 'коте', 'кошечка', 'cat', 'kitten', 'kitty',
].map(normalize));

function normalize(text) {
  return text.normalize('NFKC').toLowerCase().replaceAll('ё', 'е')
    .trim().replace(/\s+/gu, ' ').replace(/[\p{P}\s]+$/gu, '');
}

const sessionKey = 'portfolio.catpcha.passed';
let passed = false;

// Сохраняется только флаг удобства интерфейса текущей вкладки.
export function hasPassed() {
  try {
    return passed || sessionStorage.getItem(sessionKey) === '1';
  } catch {
    return passed;
  }
}

export function createCatpcha(dialog, motion) {
  const form = dialog.querySelector('form');
  const input = dialog.querySelector('input');
  const confirm = dialog.querySelector('.confirm');
  const result = dialog.querySelector('[role="status"]');
  const dismiss = dialog.querySelector('.dismiss');
  const viewport = window.visualViewport;
  let request;
  let closing = false;
  let timer;

  function fitWindow() {
    if (!dialog.open) return;
    const height = viewport?.height ?? window.innerHeight;
    dialog.style.setProperty('--view-height', height + 'px');
    dialog.style.setProperty('--view-top', (viewport?.offsetTop ?? 0) + 'px');
    dialog.classList.toggle('compact', height < 360);
    if (height < 300) dialog.scrollTop = dialog.scrollHeight;
  }

  function close() {
    if (!dialog.open || closing) return;
    closing = true;
    clearTimeout(timer);
    dialog.classList.add('closing');
    if (motion.matches) dialog.close();
    else timer = setTimeout(() => dialog.close(), 190);
  }

  dialog.addEventListener('close', () => {
    clearTimeout(timer);
    viewport?.removeEventListener('resize', fitWindow);
    viewport?.removeEventListener('scroll', fitWindow);
    window.removeEventListener('resize', fitWindow);
    const { button, reveal, scrollY, accepted } = request;
    request = null;
    closing = false;
    dialog.classList.remove('closing');
    document.body.style.removeProperty('--scrollbar-width');
    form.reset();
    result.textContent = '';
    input.removeAttribute('aria-invalid');
    input.readOnly = confirm.disabled = false;
    button.focus({ preventScroll: true });
    if (window.scrollY !== scrollY) window.scrollTo({ top: scrollY, behavior: 'instant' });
    if (accepted) reveal();
  });

  dismiss.addEventListener('click', close);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) close();
  });

  input.addEventListener('input', () => {
    input.removeAttribute('aria-invalid');
    result.textContent = '';
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (closing || request.accepted) return;
    if (!answers.has(normalize(input.value))) {
      input.setAttribute('aria-invalid', 'true');
      result.className = 'error';
      result.textContent = '[ERROR] Попробуйте ещё раз.';
      input.focus({ preventScroll: true });
      input.select();
      return;
    }

    request.accepted = true;
    input.readOnly = confirm.disabled = true;
    result.className = 'success';
    result.textContent = '[OK] Доступ к контактам разрешён.';
    passed = true;
    try {
      sessionStorage.setItem(sessionKey, '1');
    } catch {
      // При запрете хранилища действует флаг в памяти этой страницы.
    }
    timer = setTimeout(close, 700);
  });

  return function check(button, reveal) {
    if (request) return;
    if (hasPassed()) {
      reveal();
      return;
    }
    request = { button, reveal, scrollY: window.scrollY, accepted: false };
    // Сохраняем ширину контента и размеры в vw при блокировке прокрутки.
    const gutter = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.setProperty('--scrollbar-width', gutter + 'px');
    dialog.showModal();
    fitWindow();
    input.focus({ preventScroll: true });
    viewport?.addEventListener('resize', fitWindow);
    viewport?.addEventListener('scroll', fitWindow);
    window.addEventListener('resize', fitWindow);
  };
}
