/**
 * Leichte Tabellenkalkulation: Referenzen, Bereiche und DE/EN-Funktionen.
 * Kein vollständiges Excel — bewusst die Alltagsfunktionen.
 */

export const FORMULA_FUNCTIONS = [
  { id: "SUM", de: "SUMME", en: "SUM" },
  { id: "AVERAGE", de: "MITTELWERT", en: "AVERAGE" },
  { id: "COUNT", de: "ANZAHL", en: "COUNT" },
  { id: "COUNTA", de: "ANZAHL2", en: "COUNTA" },
  { id: "MIN", de: "MIN", en: "MIN" },
  { id: "MAX", de: "MAX", en: "MAX" },
  { id: "IF", de: "WENN", en: "IF" },
  { id: "ROUND", de: "RUNDEN", en: "ROUND" },
  { id: "ABS", de: "ABS", en: "ABS" },
  { id: "PRODUCT", de: "PRODUKT", en: "PRODUCT" },
  { id: "AND", de: "UND", en: "AND" },
  { id: "OR", de: "ODER", en: "OR" },
  { id: "NOT", de: "NICHT", en: "NOT" },
  { id: "IFERROR", de: "WENNFEHLER", en: "IFERROR" },
] as const;

const FN_ALIASES: Record<string, string> = {
  SUM: "SUM",
  SUMME: "SUM",
  AVERAGE: "AVERAGE",
  MITTELWERT: "AVERAGE",
  COUNT: "COUNT",
  ANZAHL: "COUNT",
  COUNTA: "COUNTA",
  ANZAHL2: "COUNTA",
  MIN: "MIN",
  MAX: "MAX",
  IF: "IF",
  WENN: "IF",
  ROUND: "ROUND",
  RUNDEN: "ROUND",
  ABS: "ABS",
  PRODUCT: "PRODUCT",
  PRODUKT: "PRODUCT",
  AND: "AND",
  UND: "AND",
  OR: "OR",
  ODER: "OR",
  NOT: "NOT",
  NICHT: "NOT",
  IFERROR: "IFERROR",
  WENNFEHLER: "IFERROR",
  TRUE: "TRUE",
  WAHR: "TRUE",
  FALSE: "FALSE",
  FALSCH: "FALSE",
};

const TO_EXCEL_FN: Record<string, string> = {
  SUMME: "SUM",
  MITTELWERT: "AVERAGE",
  ANZAHL: "COUNT",
  ANZAHL2: "COUNTA",
  WENN: "IF",
  RUNDEN: "ROUND",
  PRODUKT: "PRODUCT",
  UND: "AND",
  ODER: "OR",
  NICHT: "NOT",
  WENNFEHLER: "IFERROR",
  WAHR: "TRUE",
  FALSCH: "FALSE",
};

export type FormulaErrorCode = "#DIV/0!" | "#WERT!" | "#BEZUG!" | "#NAME?" | "#ZIRKEL!" | "#NV!";

export class FormulaError {
  constructor(readonly code: FormulaErrorCode) {}
  toString() {
    return this.code;
  }
}

type Scalar = number | string | boolean | null;
type Value = Scalar | FormulaError;

type Token =
  | { kind: "num"; value: number }
  | { kind: "str"; value: string }
  | { kind: "ref"; r: number; c: number }
  | { kind: "range"; r1: number; c1: number; r2: number; c2: number }
  | { kind: "ident"; value: string }
  | { kind: "op"; value: string }
  | { kind: "lparen" }
  | { kind: "rparen" }
  | { kind: "sep" };

