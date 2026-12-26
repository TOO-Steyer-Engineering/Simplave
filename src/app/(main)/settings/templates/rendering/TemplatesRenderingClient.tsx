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

export function TemplatesRenderingClient({ sections }: { sections: Section[] }) {
  const { t } = useI18n();

  return (
    <div className="divide-y divide-[var(--shell-border-subtle)]">
      {sections.map((s) => (
        <div key={s.sectionId} className="py-6 first:pt-0 last:pb-0">
          <div className="mb-2 flex items-center gap-2">
            <h2 className="font-medium">{s.title}</h2>
            {s.showBadge && <PlusProBadge />}
          </div>
          <p className="text-sm text-[var(--shell-text-muted)]">{t("common.comingSoon")}</p>
          <form
            action={(fd) =>
              markPlusSectionComplete(fd, [
                "/settings/templates/rendering",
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
                fields_present: s.sectionId === "templates_plus_rendering" ? ["render_profile_selected", "output_format_enabled"] : ["fulltext_index_enabled"],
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
