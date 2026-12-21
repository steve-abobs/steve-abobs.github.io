import { scramble } from './scramble.js';
import { reveal } from './skills.js';

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const projects = document.querySelectorAll('.project');
projects.forEach(project => scramble(project, project.querySelector('h3'), motion));
reveal(projects, motion, 65);
reveal(document.querySelectorAll('.skills li'), motion, 40);
document.querySelectorAll('[data-scramble]').forEach(title => scramble(title, title, motion));