export function columnLabel(index: number): string {
  let n = index;
  let label = "";
  do {
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return label;
}

export function columnIndex(label: string): number {
  let n = 0;
  for (const ch of label.toUpperCase()) {
    if (ch < "A" || ch > "Z") return -1;
    n = n * 26 + (ch.charCodeAt(0) - 64);
  }
  return n - 1;
}

export function parseCellRef(raw: string): { r: number; c: number } | null {
  const match = raw.trim().toUpperCase().match(/^\$?([A-Z]+)\$?(\d+)$/);
  if (!match) return null;
  const c = columnIndex(match[1] ?? "");
  const r = Number(match[2]) - 1;
  if (c < 0 || r < 0 || !Number.isFinite(r)) return null;
  return { r, c };
}

export function cellAddress(r: number, c: number): string {
  return `${columnLabel(c)}${r + 1}`;
}

export function isFormula(value: string): boolean {
  return value.trimStart().startsWith("=");
}

export function toExcelFormula(raw: string): string {
  const trimmed = raw.trim();
  const body = trimmed.startsWith("=") ? trimmed.slice(1) : trimmed;
  return body.replace(/[A-ZÄÖÜß]+/gi, (name) => TO_EXCEL_FN[name.toUpperCase()] ?? name);
}

export function formatFormulaResult(value: Value, decimalComma = true): string {
  if (value instanceof FormulaError) return value.code;
  if (value === null) return "";
  if (typeof value === "boolean") return value ? (decimalComma ? "WAHR" : "TRUE") : decimalComma ? "FALSCH" : "FALSE";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return new FormulaError("#WERT!").code;
    if (Number.isInteger(value)) return String(value);
    const text = String(Math.round(value * 1e10) / 1e10);
    return decimalComma ? text.replace(".", ",") : text;
  }
  return value;
}

export function evaluateCellDisplay(
  rows: string[][],
  r: number,
  c: number,
  options?: { decimalComma?: boolean },
): string {
  const decimalComma = options?.decimalComma ?? true;
  const raw = rows[r]?.[c] ?? "";
  if (!isFormula(raw)) return raw;
  const ctx: EvalCtx = { rows, visiting: new Set(), cache: new Map(), decimalComma };
  return formatFormulaResult(evaluateRaw(raw, ctx), decimalComma);
}

export function evaluateSheetDisplay(rows: string[][], options?: { decimalComma?: boolean }): string[][] {
  return rows.map((row, r) => row.map((_, c) => evaluateCellDisplay(rows, r, c, options)));
}

export function suggestAutoSum(rows: string[][], r: number, c: number, locale = "de"): string {
  const fn = locale.startsWith("de") ? "SUMME" : "SUM";
  let start = r - 1;
  while (start >= 0 && isBlank(rows[start]?.[c] ?? "")) start -= 1;
  let end = start;
  while (end >= 0 && isNumericLike(rows, end, c)) end -= 1;
  const from = end + 1;
  if (from < 0 || start < 0 || from > start) {
    return `=${fn}()`;
  }
  const a = cellAddress(from, c);
  const b = cellAddress(start, c);
  return a === b ? `=${fn}(${a})` : `=${fn}(${a}:${b})`;
}

function isBlank(value: string): boolean {
  return value.trim() === "";
}

function isNumericLike(rows: string[][], r: number, c: number): boolean {
  const raw = rows[r]?.[c] ?? "";
  if (isBlank(raw)) return false;
  if (isFormula(raw)) return true;
  return parseLocaleNumber(raw, true) != null || parseLocaleNumber(raw, false) != null;
}

type EvalCtx = {
  rows: string[][];
  visiting: Set<string>;
  cache: Map<string, Value>;
  decimalComma: boolean;
};

function evaluateRaw(raw: string, ctx: EvalCtx): Value {
  const formula = raw.trimStart().startsWith("=") ? raw.trimStart().slice(1) : raw;
  try {
    const tokens = tokenize(formula, ctx.decimalComma);
    const parser = new Parser(tokens, ctx);
    const value = parser.parseExpression();
    parser.expectEnd();
    return value;
  } catch (error) {
    if (error instanceof FormulaError) return error;
    return new FormulaError("#WERT!");
  }
}

function cellKey(r: number, c: number): string {
  return `${r}:${c}`;
}

