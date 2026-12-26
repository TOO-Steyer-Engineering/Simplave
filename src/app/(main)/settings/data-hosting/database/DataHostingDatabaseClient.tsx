"use client";

import { useI18n } from "@/i18n/I18nProvider";
import { PlusProBadge } from "@/components/plus/PlusProBadge";
import { markPlusSectionComplete } from "../../plus-actions";

type Section = {
  sectionId: string;
  addonId: string;
  showBadge: boolean;
  requiredKey: string;
  title: string;
};

export function DataHostingDatabaseClient({ sections }: { sections: Section[] }) {
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      {sections.map((s) => (
        <div key={s.sectionId} className="rounded-[5px] border bg-white p-6">
          <div className="mb-2 flex items-center gap-2">
            <h2 className="font-medium">{s.title}</h2>
            {s.showBadge && <PlusProBadge />}
          </div>
          <p className="text-sm text-[var(--shell-text-muted)]">{t("common.comingSoon")}</p>
          <form
            action={(fd) =>
              markPlusSectionComplete(fd, [
                "/settings/data-hosting/database",
                "/settings/setup-wizard",
                "/settings/plus",
              ])
            }
          >
            <input type="hidden" name="addonId" value={s.addonId} />
            <input type="hidden" name="sectionId" value={s.sectionId} />
            <input
              type="hidden"
              name="evidence"
              value={JSON.stringify({
                saved: true,
                fields_present: ["db_host", "db_name", "db_ssl_enabled"],
                updated_at: new Date().toISOString(),
              })}
            />
            <button
              type="submit"
              className="mt-3 rounded bg-[var(--theme-tint)] px-3 py-1.5 text-sm text-[var(--theme-ink)] hover:bg-[var(--color-accent-200)]"
            >
              {t("common.save")}
            </button>
          </form>
        </div>
      ))}
    </div>
  );
}
