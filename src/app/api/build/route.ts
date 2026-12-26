import { readFileSync } from "node:fs";
import path from "node:path";

import { EMPTY_BUILD_STAMP, parseBuildStamp } from "@/lib/build-stamp";

export const dynamic = "force-dynamic";

/** Öffentlicher Build-Stempel der laufenden Instanz. Keine Anmeldung. */
export function GET() {
  let stamp = EMPTY_BUILD_STAMP;
  try {
    const raw = readFileSync(path.join(process.cwd(), "build-stamp.json"), "utf8");
    stamp = parseBuildStamp(raw);
  } catch {
    stamp = EMPTY_BUILD_STAMP;
  }
  return Response.json(stamp, {
    headers: { "cache-control": "no-store" },
  });
}
