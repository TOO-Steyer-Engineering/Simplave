import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { initSessionActivity } from "@/lib/auth/session-activity.server";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";
import { getDatabaseRuntimeSettings, requiresDatabaseSetup } from "@/lib/database/runtime.server";
import { resolvePublicOriginFromRequest, sanitizeAppReturnPath } from "@/lib/server/public-app-url";
import { Routes } from "@/lib/routes";

function isLocalDevHost(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  if (!host) return false;
  const hostname = host.split(":")[0] ?? "";
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local")
  );
}

function getCreds(userKey: string) {
  const k = userKey.toUpperCase().replace(/[^A-Z0-9_]/g, "_");
  const email = process.env[`DEV_FAST_LOGIN_${k}_EMAIL`];
  const password = process.env[`DEV_FAST_LOGIN_${k}_PASSWORD`];
  return { email, password };
}

export async function GET(req: NextRequest) {
  const locale = await getEffectiveLocale();
  const { t } = await getServerTranslatorForLocale(locale);
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ error: t("api.errors.devLoginNotAvailable") }, { status: 404 });
  }
  if (!isLocalDevHost(req)) {
    return NextResponse.json({ error: t("api.errors.devLoginLocalhostOnly") }, { status: 403 });
  }
  if (process.env.DEV_FAST_LOGIN !== "1") {
    return NextResponse.json({ error: t("api.errors.devLoginDisabled") }, { status: 403 });
  }

  const origin = resolvePublicOriginFromRequest(req);
  const url = new URL(req.url);
  const user = (url.searchParams.get("user") ?? "").trim();
  const next = sanitizeAppReturnPath(url.searchParams.get("next")) ?? Routes.heute;

  if (!user) return NextResponse.json({ error: t("api.errors.devLoginMissingUser") }, { status: 400 });

  const { email, password } = getCreds(user);
  if (!email || !password) {
    return NextResponse.json({ error: t("api.errors.devLoginMissingCreds") }, { status: 400 });
  }

  const settings = await getDatabaseRuntimeSettings();
  if (requiresDatabaseSetup(settings) || !settings.url || !settings.anonKey) {
    return NextResponse.json({ error: t("api.errors.devLoginMissingSupabaseEnv") }, { status: 500 });
  }

  let res = NextResponse.redirect(new URL(next, origin));
  const supabase = createServerClient(settings.url, settings.anonKey, {
    cookies: {
      getAll() {
        return req.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          res.cookies.set(name, value, options);
        });
      },
    },
  });

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // Full-page GET must not return JSON+401 (Chrome: "invalid response" / HTTP ERROR 401).
    const login = new URL("/auth/login", origin);
    login.searchParams.set("error", encodeURIComponent(error.message || t("api.errors.devLoginSignInFailed")));
    login.searchParams.set("next", next.startsWith("/") ? next : "/dashboard");
    return NextResponse.redirect(login);
  }

  await initSessionActivity();

  return res;
}
