"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useI18n } from "@/i18n/I18nProvider";

import { revokeClaudeConnection, saveClaudeEnabled } from "./actions";

export type ClaudeConnectionRow = {
  id: string;
  client_name: string | null;
  created_at: string;
  last_used_at: string | null;
};

export function ClaudeSettingsClient(props: {
  canManage: boolean;
  enabled: boolean;
  endpoint: string;
  connections: ClaudeConnectionRow[];
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [enabled, setEnabled] = useState(props.enabled);
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const when = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }) : "—";

  return (
    <div className="grid max-w-2xl gap-6 text-sm">
      <p className="m-0">{t("mcp.settings.intro")}</p>

      <section className="grid gap-2">
        <h3 className="m-0 font-medium">{t("mcp.settings.switchTitle")}</h3>
        {props.canManage ? (
          <form
            className="grid gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              setPending(true);
              setMsg(null);
              const r = await saveClaudeEnabled(enabled);
              setPending(false);
              setMsg(r.ok ? t("mcp.settings.saved") : t("mcp.settings.error"));
              if (r.ok) router.refresh();
            }}
          >
            <label className="flex items-center gap-2">
              <Checkbox checked={enabled} onCheckedChange={(c) => setEnabled(Boolean(c))} />
              {t("mcp.settings.enabledLabel")}
            </label>
            <p className="m-0 text-[var(--shell-text-secondary)]">{t("mcp.settings.enabledHint")}</p>
            {msg ? <p className="m-0">{msg}</p> : null}
            <div>
              <Button type="submit" size="sm" disabled={pending || enabled === props.enabled}>
                {t("common.save")}
              </Button>
            </div>
          </form>
        ) : (
          <p className="m-0">{props.enabled ? t("mcp.settings.statusOn") : t("mcp.settings.statusOff")}</p>
        )}
      </section>

      <section className="grid gap-2">
        <h3 className="m-0 font-medium">{t("mcp.settings.addressTitle")}</h3>
        <div className="flex flex-wrap items-center gap-2">
          <code className="rounded-[4px] border border-[var(--shell-border-subtle)] px-2 py-1" data-mcp-endpoint>
            {props.endpoint}
          </code>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              void navigator.clipboard?.writeText(props.endpoint).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              });
            }}
          >
            {copied ? t("mcp.settings.copied") : t("mcp.settings.copy")}
          </Button>
        </div>
        <ol className="m-0 grid list-decimal gap-1 pl-5">
          <li>{t("mcp.settings.step1")}</li>
          <li>{t("mcp.settings.step2")}</li>
          <li>{t("mcp.settings.step3")}</li>
        </ol>
        <p className="m-0 text-[var(--shell-text-secondary)]">{t("mcp.settings.codeHint")}</p>
        <code className="block overflow-x-auto rounded-[4px] border border-[var(--shell-border-subtle)] px-2 py-1">
          claude mcp add --transport http simplave {props.endpoint}
        </code>
      </section>

      <section className="grid gap-2">
        <h3 className="m-0 font-medium">{t("mcp.settings.safetyTitle")}</h3>
        <ul className="m-0 grid list-disc gap-1 pl-5">
          <li>{t("mcp.connect.pointRights")}</li>
          <li>{t("mcp.connect.pointDrafts")}</li>
          <li>{t("mcp.settings.pointAudit")}</li>
        </ul>
      </section>

      <section className="grid gap-2">
        <h3 className="m-0 font-medium">{t("mcp.settings.connectionsTitle")}</h3>
        {props.connections.length === 0 ? (
          <p className="m-0 text-[var(--shell-text-secondary)]">{t("mcp.settings.noConnections")}</p>
        ) : (
          <ul className="m-0 grid list-none gap-2 p-0" data-mcp-connections>
            {props.connections.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[var(--shell-border-subtle)] px-3 py-2"
              >
                <span>
                  <span className="block font-medium">{c.client_name || "Claude"}</span>
                  <span className="block text-xs text-[var(--shell-text-secondary)]">
                    {t("mcp.settings.connectedAt", { date: when(c.created_at) })} ·{" "}
                    {t("mcp.settings.lastUsed", { date: when(c.last_used_at) })}
                  </span>
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    const r = await revokeClaudeConnection(c.id);
                    setMsg(r.ok ? t("mcp.settings.revoked") : t("mcp.settings.error"));
                    if (r.ok) router.refresh();
                  }}
                >
                  {t("mcp.settings.revoke")}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
