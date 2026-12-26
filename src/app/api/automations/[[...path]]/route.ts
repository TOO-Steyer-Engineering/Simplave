import { NextRequest, NextResponse } from "next/server";
import { getRuntimeN8nConfig } from "@/lib/database/runtime.server";
import { requireAutomationsAdmin } from "@/lib/automations/n8n.server";
import { getRequestAccessContext } from "@/lib/server/request-context";
import { createServiceRoleClient } from "@/lib/database/server";
import {
  injectN8nBrandingHtml,
  isN8nBrandIconPath,
  isN8nFaviconAssetPath,
  n8nBrandIconProxyPath,
} from "@/lib/automations/n8n-branding";
import { serveN8nBrandIconResponse } from "@/lib/automations/n8n-branding.server";
import { patchNodeRedEditorHtml } from "@/lib/automations/nodered-proxy-html";
import {
  resolveAutomationsEngine,
  type EngineTarget,
} from "@/lib/automations/engine-target.server";

/**
 * Auth-gegateter Reverse-Proxy für den eingebetteten Automations-Editor.
 *
 *   /api/automations/*  ->  http://127.0.0.1:<engine-port>/*
 *
 * Aktive Engine ist Node-RED (Apache 2.0). Ist Node-RED nicht aktiviert, aber
 * eine bestehende n8n-Installation vorhanden, wird diese als Fallback bedient
 * (Übergangsphase der Migration). Die Engine bindet nur an Loopback und ist von
 * außen NICHT erreichbar. Der einzige Weg in den Editor führt über diese Route
 * – und die setzt zuvor die Simplave-Session + Admin-Rolle durch (ISO/IEC 27001
 * A.8.21, A.8.3).
 *
 * Zusätzlich: Audit-Log der Flow-Änderungen. Deploys aus dem Editor laufen als
 * POST /flows bzw. POST|PUT|DELETE /flow[/:id] durch diesen Proxy — wir
 * protokollieren Akteur, Aktion und Ziel in automation.workflow_audit.
 */

export const dynamic = "force-dynamic";

const HOP_BY_HOP_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "host",
  "content-length",
]);

function buildOutgoingHeaders(req: NextRequest): Headers {
  const headers = new Headers();
  req.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_HEADERS.has(key.toLowerCase())) {
      headers.set(key, value);
    }
  });
  // Komprimierung abschalten: fetch()/undici dekomprimiert automatisch, lässt
  // aber Content-Encoding stehen -> Browser scheitert am Doppel-Dekodieren.
  headers.delete("accept-encoding");
  return headers;
}

const STRIPPED_RESPONSE_HEADERS = new Set([...HOP_BY_HOP_HEADERS, "content-encoding"]);

function buildResponseHeaders(upstream: Response): Headers {
  const headers = new Headers();
  upstream.headers.forEach((value, key) => {
    if (!STRIPPED_RESPONSE_HEADERS.has(key.toLowerCase())) {
      headers.append(key, value);
    }
  });
  headers.set("X-Frame-Options", "SAMEORIGIN");
  return headers;
}

type RouteContext = {
  params: Promise<{ path?: string[] }>;
};

/**
 * Audit von Flow-Änderungen (Node-RED Admin API): Deploys aus dem Editor sind
 * POST /flows; Einzel-Flow-Operationen POST/PUT/DELETE /flow[/:id]. Best
 * effort — ein Audit-Fehler blockiert den Deploy nicht.
 */
async function auditFlowChange(params: {
  method: string;
  suffix: string;
  engine: EngineTarget["engine"];
}): Promise<void> {
  const { method, suffix, engine } = params;
  if (engine !== "nodered") return;
  const isDeployAll = method === "POST" && (suffix === "flows" || suffix === "flows/");
  const flowMatch = /^flow(?:\/([^/]+))?$/u.exec(suffix.replace(/\/+$/u, ""));
  const isFlowOp = ["POST", "PUT", "DELETE"].includes(method) && flowMatch !== null;
  if (!isDeployAll && !isFlowOp) return;

  try {
    const ctx = await getRequestAccessContext();
    const supabase = await createServiceRoleClient();
    await supabase.schema("automation").from("workflow_audit").insert({
      action: isDeployAll ? "deploy" : `flow_${method.toLowerCase()}`,
      workflow_id: flowMatch?.[1] ?? null,
      actor_email: ctx?.user?.email ?? null,
      actor_user_id: ctx?.user?.id ?? null,
      details: { path: suffix, method },
    });
  } catch {
    // Audit ist best effort.
  }
}

// n8n-SSO (nur für den Legacy-Fallback benötigt).
let cachedAuthCookie: { value: string; expiresAt: number } | null = null;

function decodeJwtExpMs(jwt: string): number | null {
  try {
    const payload = jwt.split(".")[1];
    if (!payload) return null;
    const json = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      exp?: number;
    };
    return typeof json.exp === "number" ? json.exp * 1000 : null;
  } catch {
    return null;
  }
}

