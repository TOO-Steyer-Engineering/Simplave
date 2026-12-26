import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import {
  isMfaEnrollmentRequired,
  MFA_SETUP_PATH,
  parseMyMfaStatus,
  shouldSkipProxyMfaCheck,
} from "@/lib/auth/mfa-status";
import {
  SESSION_POLICY_REQUEST_HEADER,
  SESSION_TOUCH_TIMEOUT_MS,
  encodeSessionPolicyRequestHeader,
  isSessionPolicyDisabled,
  raceTimeout,
  sessionPolicyPayloadFromTouchRaw,
} from "@/lib/auth/session-policy";
import {
  getDatabaseRuntimeSettings,
  requiresDatabaseSetup,
} from "@/lib/database/runtime.server";
import { resolveSelfHostedDirectFetch } from "@/lib/database/self-hosted-fetch.server";
import { legacyHubRedirectHref } from "@/lib/nav/legacy-hub-redirects";

// Next.js 16+: proxy replaces middleware.ts

/** Same Supabase session refresh as dashboard — must run for every logged-in shell route or getUser() in RSC can lose the session. */
const AUTH_SESSION_REFRESH_PREFIXES = [
  "/dashboard",
  "/company",
  "/settings",
  "/support",
  "/heute",
  "/today",
  "/onboarding",
] as const;

/** Ohne Anmeldung erreichbar; Server-Actions dort (Login, MFA-Schritt, Einrichtung) prüft der Proxy nicht. */
const PUBLIC_ACTION_PREFIXES = ["/auth", "/configure", "/setup"] as const;

