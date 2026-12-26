#!/usr/bin/env python3
from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Tuple, Optional

PROJECT_ROOT = Path(__file__).resolve().parents[1]

CODE_DIRS = [
  PROJECT_ROOT / "src" / "app",
  PROJECT_ROOT / "src" / "lib",
  PROJECT_ROOT / "src" / "components",
]

MESSAGES_DIR = PROJECT_ROOT / "src" / "i18n" / "messages"
LANGS = ["de", "en", "es", "it", "nl", "ru", "pl", "fr"]

# --- Extract used keys from code ---------------------------------------------------------

# Matches t("a.b.c") or t('a.b.c')
T_CALL_RX = re.compile(r"\bt\s*\(\s*(?P<q>[\"'])(?P<key>[^\"']+?)(?P=q)\s*\)")

def iter_code_files() -> List[Path]:
  files: List[Path] = []
  for d in CODE_DIRS:
    if not d.exists():
      continue
    for p in d.rglob("*"):
      if not p.is_file():
        continue
      if p.suffix not in (".ts", ".tsx", ".js", ".jsx"):
        continue
      parts = {x.lower() for x in p.parts}
      if "node_modules" in parts or ".next" in parts or "dist" in parts or "build" in parts:
        continue
      files.append(p)
  return files

def extract_used_keys() -> Tuple[List[str], Dict[str, List[str]]]:
  used: List[str] = []
  per_file: Dict[str, List[str]] = {}
  for p in iter_code_files():
    try:
      s = p.read_text(encoding="utf-8")
    except Exception:
      continue
    keys = [m.group("key").strip() for m in T_CALL_RX.finditer(s)]
    if keys:
      used.extend(keys)
      per_file[str(p.relative_to(PROJECT_ROOT))] = keys

  seen = set()
  uniq: List[str] = []
  for k in used:
    if k in seen:
      continue
    seen.add(k)
    uniq.append(k)
  return uniq, per_file

# --- Minimal TS object parser ------------------------------------------------------------

@dataclass
class Tok:
  kind: str
  value: str
  pos: int

def _strip_ts_preamble(src: str) -> str:
  src = re.sub(r"/\*[\s\S]*?\*/", "", src)
  src = re.sub(r"//[^\n]*", "", src)
  src = src.strip()
  # trailing ; export default <name>; (re-export) - do first to avoid ^ matching it
  src = re.sub(r"\s*;?\s*export\s+default\s+\w+\s*;?\s*$", "", src)
  # export default { ... } form
  src = re.sub(r"^\s*export\s+default\s+", "", src.strip())
  # (export )?const <name> = { ... } form
  src = re.sub(r"^(?:export\s+)?const\s+\w+\s*=\s*", "", src.strip())
  src = re.sub(r"\s+as\s+const\s*;?\s*$", "", src.strip())
  src = re.sub(r";\s*$", "", src.strip())
  return src.strip()

STRING_RX = re.compile(r"(?P<q>['\"])(?P<body>(?:\\.|(?!\1).)*)\1", re.DOTALL)
IDENT_RX = re.compile(r"[A-Za-z_$][A-Za-z0-9_$]*")
NUM_RX = re.compile(r"-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?")

def tokenize(src: str) -> List[Tok]:
  toks: List[Tok] = []
  i = 0
  n = len(src)

  while i < n:
    ch = src[i]
    if ch.isspace():
      i += 1
      continue

    if ch in "{}[]:,":
      toks.append(Tok(kind=ch, value=ch, pos=i))
      i += 1
      continue

    if ch in ("'", '"'):
      m = STRING_RX.match(src, i)
      if not m:
        raise ValueError(f"Unterminated string at pos {i}")
      body = m.group("body")
      body = bytes(body, "utf-8").decode("unicode_escape")
      toks.append(Tok(kind="str", value=body, pos=i))
      i = m.end()
      continue

    if src.startswith("true", i):
      toks.append(Tok(kind="bool", value="true", pos=i)); i += 4; continue
    if src.startswith("false", i):
      toks.append(Tok(kind="bool", value="false", pos=i)); i += 5; continue
    if src.startswith("null", i):
      toks.append(Tok(kind="null", value="null", pos=i)); i += 4; continue

    mnum = NUM_RX.match(src, i)
    if mnum:
      toks.append(Tok(kind="num", value=mnum.group(0), pos=i))
      i = mnum.end()
      continue

    mid = IDENT_RX.match(src, i)
    if mid:
      toks.append(Tok(kind="id", value=mid.group(0), pos=i))
      i = mid.end()
      continue

    raise ValueError(f"Unexpected token at pos {i}: {src[i:i+30]!r}")

  return toks

