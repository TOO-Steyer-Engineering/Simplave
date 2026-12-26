/**
 * EasyERP Custom-Server.
 *
 * Grund: Der Automations-Editor (Expertenmodus, Node-RED) hält eine
 * Comms-WebSocket auf `/api/automations/comms`. Next.js kann WebSocket-Upgrades
 * NICHT in Route Handlern durchführen (NextRequest hat keinen Zugriff auf den
 * darunterliegenden Socket). Dieser dünne Wrapper:
 *
 *   1. delegiert alle HTTP-Requests an Next (der bestehende Reverse-Proxy in
 *      `src/app/api/automations/[[...path]]/route.ts` bleibt unverändert aktiv),
 *   2. reicht WS-Upgrades für `/api/automations/*` NACH Auth an die laufende
 *      Engine (Node-RED/n8n) auf 127.0.0.1 weiter — same-origin, auth-gegatet,
 *      analog zum HTTP-Proxy,
 *   3. gibt alle übrigen Upgrades (Next-HMR im Dev) an Next zurück.
 *
 * WICHTIG: Next hängt beim ersten Request LAZY einen eigenen `upgrade`-Listener
 * an den Server (`NextCustomServer.setupWebSocketHandler` via `req.socket.server`).
 * Dieser ruft `upgradeHandler` für JEDES Upgrade auf — auch für Automations —
 * und zerstört dabei den Socket, bevor unsere (asynchrone) Auth fertig ist.
 * Ergebnis: Node-RED bekommt sofort ein FIN, der Editor zeigt „Verbindung
 * verloren“ und reconnected endlos. Wir neutralisieren daher Next's Auto-Setup
 * (siehe `preventNextUpgradeAutoAttach`) und bleiben der EINZIGE Upgrade-Listener;
 * HMR delegieren wir selbst an `upgradeHandler`.
 *
 * Hinweis: Custom-Server → Dev läuft mit Webpack statt Turbopack.
 */
import { createServer, type IncomingMessage } from "node:http";
import { appendFileSync } from "node:fs";
import net from "node:net";
import type { Duplex } from "node:stream";
import next from "next";
import { authorizeAutomationsUpgrade } from "./src/lib/automations/nodered-ws-auth.server";
import { resolveAutomationsEngine } from "./src/lib/automations/engine-target.server";

const AUTOMATIONS_PREFIX = "/api/automations";

function parseArgs(): { port?: number; hostname?: string } {
  const args = process.argv.slice(2);
  let port: number | undefined;
  let hostname: string | undefined;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if ((arg === "-p" || arg === "--port") && args[i + 1]) {
      port = Number(args[++i]);
    } else if ((arg === "-H" || arg === "--hostname") && args[i + 1]) {
      hostname = args[++i];
    }
  }
  return { port, hostname };
}

const cli = parseArgs();
const dev = process.env.NODE_ENV !== "production";
const envPort = process.env.PORT ? Number(process.env.PORT) : undefined;
const port = cli.port ?? envPort ?? 3000;
// 127.0.0.1 statt "localhost": Auf macOS bindet localhost oft nur IPv6 (::1),
// während normalizeDatabaseApiUrl() serverseitige Aufrufe auf 127.0.0.1 umleitet
// → ECONNREFUSED, leerer Admin-Tab, Redirects mit error=connection_failed.
const hostname = cli.hostname ?? process.env.HOST ?? process.env.HOSTNAME ?? "127.0.0.1";

// Custom-Server: in Dev explizit Webpack — Turbopack panic bei globals.css/CSS-Pipeline.
const app = next({
  dev,
  hostname,
  port,
  dir: process.cwd(),
  ...(dev ? { webpack: true as const, turbopack: false as const } : {}),
});
const handle = app.getRequestHandler();

let httpServer: ReturnType<typeof createServer> | null = null;

function serverLog(...args: unknown[]): void {
  console.error("[easyerp-server]", ...args);
}

