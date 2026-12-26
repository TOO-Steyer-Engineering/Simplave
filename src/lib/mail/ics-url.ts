import { isIP } from "node:net";
import { lookup } from "node:dns/promises";

function ipv4Blocked(host: string): boolean {
  const parts = host.split(".").map((part) => Number(part));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

function ipv6Blocked(host: string): boolean {
  const normalized = host.toLowerCase();
  if (normalized === "::1" || normalized === "::") return true;
  if (normalized.startsWith("fe80:") || normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
  if (normalized.startsWith("::ffff:")) {
    return ipv4Blocked(normalized.slice("::ffff:".length));
  }
  return false;
}

export function isBlockedCalendarHost(host: string): boolean {
  const bare = host.replace(/^\[|\]$/g, "").toLowerCase();
  if (!bare || bare === "localhost" || bare.endsWith(".localhost") || bare.endsWith(".local")) return true;
  if (isIP(bare) === 4) return ipv4Blocked(bare);
  if (isIP(bare) === 6) return ipv6Blocked(bare);
  return false;
}

/** http(s) only, no private or loopback targets (including DNS answers). */
export async function assertPublicCalendarUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error("invalid_url");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("invalid_url");
  if (url.username || url.password) throw new Error("invalid_url");
  if (isBlockedCalendarHost(url.hostname)) throw new Error("blocked_url");
  if (isIP(url.hostname.replace(/^\[|\]$/g, ""))) return url;
  const records = await lookup(url.hostname, { all: true });
  if (records.length === 0 || records.some((record) => isBlockedCalendarHost(record.address))) {
    throw new Error("blocked_url");
  }
  return url;
}