class Parser:
  def __init__(self, toks: List[Tok]) -> None:
    self.toks = toks
    self.i = 0

  def peek(self) -> Optional[Tok]:
    return self.toks[self.i] if self.i < len(self.toks) else None

  def eat(self, kind: str) -> Tok:
    t = self.peek()
    if not t or t.kind != kind:
      raise ValueError(f"Expected {kind} at token {self.i}, got {t.kind if t else 'EOF'}")
    self.i += 1
    return t

  def parse_value(self) -> Any:
    t = self.peek()
    if not t:
      raise ValueError("Unexpected EOF")
    if t.kind == "{":
      return self.parse_object()
    if t.kind == "[":
      return self.parse_array()
    if t.kind == "str":
      self.i += 1
      return t.value
    if t.kind == "num":
      self.i += 1
      return float(t.value) if "." in t.value else int(t.value)
    if t.kind == "bool":
      self.i += 1
      return t.value == "true"
    if t.kind == "null":
      self.i += 1
      return None
    if t.kind == "id":
      self.i += 1
      return t.value
    raise ValueError(f"Unexpected token kind in value: {t.kind}")

  def parse_key(self) -> str:
    t = self.peek()
    if not t:
      raise ValueError("Unexpected EOF while parsing key")
    if t.kind == "str":
      self.i += 1
      return t.value
    if t.kind == "id":
      self.i += 1
      return t.value
    raise ValueError(f"Invalid object key token: {t.kind}")

  def parse_object(self) -> Dict[str, Any]:
    obj: Dict[str, Any] = {}
    self.eat("{")
    while True:
      t = self.peek()
      if not t:
        raise ValueError("Unexpected EOF in object")
      if t.kind == "}":
        self.eat("}")
        break
      key = self.parse_key()
      self.eat(":")
      val = self.parse_value()
      obj[key] = val
      t = self.peek()
      if t and t.kind == ",":
        self.eat(",")
        continue
      if t and t.kind == "}":
        continue
      if not t:
        raise ValueError("Unexpected EOF after object entry")
      raise ValueError(f"Expected ',' or '}}' in object, got {t.kind}")
    return obj

  def parse_array(self) -> List[Any]:
    arr: List[Any] = []
    self.eat("[")
    while True:
      t = self.peek()
      if not t:
        raise ValueError("Unexpected EOF in array")
      if t.kind == "]":
        self.eat("]")
        break
      arr.append(self.parse_value())
      t = self.peek()
      if t and t.kind == ",":
        self.eat(",")
        continue
      if t and t.kind == "]":
        continue
      raise ValueError(f"Expected ',' or ']' in array, got {t.kind if t else 'EOF'}")
    return arr

def parse_ts_message_object(ts_file: Path) -> Dict[str, Any]:
  raw = ts_file.read_text(encoding="utf-8")
  body = _strip_ts_preamble(raw)
  toks = tokenize(body)
  p = Parser(toks)
  val = p.parse_value()
  if not isinstance(val, dict):
    raise ValueError(f"Top-level export is not an object in {ts_file}")
  return val

def has_key_path(obj: Dict[str, Any], dotted: str) -> bool:
  parts = dotted.split(".")
  cur: Any = obj
  for part in parts:
    if not isinstance(cur, dict):
      return False
    if part not in cur:
      return False
    cur = cur[part]
  return True

def main() -> int:
  used_keys, _per_file = extract_used_keys()
  if not used_keys:
    print("No t(\"...\")/t('...') keys found in code. Nothing to audit.")
    return 0

  missing_any = False

  for lang in LANGS:
    f = MESSAGES_DIR / f"{lang}.ts"
    if not f.exists():
      print(f"{lang}: messages file missing: {f}")
      missing_any = True
      continue

    try:
      msg_obj = parse_ts_message_object(f)
    except Exception as e:
      print(f"{lang}: FAILED to parse messages: {f}")
      print(f"  error: {e}")
      missing_any = True
      continue

    missing = [k for k in used_keys if not has_key_path(msg_obj, k)]
    if missing:
      missing_any = True
      print(f"{lang}: missing keys ({len(missing)}):")
      for k in missing:
        print(f"  - {k}")
      print()

  if missing_any:
    print("RESULT: missing keys found")
    return 1

  print("RESULT: all used keys exist in all languages")
  return 0

if __name__ == "__main__":
  raise SystemExit(main())
