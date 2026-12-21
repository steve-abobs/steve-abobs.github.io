"""Обновить статические списки в index.html из данных в каталоге data."""
import json
from html import escape
from pathlib import Path
from textwrap import indent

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
        yield f'''<a class="project" href="{url}" target="_blank" rel="noopener noreferrer">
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
        yield (f'<li class="{level}">{name}<span class="sr-only"> — {LEVELS[level]}</span>'
               '<span class="meter" aria-hidden="true"><i></i></span></li>')


MONTHS = ("Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
          "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь")


def period(start, *, ongoing=False, end=None, expected=None, tenure=False):
    first = str(start)
    caption = ""
    if tenure:
        year, month = first.split("-")
        first = f"{MONTHS[int(month) - 1]} {year}"
        caption = f'<p class="period-note" data-since="{escape(start)}"></p>'
    elif expected is not None:
        caption = f'<p class="period-note">Планируемый выпуск — {int(expected)}</p>'
    last = "Сейчас" if ongoing else end
    status = f"<span>{escape(str(last))}</span>" if last else ""
    kind = "ongoing" if ongoing else "complete"
    lines = [f'<div class="period {kind}">',
             f'  <div class="period-labels"><span>{escape(first)}</span>{status}</div>',
             '  <div class="beam" aria-hidden="true"></div>']
    if caption:
        lines.append(f"  {caption}")
    lines.append("</div>")
    return "\n".join(lines)


def work(job):
    tasks = "\n".join(f"  <li>{escape(text)}</li>" for text in job["tasks"])
    line = period(job["start"], ongoing=True, tenure=True)
    return f'''<h3 class="resume-title" data-scramble>{escape(job["company"])}</h3>
<p class="position">{escape(job["role"])}</p>
{line}
<ul class="tasks">
{tasks}
</ul>'''


def education(items):
    entries = []
    for item in items:
        line = period(item["start"], ongoing=item["ongoing"],
                      end=item.get("end"), expected=item.get("expected"))
        entries.append(f'''<article class="study">
  <h3 class="resume-title" data-scramble>{escape(item["school"])}</h3>
  <p class="position">{escape(item["degree"])}</p>
  <p class="program">{escape(item["program"])}</p>
{indent(line, '  ')}
</article>''')
    return "\n".join(entries)


def courses(items):
    groups = {}
    for course in items:
        author = f'<span>{escape(course["author"])}</span>' if course.get("author") else ""
        groups.setdefault(course["year"], []).append(
            f'    <li><span data-scramble>{escape(course["name"])}</span>{author}</li>')
    entries = []
    for year in sorted(groups, reverse=True):
        rows = "\n".join(groups[year])
        entries.append(f'''<div class="course-year">
{indent(period(year), '  ')}
  <ul>
{rows}
  </ul>
</div>''')
    return "\n".join(entries)


def about(person):
    preferences = "".join(f"<li>{escape(s)}</li>" for s in person["preferences"])
    languages = "\n".join(
        f'      <li>{escape(row["name"])}<span>{escape(row["level"])}</span></li>'
        for row in person["languages"])
    return f'''<h3 class="resume-title">{escape(person["name"])}</h3>
<p class="position">{escape(person["direction"])}</p>
<p class="summary">{escape(person["summary"])}</p>
<div class="about-grid">
  <ul class="preferences">{preferences}</ul>
  <div>
    <h4>Языки</h4>
    <ul class="languages">
{languages}
    </ul>
  </div>
</div>'''


def render_html():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    resume = load("resume")
    blocks = {
        "projects": "\n".join(projects(load("projects"))),
        "skills": "\n".join(skills(load("skills"))),
        "work": work(resume["work"]),
        "education": education(resume["education"]),
        "courses": courses(resume["courses"]),
        "about": about(resume["about"]),
    }
    for name, content in blocks.items():
        start, end = f"<!-- {name} -->", f"<!-- /{name} -->"
        before, tail = html.split(start)
        _, after = tail.split(end)
        space = before.rsplit("\n", 1)[-1]
        html = f"{before}{start}\n{indent(content, space)}\n{space}{end}{after}"
    return html


if __name__ == "__main__":
    (ROOT / "index.html").write_text(render_html(), encoding="utf-8")
