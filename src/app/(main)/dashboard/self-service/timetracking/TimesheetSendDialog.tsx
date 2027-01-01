"use client";

import * as React from "react";
import { Download, Inbox, Loader2, Mail, Share2 } from "lucide-react";

import { useMailCompose } from "@/components/mail/MailComposeProvider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { NativeSelect } from "@/components/ui/native-select";
import { useI18n } from "@/i18n/I18nProvider";
import type { TimesheetScope } from "@/lib/self-service/timesheet-scope";
import { appToast } from "@/lib/ui/app-toast";
import { cn } from "@/lib/utils";

import {
  downloadTimesheetPdfAction,
  prepareTimesheetSendAction,
  saveTimesheetRecipientAction,
  type PreparedTimesheetSend,
} from "./actions";
import { browserTimeZone } from "@/lib/regional/browser-time-zone";

const TS = "selfService.timesheet";
const RECIPIENT_KEY = "simplave.timesheet.recipient.";

type Ref = {
  employeeId: string;
  scope: TimesheetScope;
  customerId: string | null;
  periodYear: number;
  periodMonth: number;
};

function canShareFiles(): boolean {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function" || typeof navigator.canShare !== "function") {
    return false;
  }
  try {
    return navigator.canShare({ files: [new File([new Uint8Array(1)], "probe.pdf", { type: "application/pdf" })] });
  } catch {
    return false;
  }
}

type Recipient = { name: string; email: string };

/** Gerätespeicher als Rückfall, falls der Server-Eintrag (noch) fehlt. */
function readRecipient(key: string): Recipient | null {
  try {
    const raw = window.localStorage.getItem(RECIPIENT_KEY + key);
    if (!raw) return null;
    if (raw.startsWith("{")) {
      const v = JSON.parse(raw) as Partial<Recipient>;
      return typeof v.email === "string" ? { name: String(v.name ?? ""), email: v.email } : null;
    }
    return { name: "", email: raw };
  } catch {
    return null;
  }
}

function writeRecipient(key: string, value: Recipient) {
  try {
    window.localStorage.setItem(RECIPIENT_KEY + key, JSON.stringify(value));
  } catch {
    // ohne Merken weiter
  }
}

function base64ToFile(base64: string, fileName: string): File {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], fileName, { type: "application/pdf" });
}

async function waitForRemoteDraft(messageId: string, jobId: string): Promise<"done" | "failed" | "pending"> {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    const res = await fetch(
      `/api/mail/drafts/${encodeURIComponent(messageId)}/remote?jobId=${encodeURIComponent(jobId)}`,
      { cache: "no-store" },
    ).catch(() => null);
    if (!res?.ok) continue;
    const state = (await res.json()) as { status: string };
    if (state.status === "done") return "done";
    if (state.status === "failed") return "failed";
  }
  return "pending";
}

/**
 * „Stundenzettel senden“ wie bei Belegen: am Handy über das Teilen-Menü (Outlook, Mail …),
 * in Simplave schreiben, als Entwurf ins Postfach legen oder das PDF laden. Der Ansprechpartner
 * wird je Kunde auf dem Gerät gemerkt.
 */