function readCell(ctx: EvalCtx, r: number, c: number): Value {
  if (r < 0 || c < 0) return new FormulaError("#BEZUG!");
  const key = cellKey(r, c);
  const cached = ctx.cache.get(key);
  if (cached !== undefined) return cached;
  if (ctx.visiting.has(key)) return new FormulaError("#ZIRKEL!");
  const raw = ctx.rows[r]?.[c] ?? "";
  if (isBlank(raw)) {
    ctx.cache.set(key, null);
    return null;
  }
  if (!isFormula(raw)) {
    const num = parseLocaleNumber(raw, ctx.decimalComma) ?? parseLocaleNumber(raw, !ctx.decimalComma);
    const value: Value = num != null ? num : raw;
    ctx.cache.set(key, value);
    return value;
  }
  ctx.visiting.add(key);
  const value = evaluateRaw(raw, ctx);
  ctx.visiting.delete(key);
  ctx.cache.set(key, value);
  return value;
}

function parseLocaleNumber(raw: string, decimalComma: boolean): number | null {
  const text = raw.trim();
  if (!text || /[a-zA-ZÄÖÜäöü]/.test(text)) return null;
  const normalized = decimalComma
    ? text.replace(/\s/g, "").replace(/\./g, "").replace(",", ".")
    : text.replace(/\s/g, "").replace(/,/g, "");
  if (!/^[+-]?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

function tokenize(input: string, decimalComma: boolean): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const s = input;
  while (i < s.length) {
    const ch = s[i]!;
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === '"') {
      let text = "";
      i += 1;
      while (i < s.length) {
        if (s[i] === '"' && s[i + 1] === '"') {
          text += '"';
          i += 2;
          continue;
        }
        if (s[i] === '"') {
          i += 1;
          break;
        }
        text += s[i];
        i += 1;
      }
      tokens.push({ kind: "str", value: text });
      continue;
    }
    if (ch === "(") {
      tokens.push({ kind: "lparen" });
      i += 1;
      continue;
    }
    if (ch === ")") {
      tokens.push({ kind: "rparen" });
      i += 1;
      continue;
    }
    if (ch === ";" || (ch === "," && !decimalComma)) {
      tokens.push({ kind: "sep" });
      i += 1;
      continue;
    }
    if (ch === "," && decimalComma) {
      tokens.push({ kind: "sep" });
      i += 1;
      continue;
    }
    if (ch === "<") {
      if (s[i + 1] === "=" || s[i + 1] === ">") {
        tokens.push({ kind: "op", value: ch + s[i + 1] });
        i += 2;
      } else {
        tokens.push({ kind: "op", value: "<" });
        i += 1;
      }
      continue;
    }
    if (ch === ">") {
      if (s[i + 1] === "=") {
        tokens.push({ kind: "op", value: ">=" });
        i += 2;
      } else {
        tokens.push({ kind: "op", value: ">" });
        i += 1;
      }
      continue;
    }
    if (ch === "=") {
      tokens.push({ kind: "op", value: "=" });
      i += 1;
      continue;
    }
    if ("+-*/^&".includes(ch)) {
      tokens.push({ kind: "op", value: ch });
      i += 1;
      continue;
    }
    if (ch === "%") {
      tokens.push({ kind: "op", value: "%" });
      i += 1;
      continue;
    }
    if (/\d/.test(ch)) {
      let raw = ch;
      i += 1;
      while (i < s.length && /\d/.test(s[i]!)) {
        raw += s[i];
        i += 1;
      }
      const dec = decimalComma ? "," : ".";
      const alt = decimalComma ? "." : ",";
      if (s[i] === dec && /\d/.test(s[i + 1] ?? "")) {
        raw += ".";
        i += 1;
        while (i < s.length && /\d/.test(s[i]!)) {
          raw += s[i];
          i += 1;
        }
      } else if (s[i] === alt && /\d/.test(s[i + 1] ?? "") && !decimalComma) {
        // EN: 1,000 thousands — skip grouping by ignoring comma digits? treat as sep instead
      } else if (s[i] === "." && decimalComma && /\d/.test(s[i + 1] ?? "")) {
        raw += ".";
        i += 1;
        while (i < s.length && /\d/.test(s[i]!)) {
          raw += s[i];
          i += 1;
        }
      }
      tokens.push({ kind: "num", value: Number(raw) });
      continue;
    }
    if (/[A-Za-zÄÖÜäöü_]/.test(ch)) {
      let raw = ch;
      i += 1;
      while (i < s.length && /[A-Za-zÄÖÜäöü0-9_$]/.test(s[i]!)) {
        raw += s[i];
        i += 1;
      }
      const ref = parseCellRef(raw);
      if (ref && s[i] === ":") {
        i += 1;
        let other = "";
        if (s[i] === "$") {
          other += s[i];
          i += 1;
        }
        while (i < s.length && /[A-Za-z$0-9]/.test(s[i]!)) {
          other += s[i];
          i += 1;
        }
        const end = parseCellRef(other);
        if (!end) throw new FormulaError("#BEZUG!");
        tokens.push({
          kind: "range",
          r1: Math.min(ref.r, end.r),
          c1: Math.min(ref.c, end.c),
          r2: Math.max(ref.r, end.r),
          c2: Math.max(ref.c, end.c),
        });
        continue;
      }
      if (ref && s[i] !== "(") {
        tokens.push({ kind: "ref", r: ref.r, c: ref.c });
        continue;
      }
      tokens.push({ kind: "ident", value: raw.replace(/\$/g, "").toUpperCase() });
      continue;
    }
    if (ch === "$") {
      let raw = "$";
      i += 1;
      while (i < s.length && /[A-Za-z$0-9]/.test(s[i]!)) {
        raw += s[i];
        i += 1;
      }
      if (s[i] === ":") {
        i += 1;
        let other = "";
        while (i < s.length && /[A-Za-z$0-9]/.test(s[i]!)) {
          other += s[i];
          i += 1;
        }
        const start = parseCellRef(raw);
        const end = parseCellRef(other);
        if (!start || !end) throw new FormulaError("#BEZUG!");
        tokens.push({
          kind: "range",
          r1: Math.min(start.r, end.r),
          c1: Math.min(start.c, end.c),
          r2: Math.max(start.r, end.r),
          c2: Math.max(start.c, end.c),
        });
        continue;
      }
      const ref = parseCellRef(raw);
      if (!ref) throw new FormulaError("#BEZUG!");
      tokens.push({ kind: "ref", r: ref.r, c: ref.c });
      continue;
    }
    throw new FormulaError("#WERT!");
  }
  return tokens;
}