function shutdown(signal: string): void {
  serverLog(`Signal ${signal} (pid ${process.pid}) — fahre herunter…`);
  if (!httpServer) {
    process.exit(0);
    return;
  }
  httpServer.close(() => {
    serverLog("HTTP-Server geschlossen.");
    process.exit(0);
  });
  setTimeout(() => {
    serverLog("Shutdown-Timeout — erzwinge Beendigung.");
    process.exit(1);
  }, 10_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("uncaughtException", (err) => {
  serverLog("uncaughtException:", err);
  process.exit(1);
});
process.on("unhandledRejection", (reason) => {
  serverLog("unhandledRejection:", reason);
});

const WS_DEBUG = process.env.EASYERP_WS_DEBUG === "1";
const WS_DEBUG_FILE = process.env.EASYERP_WS_DEBUG_FILE;
function wsLog(...args: unknown[]): void {
  if (!WS_DEBUG) return;
  const line = `[ws-proxy] ${args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" ")}`;
  console.error(line);
  if (WS_DEBUG_FILE) {
    try {
      appendFileSync(WS_DEBUG_FILE, `${new Date().toISOString()} ${line}\n`);
    } catch {
      // Logdatei nicht schreibbar — egal.
    }
  }
}

/**
 * Verhindert, dass Next beim ersten Request seinen eigenen `upgrade`-Listener
 * an unseren HTTP-Server hängt. Wir rufen `setupWebSocketHandler` vorab mit einem
 * Dummy-Server auf: das setzt `didWebSocketSetup = true`, der echte Server bleibt
 * unangetastet, und spätere interne Aufrufe (aus `getRequestHandler`) sind No-Ops.
 */
function preventNextUpgradeAutoAttach(): void {
  const internal = app as unknown as {
    setupWebSocketHandler?: (customServer?: unknown, req?: unknown) => void;
    didWebSocketSetup?: boolean;
  };
  try {
    if (typeof internal.setupWebSocketHandler === "function") {
      internal.setupWebSocketHandler({ on() {} });
      wsLog("Next Auto-Upgrade neutralisiert (didWebSocketSetup=", internal.didWebSocketSetup, ")");
    } else {
      wsLog("WARN: setupWebSocketHandler nicht gefunden — Next-Version geändert?");
    }
  } catch (err) {
    wsLog("WARN: preventNextUpgradeAutoAttach fehlgeschlagen:", (err as Error).message);
  }
}

async function proxyAutomationsUpgrade(
  req: IncomingMessage,
  clientSocket: Duplex,
  head: Buffer,
): Promise<void> {
  wsLog("upgrade", req.method, req.url, "cookie?", Boolean(req.headers.cookie));

  // Während der asynchronen Auth nichts vom Client-Socket verlieren.
  clientSocket.pause();
  let aborted = false;
  const onEarlyClose = () => {
    aborted = true;
  };
  clientSocket.once("close", onEarlyClose);
  clientSocket.once("error", onEarlyClose);

  const auth = await authorizeAutomationsUpgrade(req.headers.cookie);
  if (!auth.ok) {
    wsLog("auth denied:", auth.reason);
    const line = auth.reason === "unauthenticated" ? "401 Unauthorized" : "403 Forbidden";
    clientSocket.write(`HTTP/1.1 ${line}\r\n\r\n`);
    clientSocket.destroy();
    return;
  }

  const target = await resolveAutomationsEngine();
  if (!target) {
    wsLog("no engine target");
    clientSocket.write("HTTP/1.1 503 Service Unavailable\r\n\r\n");
    clientSocket.destroy();
    return;
  }

  if (aborted || clientSocket.destroyed) {
    wsLog("client bereits geschlossen vor upstream-connect — abbrechen");
    return;
  }
  wsLog("auth ok, target", target.engine, target.port);

  clientSocket.removeListener("close", onEarlyClose);
  clientSocket.removeListener("error", onEarlyClose);

  // Präfix strippen — die Engine liefert WS an der Wurzel (z. B. /comms).
  const suffix = (req.url ?? "").slice(AUTOMATIONS_PREFIX.length) || "/";
  const upstream = net.connect(target.port, "127.0.0.1");

  const destroyBoth = () => {
    if (!upstream.destroyed) upstream.destroy();
    if (!clientSocket.destroyed) clientSocket.destroy();
  };

  upstream.on("connect", () => {
    wsLog("upstream connected, forwarding handshake for", suffix);
    // Ursprünglichen Upgrade-Handschlag 1:1 an die Engine weiterreichen
    // (Sec-WebSocket-Key etc.), nur Host auf das Loopback-Ziel setzen.
    const lines: string[] = [`${req.method ?? "GET"} ${suffix} HTTP/1.1`];
    const raw = req.rawHeaders;
    for (let i = 0; i < raw.length; i += 2) {
      const key = raw[i];
      const value = key.toLowerCase() === "host" ? `127.0.0.1:${target.port}` : raw[i + 1];
      lines.push(`${key}: ${value}`);
    }
    upstream.write(`${lines.join("\r\n")}\r\n\r\n`);
    if (head && head.length) upstream.write(head);

    // Transparente, bidirektionale Weiterleitung. `end: false`, damit ein
    // FIN einer Seite nicht sofort die andere Richtung mit-beendet — wir
    // schließen erst final über `close`/`error`.
    upstream.pipe(clientSocket, { end: false });
    clientSocket.pipe(upstream, { end: false });
    clientSocket.resume();
  });

  upstream.on("close", () => {
    wsLog("upstream close");
    destroyBoth();
  });
  clientSocket.on("close", () => {
    destroyBoth();
  });
  upstream.on("error", (err) => {
    wsLog("upstream error:", (err as Error).message);
    destroyBoth();
  });
  clientSocket.on("error", (err) => {
    wsLog("client error:", (err as Error).message);
    destroyBoth();
  });
}

app.prepare().then(() => {
  preventNextUpgradeAutoAttach();
  const upgradeHandler = app.getUpgradeHandler();
  const server = createServer((req, res) => {
    handle(req, res);
  });
  httpServer = server;

  server.on("upgrade", (req, socket, head) => {
    const url = req.url ?? "";
    if (url === AUTOMATIONS_PREFIX || url.startsWith(`${AUTOMATIONS_PREFIX}/`)) {
      proxyAutomationsUpgrade(req, socket, head).catch((err) => {
        wsLog("proxyAutomationsUpgrade error:", (err as Error)?.message);
        try {
          socket.destroy();
        } catch {
          // bereits geschlossen
        }
      });
      return;
    }
    // Next-eigene Upgrades (HMR im Dev) durchreichen.
    void upgradeHandler(req, socket, head);
  });

  server.on("error", (err) => {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "EADDRINUSE") {
      serverLog(
        `Port ${port} bereits belegt — anderer Dev-Server läuft? Freigeben: lsof -tiTCP:${port} -sTCP:LISTEN | xargs kill`,
      );
    } else {
      serverLog("HTTP-Server-Fehler:", err);
    }
    process.exit(1);
  });

  server.listen(port, hostname, () => {
    console.log(`▶ EasyERP-Server bereit auf http://${hostname}:${port} (dev=${dev}, pid=${process.pid})`);
  });
}).catch((err) => {
  serverLog("app.prepare() fehlgeschlagen:", err);
  process.exit(1);
});
