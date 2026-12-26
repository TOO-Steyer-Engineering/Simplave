"use client";

import { useI18n } from "@/i18n/I18nProvider";
import { PlusProBadge } from "@/components/plus/PlusProBadge";
import { markSectionComplete } from "./actions";

type Section = {
  sectionId: string;
  addonId: string;
  showBadge: boolean;
  requiredKey: string;
};

export function EmailSettingsClient({ sections }: { sections: Section[] }) {
  const { t } = useI18n();

  const sectionIdToAnchor: Record<string, string> = {
    email_plus_sync: "sync",
    email_plus_reply_to: "reply-to",
    email_plus_outbound_rules: "outbound",
  };

  return (
    <div className="divide-y divide-[var(--shell-border-subtle)]">
      {sections.map((s) => (
        <section
          key={s.sectionId}
          id={sectionIdToAnchor[s.sectionId]}
          className="py-6 first:pt-0 last:pb-0"
        >
          <div className="mb-2 flex items-center gap-2">
            <h2 className="font-medium">
              {s.sectionId === "email_plus_sync" && "Sync"}
              {s.sectionId === "email_plus_reply_to" && "Reply-To"}
              {s.sectionId === "email_plus_outbound_rules" && "Outbound-Regeln"}
            </h2>
            {s.showBadge && <PlusProBadge />}
          </div>
          <p className="text-sm text-[var(--shell-text-muted)]">{t("common.comingSoon")}</p>
          <form action={markSectionComplete}>
            <input type="hidden" name="addonId" value={s.addonId} />
            <input type="hidden" name="sectionId" value={s.sectionId} />
            <input
              type="hidden"
              name="evidence"
              value={JSON.stringify({
                manual_override: true,
                saved: true,
                updated_at: new Date().toISOString(),
              })}
            />
            <button
              type="submit"
              className="mt-3 rounded bg-[var(--theme-tint)] px-3 py-1.5 text-sm text-[var(--theme-ink)] hover:bg-[var(--color-accent-200)]"
            >
              {t("common.save")} (Mark complete)
            </button>
          </form>
        </section>
      ))}
    </div>
  );
}
