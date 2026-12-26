"use client";

import { useT } from "@/i18n/useT";
import type { CrmLeadActivity } from "@/lib/crm/types";

type Props = {
  activities: CrmLeadActivity[];
};

export function LeadActivityTimeline({ activities }: Props) {
  const t = useT();

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold">{t("crm.activities.timeline")}</h2>
      <ol className="space-y-3">
        {activities.map((a) => (
          <li key={a.id} className="border-l-2 border-muted pl-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>{new Date(a.created_at).toLocaleString()}</span>
              <span>{t(`crm.activityType.${a.activity_type}`)}</span>
            </div>
            {a.title ? <p className="text-sm font-medium">{a.title}</p> : null}
            {a.body ? <p className="text-sm text-muted-foreground whitespace-pre-wrap">{a.body}</p> : null}
            {a.due_at ? (
              <p className="text-xs text-muted-foreground">
                {t("crm.activities.dueAt")}: {new Date(a.due_at).toLocaleString()}
              </p>
            ) : null}
          </li>
        ))}
        {activities.length === 0 ? (
          <li className="text-sm text-muted-foreground">{t("crm.activities.empty")}</li>
        ) : null}
      </ol>
    </section>
  );
}
