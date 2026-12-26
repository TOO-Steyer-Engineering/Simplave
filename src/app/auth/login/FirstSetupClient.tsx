"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useT } from "@/i18n/useT";
import { resolveFirstSetupErrorMessage } from "@/components/system/first-setup-errors";
import { FirstSetupForm } from "@/components/system/FirstSetupForm";
import { BrandWordmark } from "@/components/brand/BrandLogo";

export default function FirstSetupClient() {
  const t = useT();
  const sp = useSearchParams();
  const errorMsg = resolveFirstSetupErrorMessage(sp.get("error"), t);

  return (
    <main className="mx-auto w-full max-w-xl p-6 text-white">
      <div className="mb-6 flex justify-center">
        <BrandWordmark height={56} priority tone="light" decorative />
      </div>
      <div className="flex justify-center">
        <div className="inline-flex w-fit items-center rounded-[3px] border border-[var(--theme-brand-callout-border)]/35 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--color-accent-300)]">
          {t("auth.firstSetup.badge")}
        </div>
      </div>
      <h1 className="mt-4 text-center text-2xl font-semibold">
        {t("auth.firstSetup.title")}
      </h1>
      <p className="mx-auto mt-2 max-w-md text-center text-sm text-white/75">
        {t("auth.firstSetup.subtitle")}
      </p>

      <FirstSetupForm variant="page" errorReturnPath="/auth/login" errorMsg={errorMsg} />
    </main>
  );
}