class Parser {
  private i = 0;
  constructor(
    private readonly tokens: Token[],
    private readonly ctx: EvalCtx,
  ) {}

  expectEnd() {
    if (this.i < this.tokens.length) throw new FormulaError("#WERT!");
  }

  parseExpression(): Value {
    return this.parseCompare();
  }

  private peek(): Token | undefined {
    return this.tokens[this.i];
  }

  private eat(): Token {
    const token = this.tokens[this.i];
    if (!token) throw new FormulaError("#WERT!");
    this.i += 1;
    return token;
  }

  /** Das Zeichen des nächsten Operators, sonst undefined. */
  private peekOp(): string | undefined {
    const token = this.peek();
    return token?.kind === "op" ? token.value : undefined;
  }

  private parseCompare(): Value {
    const left = this.parseConcat();
    const op = this.peekOp();
    if (op !== undefined && ["=", "<>", "<", ">", "<=", ">="].includes(op)) {
      this.eat();
      const right = this.parseConcat();
      return compareValues(left, right, op);
    }
    return left;
  }

  private parseConcat(): Value {
    let left = this.parseAdd();
    while (this.peekOp() === "&") {
      this.eat();
      const right = this.parseAdd();
      if (left instanceof FormulaError) return left;
      if (right instanceof FormulaError) return right;
      left = `${scalarText(left)}${scalarText(right)}`;
    }
    return left;
  }

  private parseAdd(): Value {
    let left = this.parseMul();
    for (let op = this.peekOp(); op === "+" || op === "-"; op = this.peekOp()) {
      this.eat();
      const right = this.parseMul();
      left = numericOp(left, right, op === "+" ? (a, b) => a + b : (a, b) => a - b);
    }
    return left;
  }

