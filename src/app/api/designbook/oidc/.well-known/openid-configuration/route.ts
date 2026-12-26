import { NextResponse } from "next/server";

import { loadDesignbookOidcConfig } from "@/lib/designbook/oidc";

export const dynamic = "force-dynamic";

export async function GET() {
  const config = loadDesignbookOidcConfig();
  if (!config) return new NextResponse("Not found", { status: 404 });
  return NextResponse.json({
    issuer: config.issuer,
    authorization_endpoint: `${config.issuer}/authorize`,
    token_endpoint: `${config.issuer}/token`,
    userinfo_endpoint: `${config.issuer}/userinfo`,
    jwks_uri: `${config.issuer}/jwks`,
    response_types_supported: ["code"],
    subject_types_supported: ["public"],
    id_token_signing_alg_values_supported: ["RS256"],
    scopes_supported: ["openid", "profile", "email"],
    token_endpoint_auth_methods_supported: ["client_secret_post"],
  });
}
