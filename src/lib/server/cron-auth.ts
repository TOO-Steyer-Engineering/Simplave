import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    timingSafeEqual(bufA, bufA);
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

/**
 * Cron-/Worker-Routen: in Production ist CRON_SECRET Pflicht.
 * Lokal ohne Secret weiterhin offen (Simulation). Mit Secret immer Bearer-Check.
 * Gibt bei Fehler eine Response zurück, sonst null.
 */
export function authorizeCronRequest(request: NextRequest): NextResponse | null {
  const secret = process.env.CRON_SECRET?.trim() ?? "";
  const isProd = process.env.NODE_ENV === "production";

  if (isProd && !secret) {
    return NextResponse.json(
      { error: "misconfigured", message: "CRON_SECRET is required in production" },
      { status: 503 },
    );
  }

  if (!secret) return null;

  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/iu, "").trim() ?? "";
  if (!token || !timingSafeStringEqual(token, secret)) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Invalid or missing CRON_SECRET" },
      { status: 401 },
    );
  }

  return null;
}
