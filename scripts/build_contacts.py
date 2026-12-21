"""Подготовить значения для статического сайта. Маскирование обратимо."""
import argparse
import json
import os
from pathlib import Path
import re
import secrets

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "assets/generated/contacts-data.js"
KEYS = ("CONTACT_TELEGRAM", "CONTACT_EMAIL", "CONTACT_PHONE")


def load_values(production=False):
    values = {}
    local = ROOT / ".env.local"
    if not production and local.is_file():
        for line in local.read_text(encoding="utf-8-sig").splitlines():
            key, _, value = line.partition("=")
            if key.strip() in KEYS:
                value = value.strip()
                if len(value) >= 2 and value[0] == value[-1] and value[0] in "'\"":
                    value = value[1:-1]
                values[key.strip()] = value

    for key in KEYS:
        if key in os.environ:
            values[key] = os.environ[key].strip()
    missing = [key for key in KEYS if not values.get(key)]
    if missing:
        source = "GitHub Actions Secrets" if production else ".env.local или окружение"
        raise ValueError(f"Заполните {source} — {', '.join(missing)}")

    username, email, phone = (values[key] for key in KEYS)
    username = username.removeprefix("@")
    if not re.fullmatch(r"[a-zA-Z][a-zA-Z0-9_]{4,31}", username):
        raise ValueError("Некорректное имя в CONTACT_TELEGRAM")
    if not re.fullmatch(r"[a-zA-Z0-9_+%-]+(?:\.[a-zA-Z0-9_+%-]+)*@"
                        r"(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}", email):
        raise ValueError("Некорректный адрес в CONTACT_EMAIL")
    phone = re.sub(r"[ ()-]", "", phone)
    if not re.fullmatch(r"\+[1-9][0-9]{7,14}", phone):
        raise ValueError("Укажите международный номер с плюсом в CONTACT_PHONE")
    return {"telegram": username, "email": email, "phone": phone}


def mask(value):
    # Две группы байтов с переменной маской. Обратная сборка в js/contacts.js.
    offset = secrets.randbelow(256)
    data = [byte ^ ((offset + i * 37) & 255) for i, byte in enumerate(value.encode("utf-8"))]
    return [offset, data[::2], data[1::2]]


def build_contacts(production=False):
    try:
        values = load_values(production or os.getenv("GITHUB_ACTIONS") == "true")
    except (ValueError, OSError) as exc:
        if isinstance(exc, (UnicodeError, OSError)):
            raise SystemExit("Не удалось прочитать .env.local в UTF-8") from None
        raise SystemExit(str(exc)) from None
    masked = {key: mask(value) for key, value in values.items()}
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text("export const contacts = " + json.dumps(masked) + ";\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--production", action="store_true", help="Игнорировать .env.local")
    build_contacts(parser.parse_args().production)
