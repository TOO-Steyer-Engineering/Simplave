import { NextResponse } from "next/server";

import { designbookPublicJwk, loadDesignbookOidcConfig } from "@/lib/designbook/oidc";

export const dynamic = "force-dynamic";

export async function GET() {
  const config = loadDesignbookOidcConfig();
  if (!config) return new NextResponse("Not found", { status: 404 });
  return NextResponse.json(
    { keys: [designbookPublicJwk(config)] },
    { headers: { "cache-control": "public, max-age=300" } },
  );
}
