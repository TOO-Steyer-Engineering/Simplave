import { NextResponse } from "next/server";

import { exchangeDesignbookCode, loadDesignbookOidcConfig } from "@/lib/designbook/oidc";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const config = loadDesignbookOidcConfig();
  if (!config) {
    return NextResponse.json({ error: "server_error" }, { status: 503 });
  }
  const form = new URLSearchParams(await request.text());
  const result = exchangeDesignbookCode(
    {
      grantType: form.get("grant_type"),
      code: form.get("code"),
      redirectUri: form.get("redirect_uri"),
      clientId: form.get("client_id"),
      clientSecret: form.get("client_secret"),
    },
    config,
  );
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status, headers: { "cache-control": "no-store" } },
    );
  }
  return NextResponse.json(result.body, { headers: { "cache-control": "no-store" } });
}
