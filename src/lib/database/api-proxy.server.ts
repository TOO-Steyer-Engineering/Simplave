import "server-only";

import { NextRequest, NextResponse } from "next/server";
import { getDatabaseSelfHostedRoutingConfig } from "@/lib/database/runtime.server";

/**
 * Reverse-Proxy fuer den **lokalen ERP-Datenbank-Stack** (Self-Hosted Docker).
 *
 *   /api/database/auth/v1/*    -> GoTrue      (easyerp-gotrue :9999)
 *   /api/database/rest/v1/*    -> PostgREST   (easyerp-postgrest)
 *   /api/database/storage/v1/* -> Storage API (easyerp-storage)
 *
 * Legacy-Pfad: `/api/supabase/*` (gleiche Logik).
 */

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
  return headers;
}

function buildResponseHeaders(upstream: Response): Headers {
  const headers = new Headers();
  upstream.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_HEADERS.has(key.toLowerCase())) {
      headers.append(key, value);
    }
  });
  return headers;
}

export type DatabaseApiProxyRouteContext = {
  params: Promise<{ path: string[] }>;
};

async function proxy(req: NextRequest, ctx: DatabaseApiProxyRouteContext): Promise<Response> {
  const { path } = await ctx.params;
  const cfg = await getDatabaseSelfHostedRoutingConfig();
  if (!cfg) {
    return NextResponse.json(
      { error: "database_self_hosted_not_configured" },
      { status: 503 },
    );
  }

  if (!path || path.length < 2) {
    return NextResponse.json({ error: "invalid_database_proxy_path" }, { status: 404 });
  }

  const [service, version, ...rest] = path;
  let target: string | null = null;
  if (service === "auth" && version === "v1") {
    target = `${cfg.gotrueUrl.replace(/\/+$/u, "")}/${rest.join("/")}`;
  } else if (service === "rest" && version === "v1") {
    target = `${cfg.postgrestUrl.replace(/\/+$/u, "")}/${rest.join("/")}`;
  } else if (service === "storage" && version === "v1") {
    target = `${cfg.storageUrl.replace(/\/+$/u, "")}/${rest.join("/")}`;
  }

  if (!target) {
    return NextResponse.json(
      { error: "unknown_database_proxy_service", service },
      { status: 404 },
    );
  }

  const url = new URL(target);
  const incomingQuery = new URL(req.url).searchParams;
  incomingQuery.forEach((value, key) => {
    url.searchParams.append(key, value);
  });

  const init: RequestInit = {
    method: req.method,
    headers: buildOutgoingHeaders(req),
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
      { error: "database_proxy_upstream_failed", message },
      { status: 502 },
    );
  }

  const responseInit: ResponseInit = {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: buildResponseHeaders(upstream),
  };

  return new Response(upstream.body, responseInit);
}

export async function databaseApiProxyGET(req: NextRequest, ctx: DatabaseApiProxyRouteContext) {
  return proxy(req, ctx);
}
export async function databaseApiProxyPOST(req: NextRequest, ctx: DatabaseApiProxyRouteContext) {
  return proxy(req, ctx);
}
export async function databaseApiProxyPUT(req: NextRequest, ctx: DatabaseApiProxyRouteContext) {
  return proxy(req, ctx);
}
export async function databaseApiProxyPATCH(req: NextRequest, ctx: DatabaseApiProxyRouteContext) {
  return proxy(req, ctx);
}
export async function databaseApiProxyDELETE(req: NextRequest, ctx: DatabaseApiProxyRouteContext) {
  return proxy(req, ctx);
}
export async function databaseApiProxyOPTIONS(req: NextRequest, ctx: DatabaseApiProxyRouteContext) {
  return proxy(req, ctx);
}
export async function databaseApiProxyHEAD(req: NextRequest, ctx: DatabaseApiProxyRouteContext) {
  return proxy(req, ctx);
}
