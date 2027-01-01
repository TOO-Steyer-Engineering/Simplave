import { McpToolError } from "./tool-types";

type Args = Record<string, unknown>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

export function optString(args: Args, key: string, max = 2000): string | null {
  const value = args[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") throw new McpToolError(`${key} must be a string`);
  const trimmed = value.trim();
  if (trimmed.length > max) throw new McpToolError(`${key} is too long (max ${max})`);
  return trimmed || null;
}

export function reqString(args: Args, key: string, max = 2000): string {
  const value = optString(args, key, max);
  if (!value) throw new McpToolError(`${key} is required`);
  return value;
}

export function optUuid(args: Args, key: string): string | null {
  const value = optString(args, key, 64);
  if (value && !UUID.test(value)) throw new McpToolError(`${key} must be a UUID`);
  return value;
}

export function reqUuid(args: Args, key: string): string {
  const value = optUuid(args, key);
  if (!value) throw new McpToolError(`${key} is required`);
  return value;
}

export function optInt(args: Args, key: string, min: number, max: number): number | null {
  const value = args[key];
  if (value === undefined || value === null) return null;
  const n = typeof value === "string" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isInteger(n) || n < min || n > max) {
    throw new McpToolError(`${key} must be an integer between ${min} and ${max}`);
  }
  return n;
}

export function reqInt(args: Args, key: string, min: number, max: number): number {
  const value = optInt(args, key, min, max);
  if (value === null) throw new McpToolError(`${key} is required`);
  return value;
}

export function optNumber(args: Args, key: string): number | null {
  const value = args[key];
  if (value === undefined || value === null) return null;
  const n = typeof value === "string" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isFinite(n)) throw new McpToolError(`${key} must be a number`);
  return n;
}

export function optBool(args: Args, key: string): boolean | null {
  const value = args[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== "boolean") throw new McpToolError(`${key} must be true or false`);
  return value;
}

export function optDate(args: Args, key: string): string | null {
  const value = optString(args, key, 10);
  if (value && !/^\d{4}-\d{2}-\d{2}$/u.test(value)) throw new McpToolError(`${key} must be YYYY-MM-DD`);
  return value;
}

export function reqArray(args: Args, key: string, max: number): unknown[] {
  const value = args[key];
  if (!Array.isArray(value) || value.length === 0) throw new McpToolError(`${key} must be a non-empty array`);
  if (value.length > max) throw new McpToolError(`${key} has too many entries (max ${max})`);
  return value;
}

/** Schreibende Schritte ohne Rückweg verlangen die ausdrückliche Bestätigung im Chat. */
export function requireConfirmed(args: Args, what: string): void {
  if (args.confirmed !== true) {
    throw new McpToolError(
      `${what} cannot be undone. Show the user what will happen, ask for explicit approval, then call again with confirmed: true.`,
    );
  }
}

export function clampLimit(args: Args, fallback = 25, max = 100): number {
  return optInt(args, "limit", 1, max) ?? fallback;
}
