// Kein `server-only`-Guard: dieses Modul wird auch vom Custom-Server (server.ts,
// via tsx) außerhalb der Next-Bundling-Pipeline geladen. Es importiert
// ausschließlich Node-/Docker-/Runtime-APIs und ist damit inhärent serverseitig.
import { getRuntimeN8nConfig, getRuntimeNodeRedConfig } from "@/lib/database/runtime.server";
import {
  DEFAULT_N8N_OPTIONS,
  DEFAULT_NODERED_OPTIONS,
  isContainerRunning,
} from "@/lib/runtime/docker.server";

export type EngineTarget = { engine: "nodered" | "n8n"; port: number };

/**
 * Bestimmt die aktive Automations-Engine hinter dem Auth-Proxy.
 *
 * Node-RED ist die aktuelle Engine. Sie gilt als Ziel, wenn sie in der Config
 * aktiviert ist ODER ihr Container tatsächlich läuft. Letzteres schützt vor
 * einem veralteten `n8n.enabled=true` aus der Migrationsphase: Ohne diesen
 * Check würde der Proxy auf eine (nicht laufende) n8n-Instanz zeigen, obwohl
 * Node-RED live ist → "fetch failed". n8n bleibt Fallback der Übergangsphase.
 *
 * Wird sowohl vom HTTP-Reverse-Proxy (Route Handler) als auch vom
 * WebSocket-Upgrade-Proxy des Custom-Servers genutzt.
 */
export async function resolveAutomationsEngine(): Promise<EngineTarget | null> {
  const nodered = await getRuntimeNodeRedConfig();
  const noderedPort =
    typeof nodered?.port === "number" && nodered.port > 0
      ? nodered.port
      : DEFAULT_NODERED_OPTIONS.port;

  if (nodered?.enabled === true) {
    return { engine: "nodered", port: noderedPort };
  }
  const noderedContainer =
    nodered?.containerName?.trim() || DEFAULT_NODERED_OPTIONS.containerName;
  if (await isContainerRunning(noderedContainer)) {
    return { engine: "nodered", port: noderedPort };
  }

  const n8n = await getRuntimeN8nConfig();
  if (n8n?.enabled === true) {
    const port =
      typeof n8n.port === "number" && n8n.port > 0 ? n8n.port : DEFAULT_N8N_OPTIONS.port;
    return { engine: "n8n", port };
  }
  return null;
}
