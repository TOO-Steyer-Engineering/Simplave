"use client";

import { useState } from "react";
import { Copy } from "lucide-react";

import { Button, ButtonLink } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { Routes } from "@/lib/routes";

import { createLinkForPasswordRequestAction, dismissPasswordRequestAction } from "./actions";

export type PasswordRequestRow = {
  id: string;
  user_id: string | null;
  name: string;
  email: string;
  ip: string | null;
  status: "open" | "link_created" | "dismissed";
  requested_at: string;
  handled_at: string | null;
};

export function PasswordRequestsClient({ rows, mailConfigured }: { rows: PasswordRequestRow[]; mailConfigured: boolean }) {
  const t = useT();
  const { dateTime } = useRegionalFormatters();
  const [busy, setBusy] = useState<string | null>(null);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState<string | null>(null);
  const [done, setDone] = useState<Partial<Record<string, "link_created" | "dismissed">>>({});

  async function createLink(id: string) {
    setBusy(id);
    setErrors((e) => ({ ...e, [id]: "" }));
    const result = await createLinkForPasswordRequestAction(id);
    setBusy(null);
    if (result.ok && result.link) {
      setLinks((l) => ({ ...l, [id]: result.link! }));
      setDone((d) => ({ ...d, [id]: "link_created" }));
    } else {
      setErrors((e) => ({ ...e, [id]: t("settings.passwordRequests.error") }));
    }
  }

  async function dismiss(id: string) {
    setBusy(id);
    const result = await dismissPasswordRequestAction(id);
    setBusy(null);
    if (result.ok) setDone((d) => ({ ...d, [id]: "dismissed" }));
    else setErrors((e) => ({ ...e, [id]: t("settings.passwordRequests.error") }));
  }

  async function copy(id: string, link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(id);
    } catch {
      setCopied(null);
    }
  }

  const open = rows.filter((r) => r.status === "open" && !done[r.id]);

  return (
    <div className="space-y-5">
      {!mailConfigured ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)] px-3 py-2 text-sm">
          <span>{t("settings.passwordRequests.noMailHint")}</span>
          <ButtonLink href={Routes.settings.dataHosting.mail} variant="outline" size="sm">
            {t("settings.systemMail.open")}
          </ButtonLink>
        </div>
      ) : null}

      {rows.length === 0 ? <p className="text-sm text-[var(--shell-text-secondary)]">{t("settings.passwordRequests.empty")}</p> : null}

      {open.length === 0 && rows.length > 0 && Object.keys(links).length === 0 ? (
        <p className="text-sm text-[var(--shell-text-secondary)]">{t("settings.passwordRequests.noneOpen")}</p>
      ) : null}

      <ul className="divide-y divide-[var(--shell-border-subtle)] rounded-[5px] border border-[var(--shell-border-subtle)]">
        {rows.map((row) => {
          const status = done[row.id] ?? row.status;
          const link = links[row.id];
          return (
            <li key={row.id} className="space-y-2 px-3 py-3 text-sm">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{row.name}</div>
                  <div className="text-xs text-[var(--shell-text-muted)]">
                    {row.email} · {t("settings.passwordRequests.requestedAt", { date: dateTime(row.requested_at) })}
                    {row.ip ? ` · IP ${row.ip}` : ""}
                  </div>
                </div>
                {status === "open" ? (
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="default" size="sm" disabled={busy === row.id} onClick={() => void createLink(row.id)}>
                      {t("settings.passwordRequests.createLink")}
                    </Button>
                    <Button type="button" variant="outline" size="sm" disabled={busy === row.id} onClick={() => void dismiss(row.id)}>
                      {t("settings.passwordRequests.dismiss")}
                    </Button>
                  </div>
                ) : (
                  <span className="rounded-[3px] border border-[var(--shell-border-subtle)] px-2 py-0.5 text-xs text-[var(--shell-text-secondary)]">
                    {t(`settings.passwordRequests.status.${status}`)}
                  </span>
                )}
              </div>
              {link ? (
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <code className="min-w-0 flex-1 rounded-[5px] bg-[var(--shell-muted-bg)] px-2 py-1 text-xs break-all">{link}</code>
                    <Button type="button" variant="outline" size="sm" onClick={() => void copy(row.id, link)}>
                      <Copy className="size-4" aria-hidden />
                      {copied === row.id ? t("settings.passwordRequests.copied") : t("settings.passwordRequests.copy")}
                    </Button>
                  </div>
                  <p className="text-xs text-[var(--shell-text-secondary)]">{t("settings.passwordRequests.linkHint")}</p>
                </div>
              ) : null}
              {errors[row.id] ? <p className="text-xs text-[var(--status-bad-fg)]">{errors[row.id]}</p> : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
