import { NextResponse } from "next/server";

import { createClient } from "@/lib/database/server";
import { beginDesignbookAuthorization, loadDesignbookOidcConfig } from "@/lib/designbook/oidc";
import {
  designbookPenpotPool,
  designbookThemeFromCookie,
  ensureDesignbookPenpotProfile,
} from "@/lib/designbook/penpot-profile";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import type { PoolClient } from "pg";

export const dynamic = "force-dynamic";

function html(status: number, text: string, loginHref: string | null): NextResponse {
  const link = loginHref
    ? `<p><a target="_top" href="${loginHref}">Zur Anmeldung</a></p>`
    : "";
  return new NextResponse(
    `<!doctype html><meta charset="utf-8"><title>Designbook</title><p>${text}</p>${link}`,
    { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } },
  );
}

export async function GET(request: Request) {
  const config = loadDesignbookOidcConfig();
  if (!config) return html(503, "Designbook ist nicht eingerichtet.", null);

  const url = new URL(request.url);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return html(401, "Bitte zuerst in Simplave anmelden.", `${config.appOrigin}/auth/login`);
  }
  if (!(await hasPermission(supabase, PERMISSION_KEYS.NOTES_READ))) {
    return html(403, "Dieses Konto darf Designbook nicht öffnen.", null);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, email")
    .eq("id", user.id)
    .maybeSingle();
  const email = (profile?.email as string | null)?.trim() || user.email?.trim() || "";
  const name =
    (profile?.display_name as string | null)?.trim() ||
    email.split("@")[0] ||
    "";

  const databaseUrl = process.env.DESIGNBOOK_PENPOT_DATABASE_URL?.trim();
  if (databaseUrl && email && name) {
    let client: PoolClient | null = null;
    try {
      client = await designbookPenpotPool(databaseUrl).connect();
      await ensureDesignbookPenpotProfile(client, {
        email,
        name,
        theme: designbookThemeFromCookie(request.headers.get("cookie")),
      });
    } catch {
      return html(503, "Designbook konnte das Konto nicht übernehmen.", null);
    } finally {
      client?.release();
    }
  }

  const result = beginDesignbookAuthorization(
    {
      clientId: url.searchParams.get("client_id"),
      redirectUri: url.searchParams.get("redirect_uri"),
      responseType: url.searchParams.get("response_type"),
      state: url.searchParams.get("state"),
    },
    { sub: user.id, email, name },
    config,
  );
  if (!result.ok) return html(result.status, "Die Kontoübergabe wurde abgelehnt.", null);
  return NextResponse.redirect(result.location, { status: 302 });
}
