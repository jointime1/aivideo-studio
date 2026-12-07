#!/usr/bin/env python3
"""Check the brandbook's structure, local references and common markup errors."""

import argparse
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
import re
from urllib.parse import unquote, urlsplit

SECTIONS = (
    "logo", "color", "typography", "graphics", "social",
    "slides", "voice", "files", "handoff",
)


class Brandbook(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = Counter()
        self.section_ids = []
        self.nav_links = []
        self.references = []
        self.errors = []
        self.heading_count = 0
        self.nav_depth = 0

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if attrs.get("id"):
            self.ids[attrs["id"]] += 1
        if tag == "h1":
            self.heading_count += 1
        if tag == "section":
            self.section_ids.append(attrs.get("id"))
        if tag == "nav":
            self.nav_depth += 1
        if tag == "a" and self.nav_depth and attrs.get("href", "").startswith("#"):
            self.nav_links.append(unquote(attrs["href"][1:]))
        if tag == "img" and "alt" not in attrs:
            self.errors.append("У изображения отсутствует атрибут alt")
        for attr in ("href", "src", "poster", "aria-labelledby"):
            if attrs.get(attr):
                self.references.append((attr, attrs[attr]))

    def handle_endtag(self, tag):
        if tag == "nav":
            self.nav_depth -= 1


def check(path):
    source = path.read_text(encoding="utf-8")
    page = Brandbook()
    page.feed(source)
    page.close()
    if tuple(page.section_ids) != SECTIONS:
        page.errors.append("Ожидаются девять основных разделов в порядке каркаса")
    if tuple(page.nav_links) != SECTIONS:
        page.errors.append("Оглавление должно ссылаться на девять разделов по порядку")
    if page.heading_count != 1:
        page.errors.append("Ожидается один заголовок h1")
    page.errors.extend(f"Повтор id: {key}" for key, count in page.ids.items() if count > 1)
    page.errors.extend(f"Незаполненный маркер: {token}" for token in sorted(set(
        re.findall(r"\{\{[^{}\n]+\}\}", source)
    )))
    for attr, value in page.references:
        if attr == "aria-labelledby":
            page.errors.extend(f"Не найден id: {key}" for key in value.split() if key not in page.ids)
            continue
        if value == "#":
            page.errors.append("Пустая ссылка #")
            continue
        if value.startswith(("data:", "mailto:", "tel:")):
            continue
        url = urlsplit(value)
        if url.scheme in {"file", "javascript"}:
            page.errors.append(f"Непереносимая или небезопасная ссылка: {value}")
        elif not url.scheme and not url.netloc:
            if url.path and (url.path.startswith("/") or not (path.parent / unquote(url.path)).is_file()):
                page.errors.append(f"Не найден относительный файл: {value}")
            elif not url.path and url.fragment and unquote(url.fragment) not in page.ids:
                page.errors.append(f"Не найдена цель ссылки: {value}")
    return sorted(set(page.errors))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("html", type=Path)
    path = parser.parse_args().html
    try:
        errors = check(path)
    except (OSError, ValueError) as error:
        parser.exit(1, f"{error}\n")
    for error in errors:
        print(error)
    if errors:
        return 1
    print("Оглавление, девять разделов, маркеры и локальные ссылки проверены.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
