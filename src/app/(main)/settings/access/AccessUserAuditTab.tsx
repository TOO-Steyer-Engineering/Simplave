"use client";

import { History } from "lucide-react";

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useLocale, useT } from "@/i18n/useT";
import type { ManagedUserAuditEntry } from "@/lib/settings/managed-user-admin.types";
import {
  formatAuditChangeValue,
  formatAuditTimestamp,
  resolveAuditActionLabel,
  resolveAuditFieldLabel,
  visibleAuditChangeEntries,
} from "@/lib/settings/managed-user-audit-display";

type Props = {
  entries: ManagedUserAuditEntry[];
  lastSignInAt?: string | null;
  mfaEnrolled?: boolean;
  mfaEnrolledAt?: string | null;
};

export function AccessUserAuditTab({
  entries,
  lastSignInAt = null,
  mfaEnrolled = false,
  mfaEnrolledAt = null,
}: Props) {
  const t = useT();
  const locale = useLocale();
  const hasStatusSummary = Boolean(lastSignInAt) || mfaEnrolled || mfaEnrolledAt;

  if (entries.length === 0 && !hasStatusSummary) {
    return (
      <Empty className="min-h-64 border border-[var(--shell-border-subtle)]">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <History />
          </EmptyMedia>
          <EmptyTitle>{t("settings.access.audit.emptyTitle")}</EmptyTitle>
          <EmptyDescription>{t("settings.access.audit.emptyDescription")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {hasStatusSummary ? (
        <section
          className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-3"
          aria-label={t("settings.access.audit.statusTitle")}
        >
          <h3 className="text-sm font-medium text-[var(--shell-text-primary)]">
            {t("settings.access.audit.statusTitle")}
          </h3>
          <dl className="mt-2 grid gap-1 text-xs">
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-muted-foreground">{t("settings.access.audit.lastSignIn")}</dt>
              <dd className="text-[var(--shell-text-primary)]">
                {lastSignInAt
                  ? formatAuditTimestamp(lastSignInAt, locale)
                  : t("settings.access.audit.never")}
              </dd>
            </div>
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-muted-foreground">{t("settings.access.audit.twoFactor")}</dt>
              <dd className="text-[var(--shell-text-primary)]">
                {mfaEnrolled
                  ? mfaEnrolledAt
                    ? t("settings.access.audit.twoFactorActiveSince", {
                        date: formatAuditTimestamp(mfaEnrolledAt, locale),
                      })
                    : t("settings.access.audit.twoFactorActive")
                  : t("settings.access.audit.twoFactorInactive")}
              </dd>
            </div>
          </dl>
        </section>
      ) : null}

      {entries.length === 0 ? (
        <Empty className="min-h-48 border border-[var(--shell-border-subtle)]">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <History />
            </EmptyMedia>
            <EmptyTitle>{t("settings.access.audit.emptyTitle")}</EmptyTitle>
            <EmptyDescription>{t("settings.access.audit.emptyDescription")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ScrollArea className="max-h-[32rem]">
          <ul className="flex flex-col gap-2" aria-label={t("settings.access.audit.title")}>
            {entries.map((entry) => {
              const changeEntries = visibleAuditChangeEntries(entry.changes);
              return (
                <li
                  key={entry.id}
                  className="flex flex-col gap-1 rounded-[5px] border border-[var(--shell-border-subtle)] p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[var(--shell-text-primary)]">
                      {resolveAuditActionLabel(entry, t)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatAuditTimestamp(entry.createdAt, locale)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t("settings.access.audit.actorLabel", {
                      actor:
                        entry.actorDisplayName ??
                        entry.actorUserId ??
                        t("settings.access.audit.actorUnknown"),
                    })}
                  </p>
                  {changeEntries.length > 0 ? (
                    <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
                      {changeEntries.map(([key, value]) => (
                        <div key={key} className="col-span-2 grid grid-cols-[auto_1fr] gap-x-3">
                          <dt className="text-muted-foreground">
                            {resolveAuditFieldLabel(key, t)}
                          </dt>
                          <dd className="truncate text-[var(--shell-text-primary)]">
                            {formatAuditChangeValue(key, value, t)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </ScrollArea>
      )}
    </div>
  );
}