function hasPrefix(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function needsAuthSessionRefresh(pathname: string): boolean {
  return hasPrefix(pathname, AUTH_SESSION_REFRESH_PREFIXES);
}

/**
 * Server-Actions lassen sich mit ihrer ID an jeden Pfad schicken, auch an solche, die
 * der Proxy sonst nicht prüft (Befund B-12). Für angemeldete Aufrufer gelten dort
 * dieselben Prüfungen (zweiter Faktor, Sitzungs-Timeout); statt umzuleiten gibt es 401.
 */
function isGuardedServerAction(req: NextRequest, pathname: string): boolean {
  return (
    req.method === "POST" &&
    req.headers.has("next-action") &&
    !needsAuthSessionRefresh(pathname) &&
    !hasPrefix(pathname, PUBLIC_ACTION_PREFIXES)
  );
}

function actionDenied(reason: string): NextResponse {
  return NextResponse.json({ error: reason }, { status: 401 });
}

/** Dev: Docker-Stack-Probe pro Navigation entfällt (Stack läuft ohnehin). */
function shouldSkipProxyStackEnsure(): boolean {
  return (
    process.env.NODE_ENV === "development" &&
    process.env.ERP_DEV_PROXY_STACK_ENSURE !== "1"
  );
}

function withSessionPolicyRequestHeader(
  req: NextRequest,
  current: NextResponse,
  value: string,
): NextResponse {
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set(SESSION_POLICY_REQUEST_HEADER, value);
  const next = NextResponse.next({ request: { headers: requestHeaders } });
  const setCookies =
    typeof current.headers.getSetCookie === "function" ? current.headers.getSetCookie() : [];
  for (const cookie of setCookies) {
    next.headers.append("Set-Cookie", cookie);
  }
  return next;
}

export async function proxy(req: NextRequest) {
  let res = NextResponse.next();

  const pathname = req.nextUrl.pathname;

  const serverAction = isGuardedServerAction(req, pathname);

  // Alte Listen-Adressen vor dem Rendern auf den Hub-Tab umlenken (sonst React #310 im Router).
  if (!serverAction && req.method === "GET") {
    const hubHref = legacyHubRedirectHref(pathname, req.nextUrl.searchParams);
    if (hubHref) {
      const url = req.nextUrl.clone();
      const [hubPath, hubQuery = ""] = hubHref.split("?");
      url.pathname = hubPath;
      url.search = hubQuery ? `?${hubQuery}` : "";
      return NextResponse.redirect(url);
    }
  }

  if (!needsAuthSessionRefresh(pathname) && !serverAction) return res;

  const settings = await getDatabaseRuntimeSettings();
  if (requiresDatabaseSetup(settings) || !settings.url || !settings.anonKey) {
    if (serverAction) return res;
    const url = req.nextUrl.clone();
    url.pathname = "/configure/database";
    url.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
    if (settings.configured && !settings.schemaReady) {
      url.searchParams.set("error", "schema_pending");
    }
    return NextResponse.redirect(url);
  }

  // Self-Hosted: nach einem Server-/Docker-Neustart gestoppte Container
  // automatisch wieder hochfahren, bevor wir Auth ansprechen. Verhindert, dass
  // ein Verbindungsfehler den Nutzer zurueck in den Setup-Assistenten schickt.
  // Gedrosselt/idempotent (siehe ensureSelfHostedStackRunning), daher guenstig.
  if (settings.provider === "self_hosted" && !shouldSkipProxyStackEnsure()) {
    try {
      const { ensureSelfHostedStackRunning } = await import(
        "@/lib/runtime/database-stack.server"
      );
      await ensureSelfHostedStackRunning();
    } catch {
      // Best effort – bei Fehlschlag laeuft der bestehende Fehlerpfad weiter.
    }
  }

  const serverFetch = (await resolveSelfHostedDirectFetch()) ?? undefined;

  const supabase = createServerClient(settings.url, settings.anonKey, {
    global: serverFetch ? { fetch: serverFetch } : undefined,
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

  // Use getUser() (not getSession) so the JWT is validated/refreshed and Set-Cookie is applied on `res`.
  // See Supabase SSR + Next.js Proxy: stale sessions from getSession() alone can break post-login loads.
  let user: { id: string } | null = null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (!error && data.user) user = data.user;
  } catch {
    const url = req.nextUrl.clone();
    url.pathname = "/configure/database";
    url.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
    url.searchParams.set("error", "connection_failed");
    return NextResponse.redirect(url);
  }

  if (!user && serverAction) {
    // Öffentliche Seiten (Impressum, Portal-Links): Action ohne Sitzung selbst prüfen lassen.
    return res;
  }

  if (!user) {
    const next = req.nextUrl.pathname + req.nextUrl.search;
    const url = req.nextUrl.clone();
    url.pathname = "/auth/login";
    url.searchParams.set("next", next);
    return NextResponse.redirect(url);
  }

  const skipMfa = shouldSkipProxyMfaCheck();
  // Einrichtungspflicht nicht auf der Einrichtungsseite selbst; die aal2-Stufe aber auch
  // dort: wer schon einen Faktor hat, bestätigt ihn erst (die Datenbank verlangt es ohnehin).
  const needsMfa = !skipMfa && pathname !== MFA_SETUP_PATH;

  if (!skipMfa) {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel === "aal1" && aal?.nextLevel === "aal2") {
      if (serverAction) return actionDenied("mfa_required");
      const url = req.nextUrl.clone();
      url.pathname = "/auth/login";
      url.searchParams.set("step", "mfa");
      url.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
      return NextResponse.redirect(url);
    }
  }
  const needsSessionTouch = !isSessionPolicyDisabled();
  let sessionPolicyHeader: string | null = null;

  if (needsSessionTouch || needsMfa) {
    const [touchRaw, mfaRaw] = await Promise.all([
      needsSessionTouch
        ? raceTimeout(
            Promise.resolve(supabase.rpc("touch_session_activity"))
              .then((r) => r.data)
              .catch(() => null),
            SESSION_TOUCH_TIMEOUT_MS,
          )
        : Promise.resolve(null),
      needsMfa
        ? Promise.resolve(supabase.rpc("get_my_mfa_status"))
            .then((r) => r.data)
            .catch(() => null)
        : Promise.resolve(null),
    ]);

    if (needsSessionTouch) {
      const touch = (Array.isArray(touchRaw) ? touchRaw[0] : touchRaw) as
        | Record<string, unknown>
        | null
        | undefined;
      if (touch?.expired === true) {
        await supabase.auth.signOut();
        if (serverAction) {
          const denied = actionDenied("session_expired");
          for (const cookie of res.headers.getSetCookie?.() ?? []) denied.headers.append("Set-Cookie", cookie);
          return denied;
        }
        const next = req.nextUrl.pathname + req.nextUrl.search;
        const url = req.nextUrl.clone();
        url.pathname = "/auth/login";
        url.searchParams.set("next", next);
        url.searchParams.set("reason", "session_expired");
        if (touch.reason === "timebox") {
          url.searchParams.set("session_reason", "timebox");
        }
        return NextResponse.redirect(url);
      }
      const payload = sessionPolicyPayloadFromTouchRaw(touch ?? null);
      if (payload) {
        sessionPolicyHeader = encodeSessionPolicyRequestHeader(payload);
      }
    }

    if (needsMfa) {
      if (isMfaEnrollmentRequired(parseMyMfaStatus(mfaRaw))) {
        if (serverAction) return actionDenied("mfa_enrollment_required");
        const url = req.nextUrl.clone();
        url.pathname = MFA_SETUP_PATH;
        url.searchParams.set("error", "mfa_required");
        return NextResponse.redirect(url);
      }
    }
  }

  // Finance+ License Enforcement at middleware level
  if (pathname.startsWith("/dashboard/finance/finance-plus-")) {
    const { data: financePlus } = await supabase.rpc("has_finance_plus");
    if (financePlus !== true) {
      const url = req.nextUrl.clone();
      url.pathname = "/dashboard/finance";
      url.searchParams.set("error", "finance_plus_required");
      return NextResponse.redirect(url);
    }
  }

  if (sessionPolicyHeader) {
    return withSessionPolicyRequestHeader(req, res, sessionPolicyHeader);
  }
  return res;
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/company",
    "/company/:path*",
    "/settings/:path*",
    "/support/:path*",
    "/heute",
    "/heute/:path*",
    "/today",
    "/today/:path*",
    "/onboarding",
    "/onboarding/:path*",
    // Server-Actions auf allen übrigen Pfaden (siehe isGuardedServerAction)
    {
      source: "/((?!_next/static|_next/image|favicon.ico|api/).*)",
      has: [{ type: "header", key: "next-action" }],
    },
  ],
};
