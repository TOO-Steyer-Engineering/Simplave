"use client";

import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { PasswordInput } from "@/components/ui/password-input";
import { useT } from "@/i18n/useT";

import { saveSystemMailAction, sendSystemTestMailAction, type SystemMailActionResult } from "./actions";

type Props = {
  envConfigured: boolean;
  initial: {
    host: string;
    port: number;
    security: "tls" | "starttls";
    user: string;
    hasPassword: boolean;
    fromAddress: string;
    fromName: string;
  };
};

export function SystemMailForm({ envConfigured, initial }: Props) {
  const t = useT();
  const formRef = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState<"save" | "test" | null>(null);
  const [result, setResult] = useState<SystemMailActionResult | null>(null);

  async function run(kind: "save" | "test") {
    if (!formRef.current) return;
    setBusy(kind);
    setResult(null);
    const data = new FormData(formRef.current);
    try {
      setResult(kind === "save" ? await saveSystemMailAction(data) : await sendSystemTestMailAction(data));
    } finally {
      setBusy(null);
    }
  }

  function resultText(r: SystemMailActionResult): string {
    if (r.ok) return t(`settings.systemMail.result.${r.message}`);
    if (r.error.startsWith("send_failed:")) return `${t("settings.systemMail.error.sendFailed")} ${r.error.slice("send_failed:".length)}`;
    return t(`settings.systemMail.error.${r.error === "incomplete" ? "incomplete" : r.error === "no_recipient" ? "noRecipient" : "forbidden"}`);
  }

  return (
    <form
      ref={formRef}
      className="max-w-2xl space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        void run("save");
      }}
    >
      {envConfigured ? (
        <p className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)] px-3 py-2 text-sm">
          {t("settings.systemMail.envHint")}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
        <div className="space-y-1.5">
          <Label htmlFor="system-mail-host">{t("settings.systemMail.host")}</Label>
          <Input id="system-mail-host" name="host" defaultValue={initial.host} placeholder="smtp.hostinger.com" autoComplete="off" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="system-mail-port">{t("settings.systemMail.port")}</Label>
          <Input id="system-mail-port" name="port" type="number" min={1} max={65535} defaultValue={initial.port} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="system-mail-security">{t("settings.systemMail.security")}</Label>
          <NativeSelect id="system-mail-security" name="security" defaultValue={initial.security}>
            <NativeSelectOption value="starttls">STARTTLS (587)</NativeSelectOption>
            <NativeSelectOption value="tls">SSL/TLS (465)</NativeSelectOption>
          </NativeSelect>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="system-mail-user">{t("settings.systemMail.user")}</Label>
          <Input id="system-mail-user" name="user" defaultValue={initial.user} autoComplete="off" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="system-mail-password">{t("settings.systemMail.password")}</Label>
          <PasswordInput
            id="system-mail-password"
            name="password"
            autoComplete="new-password"
            placeholder={initial.hasPassword ? t("settings.systemMail.passwordKept") : ""}
            showLabel={t("auth.firstSetup.showPassword")}
            hideLabel={t("auth.firstSetup.hidePassword")}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="system-mail-from">{t("settings.systemMail.fromAddress")}</Label>
          <Input id="system-mail-from" name="fromAddress" type="email" defaultValue={initial.fromAddress} placeholder="no-reply@firma.de" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="system-mail-from-name">{t("settings.systemMail.fromName")}</Label>
          <Input id="system-mail-from-name" name="fromName" defaultValue={initial.fromName} />
        </div>
      </div>

      <p className="text-sm text-[var(--shell-text-secondary)]">{t("settings.systemMail.usageHint")}</p>

      {result ? (
        <div
          role="status"
          className={
            result.ok
              ? "rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-3 py-2 text-sm text-[var(--status-ok-fg)]"
              : "rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-3 py-2 text-sm break-words text-[var(--status-bad-fg)]"
          }
        >
          {resultText(result)}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="default" size="sm" disabled={busy !== null}>
          {busy === "save" ? t("settings.systemMail.saving") : t("settings.systemMail.save")}
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={busy !== null} onClick={() => void run("test")}>
          {busy === "test" ? t("settings.systemMail.testing") : t("settings.systemMail.sendTest")}
        </Button>
      </div>
    </form>
  );
}
