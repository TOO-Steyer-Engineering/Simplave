#!/usr/bin/env python3
"""
i18n Hardcoded Strings Audit

Scans src/app, src/components, src/lib for potentially visible hardcoded strings
in TS/TSX/JS/JSX. Exit 1 if findings > 0, else 0.
"""
from __future__ import annotations

import argparse
import fnmatch
import json
import re
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parents[1]

SCAN_ROOTS = ["src/app", "src/components", "src/lib"]
EXTENSIONS = (".ts", ".tsx", ".js", ".jsx")
IGNORE_DEFAULTS = [
    "**/node_modules/**",
    "**/.next/**",
    "**/dist/**",
    "**/build/**",
    "**/out/**",
    "**/coverage/**",
    "**/scripts/**",
    "**/i18n/messages/**",
    "**/*.d.ts",
]

UI_ATTRS = ["placeholder", "title", "aria-label", "alt", "label", "helperText"]
UI_CALLS = ["toast", "alert", "confirm", "prompt"]
BUTTON_TAGS = ["<button", "<a ", "<Link"]

# Key-like: nav.settingsGeneral, common.save
KEY_PATTERN = re.compile(r"^[a-z0-9]+(\.[a-z0-9_]+)+$")
# URL
URL_PATTERN = re.compile(r"^https?://")
# JSX text between > and <
JSX_TEXT_PATTERN = re.compile(r">\s*([^<>{}\n]+?)\s*<")
# attr="value" or attr={'value'} or attr={`value`}
ATTR_PATTERN = re.compile(
    r"(placeholder|title|aria-label|alt|label|helperText)\s*=\s*[{\"']([^\"'`{}]+)[\"'`}]",
    re.IGNORECASE,
)
# toast("...") or toast('...') or toast({ title: "..." })
TOAST_ALERT_PATTERN = re.compile(
    r"(toast|alert|confirm|prompt)\s*\(\s*[{\"']([^\"'`{}]+)[\"'`}]|"
    r"(toast|alert|confirm|prompt)\s*\(\s*\{\s*[^}]*title\s*:\s*[{\"']([^\"'`{}]+)[\"'`}]",
    re.IGNORECASE,
)
# <button>TEXT</button> or <a>TEXT</a> or <Link>TEXT</Link>
BUTTON_TEXT_PATTERN = re.compile(
    r"(<button|<a\s|<Link)(?:\s[^>]*)?>\s*([^<{]+?)\s*</",
    re.IGNORECASE,
)


def is_ignored(rel_path: str, ignore_globs: list[str]) -> bool:
    parts = rel_path.replace("\\", "/").split("/")
    for p in parts:
        if fnmatch.fnmatch(p, "node_modules") or fnmatch.fnmatch(p, ".next"):
            return True
    for glob in ignore_globs:
        if fnmatch.fnmatch(rel_path, glob):
            return True
    return False


def matches_allowlist(text: str) -> bool:
    """Return True if text should be ignored (allowlist)."""
    t = text.strip()
    if not t:
        return True
    if len(t) < 3:
        return True
    if re.match(r"^[\d\s.,]+$", t):
        return True
    if URL_PATTERN.match(t):
        return True
    if KEY_PATTERN.match(t):
        return True
    if re.match(r"^[^a-zA-Z]*$", t):
        return True
    if "??" in t or "?." in t:
        return True
    if "String(" in t or "r." in t:
        return True
    return False


def contains_i18n(line: str) -> bool:
    """Return True if line already uses t(...) or formatMessage or i18n."""
    return "t(" in line or "formatMessage" in line or "i18n." in line


# Type-only lines: skip findings when line is clearly type/interface/Record< etc.
TYPE_DECL_START = re.compile(r"^\s*(export\s+)?(type|interface)\s+")
TYPE_UTILITY_PATTERN = re.compile(
    r"\bRecord\s*<|\bPartial\s*<|\bPick\s*<|\bOmit\s*<|\bReadonly\s*<"
)
TYPE_KEYWORDS = frozenset({"string", "number", "boolean", "Record"})


def is_type_only_line(line: str, matched_text: str) -> bool:
    """Skip findings in type-only lines (type/interface/Record< etc.)."""
    if TYPE_DECL_START.match(line):
        return True
    if not TYPE_UTILITY_PATTERN.search(line):
        return False
    t = matched_text.strip()
    if t in TYPE_KEYWORDS:
        return True
    # e.g. "string): Record" – starts with type keyword and only type punctuation
    if re.match(r"^(string|number|boolean|Record)([\s):,\]\}<>]|Record)*$", t):
        return True
    return False


def iter_files(roots: list[Path], ignore_globs: list[str]) -> list[Path]:
    files: list[Path] = []
    for root in roots:
        if not root.exists():
            continue
        for p in root.rglob("*"):
            if not p.is_file():
                continue
            if p.suffix not in EXTENSIONS:
                continue
            try:
                rel = str(p.relative_to(PROJECT_ROOT)).replace("\\", "/")
            except ValueError:
                continue
            if is_ignored(rel, ignore_globs):
                continue
            files.append(p)
    return files


