import { contacts } from '../assets/generated/contacts-data.js';
import { createCatpcha, hasPassed } from './catpcha.js';
import { createSpoiler } from './spoiler.js';
import { scrambleFrame } from './scramble.js';

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const check = createCatpcha(document.querySelector('#catpcha'), motion);

function decode([offset, even, odd]) {
  const bytes = new Uint8Array(even.length + odd.length);
  for (let i = 0; i < bytes.length; i++) {
    const group = i % 2 ? odd : even;
    bytes[i] = group[i >> 1] ^ ((offset + 37 * i) & 255);
  }
  return new TextDecoder().decode(bytes);
}

// Только для выбранной строки после успешной проверки.
function readContact(key) {
  const raw = decode(contacts[key]);
  if (key === 'telegram') {
    return { text: '@' + raw, href: 'https://t.me/' + raw, copy: '@' + raw };
  }
  if (key === 'email') return { text: raw, href: 'mailto:' + raw, copy: raw };
  const formatted = raw.replace(/^(\+7)(\d{3})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3-$4-$5');
  return { text: formatted, href: 'tel:' + raw, copy: raw };
}

async function copyText(value) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    // Копирование в старых браузерах и по HTTP вне localhost.
    const input = document.createElement('textarea');
    input.value = value;
    input.className = 'sr-only';
    input.readOnly = true;
    const focused = document.activeElement;
    document.body.append(input);
    input.focus({ preventScroll: true });
    input.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      input.remove();
      focused?.focus({ preventScroll: true });
    }
  }
}

const status = document.querySelector('.copy-status');
let feedback;

function copyButton(label, value, text) {
  const button = document.querySelector('#copy-button').content.firstElementChild.cloneNode(true);
  button.setAttribute('aria-label', 'Скопировать ' + label);
  button.addEventListener('click', async () => {
    const copied = await copyText(value);
    clearTimeout(feedback);
    document.querySelector('.copy.copied')?.classList.remove('copied');
    if (copied) {
      button.classList.add('copied');
      status.textContent = '[ скопировано ]';
      feedback = setTimeout(() => {
        button.classList.remove('copied');
        status.textContent = '';
      }, 1500);
    } else {
      status.textContent = '';
      const range = document.createRange();
      range.selectNodeContents(text);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
  });
  return button;
}

function prepare(row) {
  const key = row.dataset.contact;
  const button = row.querySelector('.unlock');
  const method = row.querySelector('.method');
  if (!hasPassed()) {
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', 'catpcha');
  }
  row.hidden = false;
  const spoiler = createSpoiler(row.querySelector('canvas'), button, motion);
  let revealing = false;

  function reveal() {
    revealing = true;
    for (const locked of document.querySelectorAll('.unlock[aria-haspopup]')) {
      locked.removeAttribute('aria-haspopup');
      locked.removeAttribute('aria-controls');
    }
    const { text, href, copy } = readContact(key);
    const value = document.createElement('span');
    value.className = 'contact-value';
    value.setAttribute('aria-hidden', 'true');
    const letters = Array.from(text);
    row.classList.add('revealing');
    button.setAttribute('aria-disabled', 'true');
    button.append(value);

    spoiler.reveal(progress => {
      if (progress < 1) {
        value.textContent = scrambleFrame(letters, progress);
        return;
      }
      const focus = document.activeElement === button;
      value.textContent = text;
      value.removeAttribute('aria-hidden');
      const link = document.createElement('a');
      link.href = href;
      if (key === 'telegram') {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
      link.append(method, value);
      row.replaceChildren(link, copyButton(method.textContent, copy, value));
      row.classList.remove('revealing');
      if (focus) link.focus({ preventScroll: true });
    });
  }

  button.addEventListener('click', () => {
    if (!revealing) check(button, reveal);
  });
}

if (typeof document.querySelector('#catpcha').showModal === 'function') {
  document.querySelectorAll('.protected').forEach(prepare);
}