async function getN8nAuthCookie(
  port: number,
  email: string,
  password: string,
): Promise<string | null> {
  const now = Date.now();
  if (cachedAuthCookie && cachedAuthCookie.expiresAt - now > 60_000) {
    return cachedAuthCookie.value;
  }
  let res: Response;
  try {
    res = await fetch(`http://127.0.0.1:${port}/rest/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ emailOrLdapLoginId: email, password }),
    });
  } catch {
    return null;
  }
  if (!res.ok) return null;
  const setCookie = res.headers.get("set-cookie") ?? "";
  const match = /n8n-auth=([^;]+)/u.exec(setCookie);
  if (!match) return null;
  const token = match[1];
  const expFromJwt = decodeJwtExpMs(token);
  cachedAuthCookie = {
    value: `n8n-auth=${token}`,
    expiresAt: expFromJwt ?? now + 6 * 24 * 60 * 60 * 1000,
  };
  return cachedAuthCookie.value;
}

async function proxy(req: NextRequest, ctx: RouteContext): Promise<Response> {
  const guard = await requireAutomationsAdmin();
  if (!guard.ok) {
    return NextResponse.json(
      { error: guard.reason === "unauthenticated" ? "unauthenticated" : "forbidden" },
      { status: guard.reason === "unauthenticated" ? 401 : 403 },
    );
  }

  const target = await resolveAutomationsEngine();
  if (!target) {
    return NextResponse.json({ error: "automations_not_enabled" }, { status: 503 });
  }

  // Präfix /api/automations wird entfernt; die Engine liefert Assets/REST an
  // der Wurzel aus. Da die Editor-Seite relative Pfade nutzt, löst der Browser
  // sie korrekt unterhalb des Proxy-Präfixes auf.
  const { path } = await ctx.params;
  const pathSegments = path ?? [];
  const suffix = pathSegments.join("/");

  if (target.engine === "n8n" && (isN8nBrandIconPath(pathSegments) || isN8nFaviconAssetPath(suffix))) {
    return serveN8nBrandIconResponse();
  }

  const url = new URL(`http://127.0.0.1:${target.port}/${suffix}`);
  const incomingQuery = new URL(req.url).searchParams;
  incomingQuery.forEach((value, key) => {
    url.searchParams.append(key, value);
  });

  const outgoingHeaders = buildOutgoingHeaders(req);

  if (target.engine === "n8n") {
    const stored = await getRuntimeN8nConfig();
    const browserCookie = req.headers.get("cookie") ?? "";
    if (!/(?:^|;\s*)n8n-auth=/u.test(browserCookie) && stored?.ownerEmail && stored.ownerPassword) {
      const authCookie = await getN8nAuthCookie(target.port, stored.ownerEmail, stored.ownerPassword);
      if (authCookie) {
        outgoingHeaders.set(
          "cookie",
          browserCookie ? `${browserCookie}; ${authCookie}` : authCookie,
        );
      }
    }
  }

  const init: RequestInit = {
    method: req.method,
    headers: outgoingHeaders,
    redirect: "manual",
  };

  if (req.method !== "GET" && req.method !== "HEAD") {
    init.body = await req.arrayBuffer();
  }

  let upstream: Response;
  try {
    upstream = await fetch(url.toString(), init);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: "automations_proxy_upstream_failed", message },
      { status: 502 },
    );
  }

  if (upstream.ok) {
    await auditFlowChange({ method: req.method, suffix, engine: target.engine });
  }

  const contentType = upstream.headers.get("content-type") ?? "";
  if (target.engine === "n8n" && contentType.includes("text/html")) {
    const html = await upstream.text();
    const brandedHtml = injectN8nBrandingHtml(html, n8nBrandIconProxyPath());
    const headers = buildResponseHeaders(upstream);
    headers.delete("content-length");
    return new Response(brandedHtml, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers,
    });
  }

  // Node-REDs Editor-HTML nutzt relative Asset-Pfade. Hinter dem Proxy (und der
  // No-Trailing-Slash-Policy der App) müssen diese unter /api/automations/
  // aufgelöst werden — ein injiziertes <base> stellt das unabhängig vom
  // Trailing-Slash der Dokument-URL sicher. Sonst 404en alle Editor-Assets und
  // der iframe bleibt grau. Zusätzlich wird die Editor-Sprache fest auf Englisch
  // gelockt (systemunabhängig), da wir keine Node-RED-Übersetzungen pflegen.
  if (target.engine === "nodered" && contentType.includes("text/html")) {
    const html = await upstream.text();
    const patchedHtml = patchNodeRedEditorHtml(html);
    const headers = buildResponseHeaders(upstream);
    headers.delete("content-length");
    return new Response(patchedHtml, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers,
    });
  }

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: buildResponseHeaders(upstream),
  });
}

export async function GET(req: NextRequest, ctx: RouteContext) {
  return proxy(req, ctx);
}
export async function POST(req: NextRequest, ctx: RouteContext) {
  return proxy(req, ctx);
}
export async function PUT(req: NextRequest, ctx: RouteContext) {
  return proxy(req, ctx);
}
export async function PATCH(req: NextRequest, ctx: RouteContext) {
  return proxy(req, ctx);
}
export async function DELETE(req: NextRequest, ctx: RouteContext) {
  return proxy(req, ctx);
}
export async function OPTIONS(req: NextRequest, ctx: RouteContext) {
  return proxy(req, ctx);
}
export async function HEAD(req: NextRequest, ctx: RouteContext) {
  return proxy(req, ctx);
}
