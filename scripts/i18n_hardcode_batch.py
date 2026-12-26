#!/usr/bin/env python3
from __future__ import annotations

import argparse
import fnmatch
import json
import re
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any, Iterable


def _load_json(path: Path) -> Any:
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def _dump_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def _as_findings(report: Any) -> list[dict[str, Any]]:
    """
    Be tolerant: accept
      - list[dict]
      - dict with "findings" or "results" as list
      - dict keyed by file -> list of findings
    """
    if isinstance(report, list):
        return [x for x in report if isinstance(x, dict)]
    if isinstance(report, dict):
        for k in ("findings", "results", "items"):
            v = report.get(k)
            if isinstance(v, list):
                return [x for x in v if isinstance(x, dict)]
        # file->list shape
        out: list[dict[str, Any]] = []
        for k, v in report.items():
            if isinstance(v, list):
                for item in v:
                    if isinstance(item, dict):
                        # ensure path is present
                        if "path" not in item and "file" not in item:
                            item = dict(item)
                            item["path"] = k
                        out.append(item)
        return out
    return []


def _get_path(f: dict[str, Any]) -> str:
    # common keys we might have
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
        # support either glob or regex: prefix "re:"
        if pat.startswith("re:"):
            rx = pat[3:]
            try:
                if re.search(rx, path):
                    return True
            except re.error:
                # ignore invalid regex patterns
                pass
        else:
            if fnmatch.fnmatch(path, pat):
                return True
    return False


def main() -> int:
    p = argparse.ArgumentParser(
        description="Filter tmp/i18n_hardcode_report.json to a batch scope and print per-file summary."
    )
    p.add_argument(
        "--report",
        default="tmp/i18n_hardcode_report.json",
        help="Input report JSON (default: tmp/i18n_hardcode_report.json)",
    )
    p.add_argument(
        "--include",
        action="append",
        default=[],
        help="Glob pattern(s) to include. Repeatable. Example: --include 'src/app/(main)/dashboard/projects/**'",
    )
    p.add_argument(
        "--exclude",
        action="append",
        default=[],
        help="Glob/regex pattern(s) to exclude. Repeatable. Example: --exclude 'src/**/__tests__/**' or --exclude 're:/node_modules/'",
    )
    p.add_argument(
        "--out",
        default="tmp/i18n_hardcode_batch_report.json",
        help="Output JSON path (default: tmp/i18n_hardcode_batch_report.json)",
    )
    p.add_argument(
        "--print-max",
        type=int,
        default=50,
        help="Max number of findings to print (default: 50)",
    )
    args = p.parse_args()

    report_path = Path(args.report)
    if not report_path.exists():
        print(f"Missing report: {report_path}", file=sys.stderr)
        print("Run first: python3 scripts/i18n_audit_hardcoded_strings.py", file=sys.stderr)
        return 2

    raw = _load_json(report_path)
    findings = _as_findings(raw)

    if not args.include:
        print("No --include provided. Refusing to filter with empty include (would be too broad).", file=sys.stderr)
        return 2

    filtered: list[dict[str, Any]] = []
    for f in findings:
        path = _get_path(f)
        if not path:
            continue
        if not _matches_any(path, args.include):
            continue
        if args.exclude and _matches_any(path, args.exclude):
            continue
        filtered.append(f)

    out_path = Path(args.out)
    _dump_json(out_path, {"findings": filtered, "meta": {"include": args.include, "exclude": args.exclude}})

    per_file: dict[str, int] = defaultdict(int)
    for f in filtered:
        per_file[_get_path(f)] += 1

    total = len(filtered)
    print(f"Batch scope findings: {total}")
    if total == 0:
        print(f"Wrote: {out_path}")
        return 0

    print("")
    print("Per file:")
    for file, cnt in sorted(per_file.items(), key=lambda x: (-x[1], x[0])):
        print(f"{cnt:>4}  {file}")

    print("")
    print(f"Sample (up to {args.print_max}):")
    for i, f in enumerate(filtered[: args.print_max], start=1):
        path = _get_path(f)
        line = f.get("line") or f.get("lineno") or f.get("row") or ""
        col = f.get("col") or f.get("column") or ""
        msg = f.get("message") or f.get("text") or f.get("value") or ""
        where = f"{path}:{line}:{col}".rstrip(":")
        print(f"{i:>3}. {where}  {msg}".rstrip())

    print("")
    print(f"Wrote: {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
