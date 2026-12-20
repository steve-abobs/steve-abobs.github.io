import { scramble } from './scramble.js';
import { reveal } from './skills.js';

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const projects = document.querySelectorAll('.project');
projects.forEach(project => scramble(project, project.querySelector('h3'), motion));
reveal(projects, motion, 65);
reveal(document.querySelectorAll('.skills li'), motion, 40);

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
for (const button of document.querySelectorAll('.copy')) {
  button.hidden = false;
  button.addEventListener('click', async () => {
    const link = button.previousElementSibling;
    const value = link.getAttribute('href').replace(/^(tel|mailto):/, '');
    const copied = await copyText(value);
    clearTimeout(feedback);
    if (!copied) {
      const range = document.createRange();
      range.selectNodeContents(link.lastChild);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
    status.textContent = copied ? 'Скопировано' : 'Выделено для ручного копирования';
    feedback = setTimeout(() => { status.textContent = ''; }, copied ? 1500 : 3500);
  });
}
