import * as React from "react";
import { readFile } from "node:fs/promises";
import path from "node:path";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import LoginClient from "./LoginClient";
import { ConfigureLocaleSwitcher } from "@/components/system/ConfigureLocaleSwitcher";
import { buttonClasses } from "@/components/ui/button-classes";
import { isDevMfaUserEmail } from "@/lib/auth/dev-mfa";
import { createClient } from "@/lib/database/server";
import { getDatabaseRuntimeSettings, requiresDatabaseSetup } from "@/lib/database/runtime.server";
import { isFirstSetupRequired } from "@/lib/setup/first-setup.server";
import { getServerTranslator } from "@/i18n/server";
import { Routes } from "@/lib/routes";
import { brandLogoColors, recolorBrandSvg } from "@/lib/theme/brand-logo-colors";
import { LOGIN_BRAND_COOKIE } from "@/lib/theme/login-brand";

export default async function LoginPage() {
  const [settings, { locale }] = await Promise.all([
    getDatabaseRuntimeSettings(),
    getServerTranslator(),
  ]);

  if (!settings.configured) {
    return (
      <main className="mx-auto max-w-xl p-6 text-white">
        <div className="mb-6 flex justify-end">
          <ConfigureLocaleSwitcher value={locale} ariaLabel="Sprache wechseln" />
        </div>
        <h1 className="text-2xl font-semibold">Die Datenbank ist noch nicht konfiguriert</h1>
        <p className="mt-3 text-sm leading-6 text-white/80">
          Bevor sich Benutzer anmelden koennen, muss die Software mit einer Datenbank verbunden
          werden.
        </p>
        <Link
          href="/configure/database"
          className={buttonClasses({ variant: "secondary", className: "mt-6" })}
        >
          Konfiguration oeffnen
        </Link>
      </main>
    );
  }

  if (requiresDatabaseSetup(settings)) {
    return (
      <main className="mx-auto max-w-xl p-6 text-white">
        <div className="mb-6 flex justify-end">
          <ConfigureLocaleSwitcher value={locale} ariaLabel="Sprache wechseln" />
        </div>
        <h1 className="text-2xl font-semibold">Das Datenbank-Schema ist noch nicht installiert</h1>
        <p className="mt-3 text-sm leading-6 text-white/80">
          Bevor sich Benutzer anmelden koennen, muss die Software die Datenbankstruktur auf der
          verbundenen Datenbank installieren.
        </p>
        {settings.schemaStatus.lastError ? (
          <p className="mt-4 rounded-2xl border border-[var(--status-warn-border)]/30 bg-[var(--status-warn)]/10 px-4 py-3 text-sm leading-6 text-[var(--status-warn)]">
            {settings.schemaStatus.lastError}
          </p>
        ) : null}
        <Link
          href="/configure/database"
          className={buttonClasses({ variant: "secondary", className: "mt-6" })}
        >
          Setup oeffnen
        </Link>
      </main>
    );
  }

  if (settings.provider === "self_hosted" && settings.configured) {
    try {
      const { ensureSelfHostedStackRunning } = await import(
        "@/lib/runtime/database-stack.server"
      );
      await ensureSelfHostedStackRunning();
    } catch {
      // Best effort vor dem ersten Auth-Aufruf.
    }
  }

  if (await isFirstSetupRequired()) {
    redirect("/configure/database");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let startOnMfa = false;
  if (user) {
    const devUser = isDevMfaUserEmail(user.email);
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const needsMfa = aal?.currentLevel === "aal1" && aal?.nextLevel === "aal2";
    if (!(needsMfa || devUser)) {
      redirect(Routes.heute);
    }
    startOnMfa = true;
  }

  return (
    <React.Suspense fallback={null}>
      <LoginClient key="login-flow" lockupSvg={await readLoginLockupSvg()} startOnMfa={startOnMfa} mfaEmail={user?.email ?? null} />
    </React.Suspense>
  );
}

/** Login-Animation in der Firmenfarbe des zuletzt aktiven Mandanten (Cookie), sonst Standard-Blau. */
async function readLoginLockupSvg() {
  const svg = await readFile(path.join(process.cwd(), "public/simplave-login-lockup.svg"), "utf8");
  const brand = (await cookies()).get(LOGIN_BRAND_COOKIE)?.value;
  return recolorBrandSvg(svg, brandLogoColors(brand));
}