  private parseMul(): Value {
    let left = this.parsePower();
    for (let op = this.peekOp(); op === "*" || op === "/"; op = this.peekOp()) {
      this.eat();
      const right = this.parsePower();
      if (op === "/") {
        const denom = toNumber(right);
        if (denom instanceof FormulaError) return denom;
        if (denom === 0) return new FormulaError("#DIV/0!");
        left = numericOp(left, right, (a, b) => a / b);
      } else {
        left = numericOp(left, right, (a, b) => a * b);
      }
    }
    return left;
  }

  private parsePower(): Value {
    let left = this.parseUnary();
    if (this.peekOp() === "^") {
      this.eat();
      const right = this.parsePower();
      left = numericOp(left, right, (a, b) => a ** b);
    }
    return left;
  }

  private parseUnary(): Value {
    if (this.peekOp() === "+") {
      this.eat();
      return this.parseUnary();
    }
    if (this.peekOp() === "-") {
      this.eat();
      const value = this.parseUnary();
      return numericOp(0, value, (a, b) => a - b);
    }
    const value = this.parsePrimary();
    if (this.peekOp() === "%") {
      this.eat();
      return numericOp(value, 100, (a, b) => a / b);
    }
    return value;
  }

  private parsePrimary(): Value {
    const token = this.peek();
    if (!token) throw new FormulaError("#WERT!");
    if (token.kind === "num") {
      this.eat();
      return token.value;
    }
    if (token.kind === "str") {
      this.eat();
      return token.value;
    }
    if (token.kind === "ref") {
      this.eat();
      return readCell(this.ctx, token.r, token.c);
    }
    if (token.kind === "range") {
      throw new FormulaError("#WERT!");
    }
    if (token.kind === "ident") {
      this.eat();
      const name = FN_ALIASES[token.value] ?? token.value;
      if (name === "TRUE") return true;
      if (name === "FALSE") return false;
      if (this.peek()?.kind !== "lparen") throw new FormulaError("#NAME?");
      this.eat();
      const args = this.parseArgs();
      return callFunction(name, args, this.ctx);
    }
    if (token.kind === "lparen") {
      this.eat();
      const value = this.parseExpression();
      if (this.peek()?.kind !== "rparen") throw new FormulaError("#WERT!");
      this.eat();
      return value;
    }
    throw new FormulaError("#WERT!");
  }

  private parseArgs(): Value[][] {
    const args: Value[][] = [];
    if (this.peek()?.kind === "rparen") {
      this.eat();
      return args;
    }
    args.push(this.parseArg());
    while (this.peek()?.kind === "sep") {
      this.eat();
      args.push(this.parseArg());
    }
    if (this.peek()?.kind !== "rparen") throw new FormulaError("#WERT!");
    this.eat();
    return args;
  }

  private parseArg(): Value[] {
    const token = this.peek();
    if (token?.kind === "range") {
      this.eat();
      const values: Value[] = [];
      for (let r = token.r1; r <= token.r2; r += 1) {
        for (let c = token.c1; c <= token.c2; c += 1) {
          values.push(readCell(this.ctx, r, c));
        }
      }
      return values;
    }
    return [this.parseExpression()];
  }
}

function flatten(args: Value[][]): Value[] {
  return args.flat();
}

