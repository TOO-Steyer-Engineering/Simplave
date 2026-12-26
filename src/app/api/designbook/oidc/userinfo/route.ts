import { NextResponse } from "next/server";

import { loadDesignbookOidcConfig, readDesignbookAccessToken } from "@/lib/designbook/oidc";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const config = loadDesignbookOidcConfig();
  if (!config) return NextResponse.json({ error: "server_error" }, { status: 503 });
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  const identity = token ? readDesignbookAccessToken(token, config) : null;
  if (!identity) return NextResponse.json({ error: "invalid_token" }, { status: 401 });
  return NextResponse.json(
    {
      sub: identity.sub,
      email: identity.email,
      name: identity.name,
      email_verified: true,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
