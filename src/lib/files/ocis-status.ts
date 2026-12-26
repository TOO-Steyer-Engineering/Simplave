/**
 * Pruefung der Dateiablage fuer die Systemstatus-Seite.
 *
 * Der Aufruf selbst spricht LibreGraph an (`GET /graph/v1.0/me`) -- derselbe
 * Pfad, an dem die Messung die Verwaltungsidentitaet geprueft hat. Was hier
 * zurueckkommt, traegt bewusst weder Token noch Adresse: die Statusseite laeuft
 * im Browser, und Sicherheitsauflage 1 gilt auch fuer diese eine Zeile.
 */

export type OcisStatusLevel = "ok" | "error";

export type OcisProbeResult = {
  reachable: boolean;
  latencyMs: number | null;
};

export type OcisStatusResult = {
  level: OcisStatusLevel;
  summary: string;
  reachable: boolean;
  latencyMs: number | null;
  detail: string;
  checkedAt: string;
};

const GRAPH_ME = "/graph/v1.0/me";
const PROBE_TIMEOUT_MS = 6000;

export async function probeOcisMe(
  base: string,
  token: string,
  deps: { fetch?: typeof fetch; now?: () => number } = {},
): Promise<OcisProbeResult> {
  const fetchImpl = deps.fetch ?? globalThis.fetch;
  const now = deps.now ?? Date.now;
  const trimmed = base.trim().replace(/\/+$/u, "");
  if (trimmed === "" || token.trim() === "") {
    return { reachable: false, latencyMs: null };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  const startedAt = now();
  try {
    const response = await fetchImpl(`${trimmed}${GRAPH_ME}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) return { reachable: false, latencyMs: null };
    return { reachable: true, latencyMs: now() - startedAt };
  } catch {
    return { reachable: false, latencyMs: null };
  } finally {
    clearTimeout(timeout);
  }
}

export function buildOcisStatusResult(input: {
  reachable: boolean;
  latencyMs: number | null;
  checkedAt: string;
  unauthenticated?: boolean;
}): OcisStatusResult {
  if (input.unauthenticated) {
    return {
      level: "error",
      summary: "Nicht angemeldet.",
      reachable: false,
      latencyMs: null,
      detail: "Bitte zuerst anmelden.",
      checkedAt: input.checkedAt,
    };
  }

  if (input.reachable) {
    return {
      level: "ok",
      summary: "Dateiablage erreichbar.",
      reachable: true,
      latencyMs: input.latencyMs,
      detail:
        input.latencyMs != null
          ? `LibreGraph antwortet (${input.latencyMs} ms).`
          : "LibreGraph antwortet.",
      checkedAt: input.checkedAt,
    };
  }

  return {
    level: "error",
    summary: "Dateiablage nicht erreichbar.",
    reachable: false,
    latencyMs: null,
    detail: "Die Prüfung gegen die Dateiablage ist fehlgeschlagen.",
    checkedAt: input.checkedAt,
  };
}
