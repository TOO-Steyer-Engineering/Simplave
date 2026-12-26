#!/usr/bin/env python3
"""Render LiveKit runtime YAML without persisting the API secret."""

from __future__ import annotations

import json
import os
import re
import sys
import tempfile
from pathlib import Path

WEBHOOK_URL_PATTERN = re.compile(r"^https://([a-z0-9-]+(?:\.[a-z0-9-]+)+)/api/livekit/webhook$")
DOMAIN_TOKEN = "__SIMPLAVE_DOMAIN__"
API_KEY_PATTERN = re.compile(r"^[A-Za-z0-9_-]{1,128}$")
TOP_LEVEL_WEBHOOK_PATTERN = re.compile(r"(?m)^webhook\s*:")


def fail(message: str) -> int:
    print(f"render-livekit-runtime-config: {message}", file=sys.stderr)
    return 65


def main() -> int:
    if len(sys.argv) != 5:
        print(
            "usage: render-livekit-runtime-config.py SOURCE OUTPUT API_KEY WEBHOOK_URL",
            file=sys.stderr,
        )
        return 64

    source_path = Path(sys.argv[1])
    output_path = Path(sys.argv[2])
    api_key = sys.argv[3]
    webhook_url = sys.argv[4]

    if not API_KEY_PATTERN.fullmatch(api_key):
        return fail("invalid API key identifier")
    webhook_match = WEBHOOK_URL_PATTERN.fullmatch(webhook_url)
    if not webhook_match:
        return fail("invalid webhook URL")
    domain = webhook_match.group(1)

    try:
        source = source_path.read_text(encoding="utf-8")
    except (OSError, UnicodeError):
        return fail("static source config is unreadable")
    if TOP_LEVEL_WEBHOOK_PATTERN.search(source):
        return fail("static source config must not define webhook")

    rendered = (
        source.replace(DOMAIN_TOKEN, domain).rstrip()
        + "\nwebhook:\n"
        + f"  api_key: {json.dumps(api_key)}\n"
        + "  urls:\n"
        + f"    - {json.dumps(webhook_url)}\n"
    )

    output_path.parent.mkdir(parents=True, exist_ok=True)
    temporary_path: str | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            dir=output_path.parent,
            prefix=f".{output_path.name}.",
            delete=False,
        ) as handle:
            temporary_path = handle.name
            handle.write(rendered)
            handle.flush()
            os.fsync(handle.fileno())
        os.chmod(temporary_path, 0o600)
        os.replace(temporary_path, output_path)
        temporary_path = None
    except OSError:
        return fail("could not install runtime config")
    finally:
        if temporary_path is not None:
            try:
                os.unlink(temporary_path)
            except FileNotFoundError:
                pass

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
