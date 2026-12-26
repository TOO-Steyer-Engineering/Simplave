#!/usr/bin/env python3
from __future__ import annotations

import argparse
import fnmatch
import json
import re
import sys
from pathlib import Path
from typing import Any, Iterable


def _load_json(path: Path) -> Any:
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def _as_findings(report: Any) -> list[dict[str, Any]]:
    if isinstance(report, dict):
        for k in ("findings", "results", "items"):
            v = report.get(k)
            if isinstance(v, list):
                return [x for x in v if isinstance(x, dict)]
    if isinstance(report, list):
        return [x for x in report if isinstance(x, dict)]
    return []


def _get_path(f: dict[str, Any]) -> str:
    for k in ("path", "file", "filename", "source", "filepath"):
        v = f.get(k)
        if isinstance(v, str) and v.strip():
            return v
    return ""


def _matches_any(path: str, patterns: Iterable[str]) -> bool:
    for pat in patterns:
        pat = pat.strip()
        if not pat:
            continue
        if pat.startswith("re:"):
            rx = pat[3:]
            try:
                if re.search(rx, path):
                    return True
            except re.error:
                pass
        else:
            if fnmatch.fnmatch(path, pat):
                return True
    return False


def _load_allowlist(path: Path) -> list[re.Pattern]:
    """
    One regex per line. Empty lines and lines starting with # are ignored.
    Regex is applied against a combined string:
      "{path}:{line}:{col} {message}"
    """
    if not path.exists():
        return []
    out: list[re.Pattern] = []
    for raw in path.read_text("utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        pattern = line[3:] if line.startswith("re:") else line
        try:
            out.append(re.compile(pattern))
        except re.error:
            print(f"Invalid allowlist regex ignored: {line}", file=sys.stderr)
    return out


def _is_allowed(allow: list[re.Pattern], f: dict[str, Any]) -> bool:
    path = _get_path(f)
    line = f.get("line") or f.get("lineno") or f.get("row") or ""
    col = f.get("col") or f.get("column") or ""
    msg = f.get("message") or f.get("text") or f.get("value") or ""
    where = f"{path}:{line}:{col}".rstrip(":")
    hay = f"{where}  {msg}".strip()
    return any(rx.search(hay) for rx in allow)


def main() -> int:
    p = argparse.ArgumentParser(
        description="Definition-of-Done check for hardcoded-string findings using a regex allowlist."
    )
    p.add_argument(
        "--report",
        default="tmp/i18n_hardcode_report.json",
        help="Input report JSON (default: tmp/i18n_hardcode_report.json)",
    )
    p.add_argument(
        "--allowlist",
        default="scripts/i18n_hardcode_allowlist.txt",
        help="Allowlist regex file (default: scripts/i18n_hardcode_allowlist.txt)",
    )
    p.add_argument(
        "--include",
        action="append",
        default=[],
        help="Optional glob(s) to restrict the DoD to a scope. Repeatable.",
    )
    p.add_argument(
        "--exclude",
        action="append",
        default=[],
        help="Optional glob/regex to exclude paths. Repeatable. Supports 're:' prefix.",
    )
    p.add_argument(
        "--max",
        type=int,
        default=0,
        help="Max allowed NON-allowlisted findings (default: 0).",
    )
    p.add_argument(
        "--print-max",
        type=int,
        default=30,
        help="Max findings to print on failure (default: 30).",
    )
    args = p.parse_args()

    report_path = Path(args.report)
    if not report_path.exists():
        print(f"Missing report: {report_path}", file=sys.stderr)
        print("Run first: python3 scripts/i18n_audit_hardcoded_strings.py", file=sys.stderr)
        return 2

    allow = _load_allowlist(Path(args.allowlist))
    raw = _load_json(report_path)
    findings = _as_findings(raw)

    scoped: list[dict[str, Any]] = []
    for f in findings:
        path = _get_path(f)
        if not path:
            continue
        if args.include and not _matches_any(path, args.include):
            continue
        if args.exclude and _matches_any(path, args.exclude):
            continue
        scoped.append(f)

    remaining = [f for f in scoped if not _is_allowed(allow, f)]
    count = len(remaining)

    scope_label = "global" if not args.include else "scoped"
    print(f"DoD hardcode check ({scope_label}): remaining={count}, allowed_max={args.max}")

    if count <= args.max:
        return 0

    print("")
    print("Top remaining findings:")
    for i, f in enumerate(remaining[: args.print_max], start=1):
        path = _get_path(f)
        line = f.get("line") or f.get("lineno") or f.get("row") or ""
        col = f.get("col") or f.get("column") or ""
        msg = f.get("message") or f.get("text") or f.get("value") or ""
        where = f"{path}:{line}:{col}".rstrip(":")
        print(f"{i:>3}. {where}  {msg}".rstrip())

    print("")
    print("If some of these are acceptable, add precise regex entries to:")
    print(f"  {args.allowlist}")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
