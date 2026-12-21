"""Собрать публичный каталог из явно выбранных файлов."""
from pathlib import Path
from shutil import copyfile

from render import ROOT, render_html

PUBLIC = (
    ".nojekyll", "assets/fonts/OFL.txt", "assets/fonts/*.woff2",
    "assets/icons/*.svg", "assets/images/cat.jpeg", "assets/generated/contacts-data.js",
    "css/*.css", "js/*.js",
)


def build_site(destination: Path):
    destination.mkdir(parents=True, exist_ok=False)
    (destination / "index.html").write_text(render_html(), encoding="utf-8")
    for pattern in PUBLIC:
        files = list(ROOT.glob(pattern))
        if not files:
            raise SystemExit(f"Отсутствует {pattern}")
        for src in files:
            if src.is_symlink() or src.name.startswith(".env"):
                raise SystemExit("Недопустимый файл в ресурсах сайта")
            target = destination / src.relative_to(ROOT)
            target.parent.mkdir(parents=True, exist_ok=True)
            copyfile(src, target)


if __name__ == "__main__":
    build_site(ROOT / "_site")