export function TimesheetSendDialog({
  open,
  onOpenChange,
  target,
  monthLabel,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: Ref;
  monthLabel: string;
}) {
  const { t } = useI18n();
  const compose = useMailCompose();
  const [prepared, setPrepared] = React.useState<PreparedTimesheetSend | null>(null);
  const [file, setFile] = React.useState<File | null>(null);
  const [recipient, setRecipient] = React.useState("");
  const [recipientName, setRecipientName] = React.useState("");
  const [keep, setKeep] = React.useState(true);
  const [share, setShare] = React.useState(false);
  const [busy, setBusy] = React.useState<null | "draft">(null);
  const [draftDone, setDraftDone] = React.useState<null | "done" | "failed" | "pending">(null);
  const recipientKey = target.customerId ?? "month";

  React.useEffect(() => {
    if (!open) {
      setPrepared(null);
      setFile(null);
      setDraftDone(null);
      return;
    }
    setShare(canShareFiles());
    const local = readRecipient(recipientKey);
    setRecipient(local?.email ?? "");
    setRecipientName(local?.name ?? "");
    setKeep(true);
    let cancelled = false;
    void prepareTimesheetSendAction({ ...target, timeZone: browserTimeZone() }).then((res) => {
      if (cancelled) return;
      if (!res.ok) {
        appToast.error(t(res.code === "NO_LINES" ? `${TS}.errors.noLines` : `${TS}.errors.pdfFailed`));
        onOpenChange(false);
        return;
      }
      setPrepared(res);
      // Hinterlegter Ansprechpartner zuerst, sonst Gerät, sonst erster Kundenkontakt.
      const pick = res.savedRecipient ?? local ?? res.contacts[0] ?? null;
      if (pick) {
        setRecipient(pick.email);
        setRecipientName(pick.name);
      }
    });
    // PDF vorladen: iOS erlaubt das Teilen nur direkt nach dem Tippen.
    void downloadTimesheetPdfAction({ ...target, timeZone: browserTimeZone() }).then((res) => {
      if (!cancelled && res.ok) setFile(base64ToFile(res.base64, res.filename));
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur beim Öffnen
  }, [open]);

  const to = recipient.trim();
  const greetingName = recipientName.trim();
  const subject = prepared
    ? t(`${TS}.send.subject`, { employee: prepared.employeeName, month: monthLabel })
    : "";
  const bodyText = prepared
    ? t(`${TS}.send.body`, {
        greeting: greetingName ? t(`${TS}.send.greetingName`, { name: greetingName }) : t(`${TS}.send.greeting`),
        month: monthLabel,
        employee: prepared.employeeName,
        name: prepared.employeeName,
      })
    : "";
  const account = prepared?.accounts[0];

  function remember() {
    if (!to || !keep) return;
    const value = { name: recipientName.trim(), email: to };
    writeRecipient(recipientKey, value);
    void saveTimesheetRecipientAction({ employeeId: target.employeeId, customerId: target.customerId, ...value });
  }

  function doShare() {
    if (!prepared || !file) {
      appToast.info(t(`${TS}.send.loading`));
      return;
    }
    remember();
    // Teilen kennt kein „An“: Empfänger in die Zwischenablage, im Mailprogramm einfügen.
    if (to && navigator.clipboard) void navigator.clipboard.writeText(to).catch(() => undefined);
    navigator
      // Outlook am iPhone nimmt die erste Textzeile als Betreff.
      .share({ title: subject, text: `${subject}\n\n${bodyText}`, files: [file] })
      .then(() => onOpenChange(false))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        appToast.error(t(`${TS}.send.shareFailed`));
      });
  }

  function doCompose() {
    if (!prepared || !compose || !account) return;
    remember();
    compose.openCompose({
      accountId: account.id,
      to: to ? [{ address: to, name: recipientName.trim() || null }] : [],
      subject,
      bodyText,
      timesheets: [{ ...target, timeZone: browserTimeZone(), fileName: prepared.fileName }],
    });
    onOpenChange(false);
  }

  async function doDraft() {
    if (!prepared || !account) return;
    remember();
    setBusy("draft");
    try {
      const created = await fetch("/api/mail/drafts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          accountId: account.id,
          to: to ? [{ address: to, name: recipientName.trim() || null }] : [],
          subject,
          bodyText,
          timesheets: [{ ...target, timeZone: browserTimeZone() }],
        }),
      });
      const { messageId } = (await created.json().catch(() => ({}))) as { messageId?: string };
      if (!created.ok || !messageId) throw new Error(String(created.status));
      const queued = await fetch(`/api/mail/drafts/${encodeURIComponent(messageId)}/remote`, { method: "POST" });
      const { jobId } = (await queued.json().catch(() => ({}))) as { jobId?: string };
      if (!queued.ok || !jobId) throw new Error(String(queued.status));
      setDraftDone(await waitForRemoteDraft(messageId, jobId));
    } catch {
      setDraftDone("failed");
    } finally {
      setBusy(null);
    }
  }

  function doDownload() {
    if (!file) {
      appToast.info(t(`${TS}.send.loading`));
      return;
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    URL.revokeObjectURL(url);
  }

  const option = cn(
    "flex min-h-14 w-full items-center gap-3 rounded-[6px] border border-[var(--shell-border-subtle)] px-3 py-2 text-left",
    "hover:bg-muted/50 active:bg-muted disabled:cursor-not-allowed disabled:opacity-50",
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t(`${TS}.send.title`)}</DialogTitle>
        </DialogHeader>
        {!prepared ? (
          <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            {t(`${TS}.send.loading`)}
          </div>
        ) : draftDone ? (
          <p className="py-2 text-sm">
            {draftDone === "done"
              ? t(`${TS}.send.draftDone`, { account: account?.email ?? "" })
              : draftDone === "pending"
                ? t(`${TS}.send.draftPending`)
                : t(`${TS}.send.draftFailed`)}
          </p>
        ) : (
          <div className="grid gap-3">
            <p className="m-0 text-xs text-muted-foreground">{prepared.fileName}</p>
            {prepared.contacts.length > 0 ? (
              <label className="grid gap-1.5">
                <span className="text-sm font-medium">{t(`${TS}.send.pickContact`)}</span>
                <NativeSelect
                  value={prepared.contacts.some((c) => c.email === to) ? to : ""}
                  onChange={(e) => {
                    const c = prepared.contacts.find((x) => x.email === e.target.value);
                    if (c) {
                      setRecipient(c.email);
                      setRecipientName(c.name === c.email ? "" : c.name);
                    }
                  }}
                >
                  <option value="">{t(`${TS}.send.pickContactNone`)}</option>
                  {prepared.contacts.map((c) => (
                    <option key={c.email} value={c.email}>
                      {c.name === c.email ? c.email : `${c.name} · ${c.email}`}
                    </option>
                  ))}
                </NativeSelect>
              </label>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5">
                <span className="text-sm font-medium">{t(`${TS}.send.recipientName`)}</span>
                <Input
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  autoComplete="name"
                  placeholder={t(`${TS}.signDialog.signerNamePlaceholder`)}
                />
              </label>
              <label className="grid gap-1.5">
                <span className="text-sm font-medium">{t(`${TS}.send.recipient`)}</span>
                <Input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder={t(`${TS}.send.recipientPlaceholder`)}
                />
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={keep} onCheckedChange={(v) => setKeep(v === true)} />
              {t(`${TS}.send.keepRecipient`)}
            </label>
            {share ? <p className="m-0 text-xs text-muted-foreground">{t(`${TS}.send.recipientHint`)}</p> : null}
            <div className="rounded-[6px] border border-[var(--shell-border-subtle)] bg-muted/40 p-3 text-xs">
              <div className="font-semibold">{subject}</div>
              <div className="mt-1.5 whitespace-pre-line text-muted-foreground">{bodyText}</div>
            </div>
            {share ? (
              <button type="button" className={option} onClick={doShare}>
                <Share2 className="size-5 shrink-0" aria-hidden />
                <span>
                  <span className="block text-sm font-semibold">{t(`${TS}.send.share`)}</span>
                  <span className="block text-xs text-muted-foreground">{t(`${TS}.send.shareHint`)}</span>
                </span>
              </button>
            ) : null}
            {account && compose ? (
              <button type="button" className={option} onClick={doCompose}>
                <Mail className="size-5 shrink-0" aria-hidden />
                <span>
                  <span className="block text-sm font-semibold">{t(`${TS}.send.compose`)}</span>
                  <span className="block text-xs text-muted-foreground">{account.email}</span>
                </span>
              </button>
            ) : null}
            {account ? (
              <button type="button" className={option} onClick={() => void doDraft()} disabled={busy !== null}>
                {busy === "draft" ? (
                  <Loader2 className="size-5 shrink-0 animate-spin" aria-hidden />
                ) : (
                  <Inbox className="size-5 shrink-0" aria-hidden />
                )}
                <span>
                  <span className="block text-sm font-semibold">{t(`${TS}.send.draft`)}</span>
                  <span className="block text-xs text-muted-foreground">{t(`${TS}.send.draftHint`)}</span>
                </span>
              </button>
            ) : null}
            <button type="button" className={option} onClick={doDownload}>
              <Download className="size-5 shrink-0" aria-hidden />
              <span className="block text-sm font-semibold">{t(`${TS}.send.download`)}</span>
            </button>
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
