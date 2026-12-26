import { timingSafeEqual } from "node:crypto";

import { getRuntimeMailServiceConfig } from "@/lib/database/runtime.server";

function tokensMatch(expected: string, actual: string): boolean {
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(actual, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Prueft Authorization: Bearer gegen Runtime-Mail-Service-Token.
 * Leerer/fehlender Config-Token oder null-Header → false.
 */
export async function mailServiceBearerOk(header: string | null): Promise<boolean> {
  if (!header) return false;

  const match = header.match(/^Bearer\s+(.+)$/iu);
  if (!match) return false;

  const token = match[1].trim();
  if (!token) return false;

  const config = await getRuntimeMailServiceConfig();
  const expected = config?.serviceToken?.trim() ?? "";
  if (!expected) return false;

  return tokensMatch(expected, token);
}
