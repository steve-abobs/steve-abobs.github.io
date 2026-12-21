"""Обновить статические списки в index.html из данных в каталоге data."""
import json
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LEVELS = {
    "advanced": "Продвинутый",
    "intermediate": "Средний",
    "basic": "Базовый",
}


def load(name):
    return json.loads((ROOT / "data" / f"{name}.json").read_text(encoding="utf-8"))


def projects(items):
    for number, item in enumerate(items, 1):
        title, description, stack, url = (escape(item[k]) for k in ("title", "description", "stack", "url"))
        if not url.startswith("https://"):
            raise ValueError(f"Используйте HTTPS для ссылки на {title}")
        yield f'''          <a class="project" href="{url}" target="_blank" rel="noopener noreferrer">
            <span class="number" aria-hidden="true">{number:02} <span>/ {len(items):02}</span></span>
            <svg class="diagonal" aria-hidden="true"><use href="#arrow"/></svg>
            <h3>{title}</h3>
            <p>{description}</p>
            <span class="stack">{stack}</span>
          </a>'''


def skills(items):
    for item in items:
        level = item["level"]
        name = escape(item["name"])
        yield (f'          <li class="{level}">{name}<span class="sr-only"> — {LEVELS[level]}</span>'
               '<span class="meter" aria-hidden="true"><i></i></span></li>')


def render_html():
    path = ROOT / "index.html"
    html = path.read_text(encoding="utf-8")
    for name, render in (("projects", projects), ("skills", skills)):
        start = f"<!-- {name} -->"
        end = f"<!-- /{name} -->"
        before, _ = html.split(start)
        _, after = html.split(end)
        content = "\n".join(render(load(name)))
        html = f"{before}{start}\n{content}\n          {end}{after}"
    return html


if __name__ == "__main__":
    (ROOT / "index.html").write_text(render_html(), encoding="utf-8")
