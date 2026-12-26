#!/usr/bin/env python3
"""
PG-04: Redundante Zurück-Links unter (main) / Vertical Tree entfernen.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "src" / "app" / "(main)"

BACK_INNER_RES = [
    re.compile(r"^\s*\{t\(\"common\.back\"\)\}\s*$", re.DOTALL),
    re.compile(r"^\s*\{t\('common\.back'\)\}\s*$", re.DOTALL),
    re.compile(r"^\s*←\s*\{t\(\"common\.back\"\)\}\s*$", re.DOTALL),
    re.compile(r"^\s*←\s*\{t\('common\.back'\)\}\s*$", re.DOTALL),
    re.compile(r"^\s*←\s*\{t\(\"legal\.settings\.title\"\)\}\s+Admin\s*$", re.DOTALL),
    re.compile(r"^\s*←\s*\{t\(\"legal\.settings\.title\"\)\}\s*$", re.DOTALL),
    re.compile(r"^\s*←\s*\{t\(\"legal\.settings\.admin\.documents\"\)\}\s*$", re.DOTALL),
    re.compile(r"^\s*←\s*\{t\(\"legal\.settings\.runtimeCenter\"\)\}\s*$", re.DOTALL),
    re.compile(
        r"^\s*←\s*\{t\(\"dashboard\.personnel\.hrPlus\.recruiting\.backToList\"\)\}\s*$",
        re.DOTALL,
    ),
]


def extract_link_spans(text: str) -> list[tuple[int, int]]:
    spans: list[tuple[int, int]] = []
    i = 0
    while True:
        m = text.find("<Link", i)
        if m == -1:
            break
        depth = 1
        pos = m + 5
        while pos < len(text) and depth > 0:
            no = text.find("<Link", pos)
            nc = text.find("</Link>", pos)
            if nc == -1:
                return spans
            if no != -1 and no < nc:
                depth += 1
                pos = no + 5
            else:
                depth -= 1
                if depth == 0:
                    spans.append((m, nc + 7))
                    pos = nc + 7
                    i = pos
                    break
                pos = nc + 7
        else:
            break
    return spans


def inner_is_back_only(inner: str) -> bool:
    s = inner.strip()
    for rx in BACK_INNER_RES:
        if rx.match(s):
            return True
    return False


def opening_tag_allows_removal(open_tag: str) -> bool:
    if "href=" not in open_tag:
        return False
    return (
        "text-blue-600" in open_tag
        or "hover:underline" in open_tag
        or "rounded border" in open_tag
        or "hover:bg-gray-50" in open_tag
        or "dark:hover:bg-gray-800" in open_tag
        or "bg-gray-200" in open_tag
        or "bg-gray-300" in open_tag
    )


def remove_back_link_blocks(text: str) -> str:
    for _ in range(500):
        spans = extract_link_spans(text)
        removed_one = False
        for start, end in reversed(spans):
            gt = text.find(">", start)
            if gt == -1 or gt >= end:
                continue
            inner = text[gt + 1 : end - 7]
            if not inner_is_back_only(inner):
                continue
            open_tag = text[start : gt + 1]
            if not opening_tag_allows_removal(open_tag):
                continue
            chunk_before = text[:start]
            chunk_after = text[end:]
            chunk_after = re.sub(r"^\s*\n", "", chunk_after)
            text = chunk_before + chunk_after
            removed_one = True
            break
        if not removed_one:
            break
    return text


def process_file(path: Path) -> bool:
    original = path.read_text(encoding="utf-8")
    text = remove_back_link_blocks(original)
    if text != original:
        path.write_text(text, encoding="utf-8")
        return True
    return False


def main() -> int:
    if not ROOT.is_dir():
        print("Missing", ROOT, file=sys.stderr)
        return 1
    n = 0
    for path in sorted(ROOT.rglob("*.tsx")):
        if process_file(path):
            n += 1
    print(f"Modified {n} files under (main).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