function callFunction(name: string, args: Value[][], _ctx: EvalCtx): Value {
  const values = flatten(args);
  const firstError = values.find((v) => v instanceof FormulaError);
  if (name !== "IFERROR" && name !== "IF" && firstError instanceof FormulaError) return firstError;

  switch (name) {
    case "SUM":
      return reduceNumbers(values, 0, (a, b) => a + b, true);
    case "PRODUCT":
      return reduceNumbers(values, 1, (a, b) => a * b, true);
    case "AVERAGE": {
      const nums = numbersOf(values, true);
      if (nums.length === 0) return new FormulaError("#DIV/0!");
      return nums.reduce((a, b) => a + b, 0) / nums.length;
    }
    case "COUNT":
      return numbersOf(values, true).length;
    case "COUNTA":
      return values.filter((v) => v !== null && v !== "").length;
    case "MIN": {
      const nums = numbersOf(values, true);
      if (nums.length === 0) return new FormulaError("#WERT!");
      return Math.min(...nums);
    }
    case "MAX": {
      const nums = numbersOf(values, true);
      if (nums.length === 0) return new FormulaError("#WERT!");
      return Math.max(...nums);
    }
    case "ABS": {
      const n = toNumber(values[0] ?? null);
      return n instanceof FormulaError ? n : Math.abs(n);
    }
    case "ROUND": {
      const n = toNumber(values[0] ?? null);
      const digits = toNumber(values[1] ?? 0);
      if (n instanceof FormulaError) return n;
      if (digits instanceof FormulaError) return digits;
      const f = 10 ** Math.round(digits);
      return Math.round(n * f) / f;
    }
    case "IF": {
      const cond = args[0]?.[0];
      if (cond instanceof FormulaError) return cond;
      return isTruthy(cond) ? (args[1]?.[0] ?? true) : (args[2]?.[0] ?? false);
    }
    case "IFERROR": {
      const value = args[0]?.[0] ?? null;
      return value instanceof FormulaError ? (args[1]?.[0] ?? "") : value;
    }
    case "AND":
      return values.every((v) => !(v instanceof FormulaError) && isTruthy(v));
    case "OR":
      return values.some((v) => !(v instanceof FormulaError) && isTruthy(v));
    case "NOT":
      if (values[0] instanceof FormulaError) return values[0];
      return !isTruthy(values[0] ?? null);
    default:
      return new FormulaError("#NAME?");
  }
}

function numbersOf(values: Value[], skipText: boolean): number[] {
  const out: number[] = [];
  for (const value of values) {
    if (value instanceof FormulaError || value === null || value === "") continue;
    const n = toNumber(value);
    if (n instanceof FormulaError) {
      if (!skipText) return [];
      continue;
    }
    out.push(n);
  }
  return out;
}

function reduceNumbers(
  values: Value[],
  start: number,
  op: (a: number, b: number) => number,
  skipText: boolean,
): Value {
  let acc = start;
  for (const value of values) {
    if (value instanceof FormulaError) return value;
    if (value === null || value === "") continue;
    const n = toNumber(value);
    if (n instanceof FormulaError) {
      if (skipText) continue;
      return n;
    }
    acc = op(acc, n);
  }
  return acc;
}

function toNumber(value: Value): number | FormulaError {
  if (value instanceof FormulaError) return value;
  if (value === null || value === "") return 0;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "number") return value;
  const n = parseLocaleNumber(value, true) ?? parseLocaleNumber(value, false);
  return n == null ? new FormulaError("#WERT!") : n;
}

function scalarText(value: Scalar): string {
  if (value === null) return "";
  if (typeof value === "boolean") return value ? "WAHR" : "FALSCH";
  return String(value);
}

function isTruthy(value: Value): boolean {
  if (value instanceof FormulaError || value === null || value === false || value === "" || value === 0) return false;
  return true;
}

function numericOp(left: Value, right: Value, op: (a: number, b: number) => number): Value {
  const a = toNumber(left);
  const b = toNumber(right);
  if (a instanceof FormulaError) return a;
  if (b instanceof FormulaError) return b;
  const result = op(a, b);
  return Number.isFinite(result) ? result : new FormulaError("#WERT!");
}

function compareValues(left: Value, right: Value, op: string): Value {
  if (left instanceof FormulaError) return left;
  if (right instanceof FormulaError) return right;
  const ln = typeof left === "number" || typeof left === "boolean" ? toNumber(left) : null;
  const rn = typeof right === "number" || typeof right === "boolean" ? toNumber(right) : null;
  let cmp: number;
  if (typeof ln === "number" && typeof rn === "number") cmp = ln - rn;
  else cmp = String(left ?? "").localeCompare(String(right ?? ""), "de");
  switch (op) {
    case "=":
      return cmp === 0;
    case "<>":
      return cmp !== 0;
    case "<":
      return cmp < 0;
    case ">":
      return cmp > 0;
    case "<=":
      return cmp <= 0;
    case ">=":
      return cmp >= 0;
    default:
      return new FormulaError("#WERT!");
  }
}