def scan_hc_jsx_text(path: Path, line: str, line_no: int) -> list[dict]:
    findings = []
    if ">" not in line or "<" not in line:
        return findings
    if contains_i18n(line):
        return findings
    for m in JSX_TEXT_PATTERN.finditer(line):
        text = m.group(1).strip()
        if not text or matches_allowlist(text):
            continue
        if is_type_only_line(line, text):
            continue
        if text and any(c.isalpha() for c in text):
            findings.append({
                "file": str(path.relative_to(PROJECT_ROOT)),
                "line": line_no,
                "kind": "HC-JSX-TEXT",
                "excerpt": f">{text}<",
                "text": text,
            })
    return findings


def scan_hc_attr_string(path: Path, line: str, line_no: int) -> list[dict]:
    findings = []
    if contains_i18n(line):
        return findings
    for m in ATTR_PATTERN.finditer(line):
        attr = m.group(1)
        text = m.group(2).strip()
        if not text or matches_allowlist(text):
            continue
        if is_type_only_line(line, text):
            continue
        if any(c.isalpha() for c in text):
            findings.append({
                "file": str(path.relative_to(PROJECT_ROOT)),
                "line": line_no,
                "kind": "HC-ATTR-STRING",
                "excerpt": f'{attr}="{text}"',
                "text": text,
            })
    return findings


def scan_hc_toast_alert(path: Path, line: str, line_no: int) -> list[dict]:
    findings = []
    if contains_i18n(line):
        return findings
    for m in TOAST_ALERT_PATTERN.finditer(line):
        text = m.group(2) or m.group(3) or ""
        text = text.strip()
        if not text or matches_allowlist(text):
            continue
        if is_type_only_line(line, text):
            continue
        findings.append({
            "file": str(path.relative_to(PROJECT_ROOT)),
            "line": line_no,
            "kind": "HC-TOAST-ALERT-CONFIRM",
            "excerpt": m.group(0)[:50],
            "text": text,
        })
    return findings


def scan_hc_button_link(path: Path, line: str, line_no: int) -> list[dict]:
    findings = []
    if not any(tag in line for tag in BUTTON_TAGS):
        return findings
    if contains_i18n(line):
        return findings
    for m in BUTTON_TEXT_PATTERN.finditer(line):
        text = m.group(2).strip()
        if not text or matches_allowlist(text):
            continue
        if is_type_only_line(line, text):
            continue
        if any(c.isalpha() for c in text):
            findings.append({
                "file": str(path.relative_to(PROJECT_ROOT)),
                "line": line_no,
                "kind": "HC-BUTTON-LINK-TEXT",
                "excerpt": f">{text}<",
                "text": text,
            })
    return findings


def scan_file(path: Path) -> list[dict]:
    findings: list[dict] = []
    try:
        content = path.read_text(encoding="utf-8", errors="replace")
    except Exception:
        return findings
    is_jsx = path.suffix in (".tsx", ".jsx")
    for i, line in enumerate(content.splitlines(), 1):
        if is_jsx:
            findings.extend(scan_hc_jsx_text(path, line, i))
            findings.extend(scan_hc_button_link(path, line, i))
        findings.extend(scan_hc_attr_string(path, line, i))
        findings.extend(scan_hc_toast_alert(path, line, i))
    return findings


def main() -> int:
    parser = argparse.ArgumentParser(description="i18n hardcoded strings audit")
    parser.add_argument(
        "--format",
        choices=["text", "json"],
        default="text",
        help="Output format (default: text)",
    )
    parser.add_argument(
        "--out",
        metavar="path",
        help="Write JSON report to file (only with --format json)",
    )
    parser.add_argument(
        "--ignore",
        action="append",
        default=[],
        metavar="glob",
        help="Additional glob patterns to ignore (repeatable)",
    )
    args = parser.parse_args()

    ignore_globs = IGNORE_DEFAULTS + args.ignore
    roots = [PROJECT_ROOT / r for r in SCAN_ROOTS]
    files = iter_files(roots, ignore_globs)

    all_findings: list[dict] = []
    for f in files:
        all_findings.extend(scan_file(f))

    report: dict[str, Any] = {
        "format_version": "1",
        "roots": SCAN_ROOTS,
        "findings": all_findings,
        "stats": {"files_scanned": len(files), "findings": len(all_findings)},
    }

    if args.format == "json":
        out = json.dumps(report, indent=2, ensure_ascii=False)
        if args.out:
            Path(args.out).write_text(out, encoding="utf-8")
        else:
            print(out)
    else:
        if all_findings:
            for f in all_findings:
                print(f"{f['file']}:{f['line']} [{f['kind']}] {f['excerpt']}")
                print(f"  text: {f['text']}")
            print(f"\nStats: {len(files)} files scanned, {len(all_findings)} findings")
        else:
            print(f"Stats: {len(files)} files scanned, 0 findings")

    return 1 if all_findings else 0


if __name__ == "__main__":
    raise SystemExit(main())
