import Link from "next/link";

import { getServerTranslator } from "@/i18n/server";
import { INSTALLER_SURFACE_BASE } from "@/components/backgrounds/grainient-config";
import { Routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const SETUP_GRADIENT = `radial-gradient(120% 140% at 100% 0%, #2f4568 0%, #0a1638 45%, ${INSTALLER_SURFACE_BASE} 100%)`;

/**
 * Auffaelliger "Firma einrichten"-Container — dunkler Verlauf wie der
 * Datenbank-Einrichtungs-Assistent (Cyan-Akzent). Fuehrt zum First-Run-Onboarding.
 */
export async function CompanySetupCallout({
  tenantId,
  focus = false,
}: {
  tenantId?: string;
  focus?: boolean;
}) {
  const { t } = await getServerTranslator(tenantId);

  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-2xl border border-white/10 text-white shadow-lg",
        focus
          ? "flex min-h-0 w-full flex-1 flex-col items-center justify-center p-10 md:p-14"
          : "p-8",
      )}
      style={{ background: SETUP_GRADIENT }}
    >
      <div
        className={cn(
          "relative flex flex-col gap-6",
          focus
            ? "w-full max-w-2xl items-center text-center"
            : "gap-5 md:flex-row md:items-center md:justify-between",
        )}
      >
        <div className={cn("space-y-2", focus ? "max-w-xl" : "max-w-2xl")}>
          <span className="inline-flex items-center text-xs font-semibold uppercase tracking-[0.28em] text-[var(--color-accent-300)]">
            {t("dashboard.companySetup.badge")}
          </span>
          <h2 className={cn("font-semibold", focus ? "text-3xl" : "text-2xl")}>
            {t("dashboard.companySetup.title")}
          </h2>
          <p className="text-sm leading-relaxed text-white/70">
            {t("dashboard.companySetup.description")}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-center gap-3">
          <Link
            href="/onboarding"
            className="inline-flex items-center justify-center rounded-lg bg-[var(--color-accent-400)] px-5 py-3 text-sm font-semibold text-[var(--shell-text-primary)] transition-colors hover:bg-[var(--color-accent-200)]"
          >
            {t("dashboard.companySetup.cta")}
          </Link>
          <Link
            href={Routes.settings.overview}
            className="text-xs text-white/45 transition-colors hover:text-white/70"
          >
            {t("nav.settings.label")}
          </Link>
        </div>
      </div>
    </section>
  );
}
