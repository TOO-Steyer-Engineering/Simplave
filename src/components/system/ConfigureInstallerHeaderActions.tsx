"use client";

import Link from "next/link";

import { ConfigureLocaleSwitcher } from "@/components/system/ConfigureLocaleSwitcher";
import { useConfigureInstallerFullyReady } from "@/components/system/configure-installer-tab-badges";
import { buttonClasses } from "@/components/ui/button-classes";
import { useT } from "@/i18n/useT";

export function ConfigureInstallerHeaderActions({
  locale,
  languageLabel,
}: {
  locale: string;
  languageLabel: string;
}) {
  const t = useT();
  const fullyReady = useConfigureInstallerFullyReady();

  return (
    <div className="flex items-center gap-2">
      {fullyReady ? (
        <Link
          href="/auth/login"
          className={buttonClasses({
            variant: "primary",
            className: "installer-primary-solid h-[34px] min-h-[34px] no-underline",
          })}
        >
          {t("configureDatabase.actions.toLogin")}
        </Link>
      ) : null}
      <ConfigureLocaleSwitcher value={locale} ariaLabel={languageLabel} />
    </div>
  );
}
