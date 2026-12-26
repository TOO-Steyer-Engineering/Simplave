#!/usr/bin/env python3
"""Run a command with a systemd EnvironmentFile parsed strictly as data."""

from __future__ import annotations

import os
import re
import sys
from pathlib import Path

KEY_PATTERN = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")


class EnvironmentFileError(ValueError):
    pass


def logical_lines(contents: str) -> list[tuple[int, str]]:
    lines: list[tuple[int, str]] = []
    pending = ""
    pending_line = 0

    for line_number, physical in enumerate(contents.splitlines(), start=1):
        if not pending:
            pending_line = line_number
        pending += physical

        trailing_backslashes = len(pending) - len(pending.rstrip("\\"))
        if trailing_backslashes % 2 == 1:
            pending = pending[:-1]
            continue

        lines.append((pending_line, pending))
        pending = ""

    if pending:
        raise EnvironmentFileError(
            f"line {pending_line}: unterminated line continuation",
        )
    return lines


def parse_value(raw: str, line_number: int) -> str:
    text = raw.strip()
    result: list[str] = []
    quote: str | None = None
    index = 0

    while index < len(text):
        char = text[index]

        if quote is None:
            if char in {"'", '"'}:
                quote = char
            elif char == "\\":
                index += 1
                if index >= len(text):
                    raise EnvironmentFileError(
                        f"line {line_number}: unterminated escape",
                    )
                result.append(text[index])
            else:
                result.append(char)
        elif quote == "'":
            if char == "'":
                quote = None
            else:
                result.append(char)
        else:
            if char == '"':
                quote = None
            elif char == "\\" and index + 1 < len(text):
                following = text[index + 1]
                if following in {'"', "\\", "$", "`"}:
                    result.append(following)
                    index += 1
                else:
                    result.append(char)
            else:
                result.append(char)

        index += 1

    if quote is not None:
        raise EnvironmentFileError(f"line {line_number}: unterminated quote")
    return "".join(result)


def parse_environment_file(path: Path) -> dict[str, str]:
    parsed: dict[str, str] = {}
    first_seen_at: dict[str, int] = {}
    contents = path.read_text(encoding="utf-8")

    for line_number, raw_line in logical_lines(contents):
        line = raw_line.lstrip()
        if not line or line.startswith(("#", ";")):
            continue
        if "=" not in line:
            raise EnvironmentFileError(
                f"line {line_number}: invalid environment assignment",
            )

        raw_key, raw_value = line.split("=", 1)
        key = raw_key.strip()
        if not KEY_PATTERN.fullmatch(key):
            raise EnvironmentFileError(
                f"line {line_number}: invalid environment assignment",
            )
        if key in parsed:
            raise EnvironmentFileError(
                f"line {line_number}: duplicate environment key {key} "
                f"(first active assignment on line {first_seen_at[key]})",
            )
        parsed[key] = parse_value(raw_value, line_number)
        first_seen_at[key] = line_number

    return parsed


def main() -> int:
    get_mode = len(sys.argv) >= 2 and sys.argv[1] == "--get"
    if get_mode:
        if len(sys.argv) != 4:
            print(
                "usage: run-with-systemd-env.py --get ENV_FILE KEY",
                file=sys.stderr,
            )
            return 64
        env_path = Path(sys.argv[2])
        requested_key = sys.argv[3]
        if not KEY_PATTERN.fullmatch(requested_key):
            print("invalid environment key", file=sys.stderr)
            return 64
    elif len(sys.argv) < 3:
        print(
            "usage: run-with-systemd-env.py ENV_FILE COMMAND [ARG ...]\n"
            "       run-with-systemd-env.py --get ENV_FILE KEY",
            file=sys.stderr,
        )
        return 64
    else:
        env_path = Path(sys.argv[1])
    try:
        values = parse_environment_file(env_path)
    except (OSError, UnicodeError, EnvironmentFileError) as error:
        print(f"{env_path}: {error}", file=sys.stderr)
        return 65

    if get_mode:
        value = values.get(requested_key)
        if value is None:
            print(f"{env_path}: environment key {requested_key} is missing", file=sys.stderr)
            return 66
        sys.stdout.write(value)
        return 0

    environment = os.environ.copy()
    environment.update(values)
    os.execvpe(sys.argv[2], sys.argv[2:], environment)
    return 70


if __name__ == "__main__":
    raise SystemExit(main())
