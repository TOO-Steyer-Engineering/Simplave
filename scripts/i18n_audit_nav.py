from __future__ import annotations
from pathlib import Path
import sys

LANGS = ["de","en","es","it","nl","ru","pl","fr"]
BASE = "de"
ROOT = Path("src/i18n/messages")

def extract_block(src: str, name: str) -> str:
    token = f"{name}:"
    i = src.find(token)
    if i < 0:
        return ""
    j = src.find("{", i)
    if j < 0:
        return ""
    depth = 0
    k = j
    while k < len(src):
        ch = src[k]
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return src[j+1:k]
        k += 1
    return ""

def top_level_keys(block: str) -> set[str]:
    keys: set[str] = set()
    depth = 0
    buf = ""
    for ch in block:
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
        if ch == "\n":
            line = buf
            buf = ""
            if depth != 0:
                continue
            s = line.strip()
            if not s or s.startswith("//"):
                continue
            if s.startswith("..."):
                continue
            if ":" in s:
                k = s.split(":", 1)[0].strip()
                k = k.strip("\"' ")
                if k and k.replace("_", "").isalnum():
                    keys.add(k)
            continue
        buf += ch
    return keys

def read_lang(lang: str) -> str:
    fp = ROOT / f"{lang}.ts"
    if not fp.exists():
        return ""
    return fp.read_text("utf-8")

def main() -> int:
    base_src = read_lang(BASE)
    if not base_src:
        print("ERROR: cannot read base language de.ts", file=sys.stderr)
        return 2
    base_nav = extract_block(base_src, "nav")
    if not base_nav:
        print("ERROR: cannot find nav block in de.ts", file=sys.stderr)
        return 2
    base_keys = top_level_keys(base_nav)
    if not base_keys:
        print("ERROR: no nav keys found in de.ts", file=sys.stderr)
        return 2

    any_missing = False
    for lang in LANGS:
        src = read_lang(lang)
        if not src:
            print(f"{lang}: MISSING FILE src/i18n/messages/{lang}.ts")
            any_missing = True
            continue
        nav = extract_block(src, "nav")
        if not nav:
            print(f"{lang}: MISSING nav block")
            any_missing = True
            continue
        keys = top_level_keys(nav)
        missing = sorted(base_keys - keys)
        extra = sorted(keys - base_keys)
        if missing:
            any_missing = True
            print(f"\n{lang}: missing nav keys ({len(missing)}):")
            for k in missing:
                print(f"  - nav.{k}")
        if extra:
            print(f"\n{lang}: extra nav keys not in de ({len(extra)}):")
            for k in extra:
                print(f"  - nav.{k}")

    if any_missing:
        print("\nRESULT: missing keys found")
        return 1
    print("RESULT: all nav keys present in all languages")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
