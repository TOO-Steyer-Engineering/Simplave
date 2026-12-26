"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Download, ExternalLink, FileText, Inbox, Loader2, Mail, Share2 } from "lucide-react";

import {
  markFinanceDocumentSent,
  prepareFinanceDocumentSend,
  saveFinanceMailTextFromMail,
  setFinanceSendMode,
  type FinanceSendMode,
  type PreparedFinanceDocumentSend,
} from "@/app/(main)/dashboard/finance/_actions/finance-document-send";
import { useMailCompose } from "@/components/mail/MailComposeProvider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";
import { waitForMailSend } from "@/lib/mail/wait-for-send";
import { appToast } from "@/lib/ui/app-toast";
import { cn } from "@/lib/utils";

type Step = "loading" | "choose" | "external" | "draft" | "shared";
type DraftState = { status: "saving" } | { status: "done" } | { status: "failed"; error: string } | { status: "pending" };

/** Teilen mit Dateien (iPhone/iPad, Android, Safari am Mac): Mail, Outlook, WhatsApp … */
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

/** Reines Touch-Gerät (Handy/Tablet): dort kann niemand eine .eml öffnen. */
function isTouchOnlyDevice(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(hover: none) and (pointer: coarse)").matches;
}

async function waitForRemoteDraft(messageId: string, jobId: string, timeoutMs = 60_000): Promise<DraftState> {
  const deadline = Date.now() + timeoutMs;
  let lastError = "";
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    const res = await fetch(`/api/mail/drafts/${encodeURIComponent(messageId)}/remote?jobId=${encodeURIComponent(jobId)}`, { cache: "no-store" }).catch(
      () => null,
    );
    if (!res?.ok) continue;
    const state = (await res.json()) as { status: string; error: string | null };
    if (state.status === "done") return { status: "done" };
    if (state.status === "failed") return { status: "failed", error: state.error ?? "" };
    lastError = state.error ?? "";
  }
  return lastError ? { status: "failed", error: lastError } : { status: "pending" };
}

/**
 * „Beleg senden“: Mail in Simplave schreiben, als Entwurf ins eigene Postfach legen (Outlook/Apple
 * Mail am Handy und PC), über das Teilen-Menü des Geräts mit PDF weitergeben oder am Computer als
 * .eml öffnen. Eine gemerkte Auswahl überspringt die Frage, sofern sie auf diesem Gerät geht.
 */
export function FinanceDocumentSendDialog({
  kind,
  documentId,
  typeLabel,
  open,
  onOpenChange,
  onSent,
}: {
  /** „reminder“: Zahlungserinnerung als Mail zur Rechnung (documentId = Rechnung). */
  kind: "offer" | "order" | "invoice" | "reminder" | "purchase_order";
  documentId: string;
  typeLabel: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Beleg ist als gesendet markiert (Seite neu laden). */
  onSent: () => void;
}) {
  const t = useT();
  const compose = useMailCompose();
  const [step, setStep] = useState<Step>("loading");
  const [prepared, setPrepared] = useState<PreparedFinanceDocumentSend | null>(null);
  const [choice, setChoice] = useState<FinanceSendMode>("simplave");
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  // Zahlungserinnerung: Rechnung als PDF anhängen (abwählbar).
  const [attachPdf, setAttachPdf] = useState(true);
  const [draft, setDraft] = useState<DraftState>({ status: "saving" });
  // Teilen braucht das PDF schon vor dem Tippen (iOS erlaubt das Teilen nur direkt nach dem Tippen).
  const [shareFile, setShareFile] = useState<File | null>(null);
  const [device, setDevice] = useState({ share: false, touchOnly: false });
  const autoRan = useRef(false);
  const isReminder = kind === "reminder";

  const emlHref = `/api/finance/documents/eml?kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(documentId)}${
    isReminder && !attachPdf ? "&attach=0" : ""
  }`;
  const pdfKind = isReminder ? "invoice" : kind;
  const pdfHref = `/api/finance/documents/pdf?kind=${encodeURIComponent(pdfKind)}&id=${encodeURIComponent(documentId)}`;
  const withAttachment = !isReminder || attachPdf;

  useEffect(() => {
    setDevice({ share: canShareFiles(), touchOnly: isTouchOnlyDevice() });
  }, []);

  async function markSent() {
    setBusy(true);
    const result = await markFinanceDocumentSent(kind, documentId).catch(() => ({ ok: false as const, error: "financeMail.send.failed" }));
    setBusy(false);
    if (!result.ok) {
      appToast.error(t(result.error));
      return;
    }
    appToast.success(t("financeMail.send.markedSent"));
    onOpenChange(false);
    onSent();
  }

  function clickDownload(href: string) {
    const a = document.createElement("a");
    a.href = href;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function downloadEml() {
    clickDownload(emlHref);
  }

  function recipientLine(data: PreparedFinanceDocumentSend): string {
    return data.to.map((r) => r.address).join(", ");
  }

  function openInSimplave(data: PreparedFinanceDocumentSend) {
    if (!compose) return;
    if (data.to.length === 0) appToast.info(t("financeMail.send.noRecipient"));
    compose.openCompose({
      accountId: data.accounts[0]?.id,
      to: data.to,
      subject: data.subject,
      bodyText: data.bodyText,
      financeDocuments: withAttachment ? [{ kind: data.attachKind, id: data.documentId, fileName: data.fileName }] : [],
      entityLink: data.vendorId
        ? { entityType: "supplier", entityId: data.vendorId }
        : data.customerId
          ? { entityType: "customer", entityId: data.customerId }
          : undefined,
      // Erst als gesendet markieren, wenn das Postfach die Mail angenommen hat.
      onSent: (messageId) => {
        void (async () => {
          if (messageId) {
            appToast.info(t("financeMail.send.sending"));
            const outcome = await waitForMailSend(messageId);
            if (outcome.status === "error") {
              appToast.error(
                t(outcome.final ? "financeMail.send.mailFailed" : "financeMail.send.mailRetrying", {
                  error: outcome.error.slice(0, 300),
                }),
              );
              return;
            }
            if (outcome.status === "pending") {
              appToast.info(t("financeMail.send.mailPending"));
              return;
            }
          }
          const result = await markFinanceDocumentSent(data.kind, data.documentId);
          if (result.ok) {
            appToast.success(t("financeMail.send.mailSentMarked"));
            onSent();
          } else appToast.error(t(result.error));
        })();
      },
      saveTemplate: data.canSaveTemplate
        ? async (subject, bodyText) =>
            (await saveFinanceMailTextFromMail(data.kind, data.locale, subject, bodyText, data.values)).ok
        : undefined,
    });
    onOpenChange(false);
  }

  /** Entwurf mit PDF anlegen und vom Mail-Dienst in den Entwürfe-Ordner des Postfachs legen lassen. */
  async function saveDraftToMailbox(data: PreparedFinanceDocumentSend) {
    const account = data.accounts[0];
    if (!account) return;
    setStep("draft");
    setDraft({ status: "saving" });
    try {
      const created = await fetch("/api/mail/drafts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          accountId: account.id,
          to: data.to,
          subject: data.subject,
          bodyText: data.bodyText,
          financeDocuments: withAttachment ? [{ kind: data.attachKind, id: data.documentId, fileName: data.fileName }] : [],
        }),
      });
      const { messageId } = (await created.json().catch(() => ({}))) as { messageId?: string; error?: string };
      if (!created.ok || !messageId) throw new Error(`HTTP ${created.status}`);
      const queued = await fetch(`/api/mail/drafts/${encodeURIComponent(messageId)}/remote`, { method: "POST" });
      const { jobId, error } = (await queued.json().catch(() => ({}))) as { jobId?: string; error?: string };
      if (!queued.ok || !jobId) throw new Error(error ?? `HTTP ${queued.status}`);
      setDraft(await waitForRemoteDraft(messageId, jobId));
    } catch (error) {
      setDraft({ status: "failed", error: error instanceof Error ? error.message : String(error) });
    }
  }

  /** Teilen-Menü des Geräts mit PDF; Empfänger landet in der Zwischenablage (Teilen kennt kein „An“). */
  function shareDocument(data: PreparedFinanceDocumentSend) {
    if (withAttachment && !shareFile) {
      appToast.info(t("financeMail.send.shareLoading"));
      return;
    }
    const recipients = recipientLine(data);
    if (recipients && navigator.clipboard) void navigator.clipboard.writeText(recipients).catch(() => undefined);
    const payload: ShareData = { title: data.subject, text: data.bodyText };
    if (withAttachment && shareFile) payload.files = [shareFile];
    navigator
      .share(payload)
      .then(() => setStep("shared"))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        appToast.error(t("financeMail.send.shareFailed"));
      });
  }

  function available(mode: FinanceSendMode, data: PreparedFinanceDocumentSend | null): boolean {
    const hasAccount = Boolean(data && data.accounts.length > 0);
    if (mode === "simplave") return hasAccount && Boolean(compose);
    if (mode === "draft") return hasAccount;
    if (mode === "share") return device.share;
    return !device.touchOnly;
  }

  function run(mode: FinanceSendMode, data: PreparedFinanceDocumentSend) {
    if (mode === "simplave" && available("simplave", data)) {
      openInSimplave(data);
      return;
    }
    if (mode === "draft" && available("draft", data)) {
      void saveDraftToMailbox(data);
      return;
    }
    if (mode === "share" && available("share", data)) {
      shareDocument(data);
      return;
    }
    downloadEml();
    setStep("external");
  }

  // Beim Öffnen: Beleg versandfertig machen und Text laden; gemerkter Weg läuft direkt.
  useEffect(() => {
    if (!open) {
      setStep("loading");
      setPrepared(null);
      setRemember(false);
      setAttachPdf(true);
      setShareFile(null);
      autoRan.current = false;
      return;
    }
    let cancelled = false;
    const share = canShareFiles();
    const touchOnly = isTouchOnlyDevice();
    void prepareFinanceDocumentSend(kind, documentId).then((data) => {
      if (cancelled) return;
      if (!data.ok) {
        appToast.error(t(data.error));
        onOpenChange(false);
        return;
      }
      setPrepared(data);
      const hasAccount = data.accounts.length > 0;
      const fallback: FinanceSendMode = touchOnly
        ? share
          ? "share"
          : hasAccount
            ? "draft"
            : "simplave"
        : hasAccount && compose
          ? "simplave"
          : "external";
      const remembered = data.mode;
      const rememberedWorks =
        remembered === "simplave"
          ? hasAccount && Boolean(compose)
          : remembered === "draft"
            ? hasAccount
            : remembered === "share"
              ? share
              : remembered === "external"
                ? !touchOnly
                : false;
      setChoice(rememberedWorks && remembered ? remembered : fallback);
      // Teilen braucht ein Tippen; ein gemerktes „Teilen“ wird nur vorausgewählt.
      if (!isReminder && rememberedWorks && remembered && remembered !== "share" && !autoRan.current) {
        autoRan.current = true;
        run(remembered, data);
        return;
      }
      setStep("choose");
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur beim Öffnen
  }, [open, kind, documentId]);

  // PDF fürs Teilen vorladen, sobald Teilen auf diesem Gerät geht.
  useEffect(() => {
    if (!open || !prepared || !device.share || shareFile) return;
    let cancelled = false;
    void fetch(pdfHref, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok || cancelled) return;
        const blob = await res.blob();
        if (!cancelled) setShareFile(new File([blob], prepared.fileName, { type: "application/pdf" }));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open, prepared, device.share, shareFile, pdfHref]);

  function next() {
    if (!prepared) return;
    // Erst ausführen (Teilen muss direkt auf das Tippen folgen), dann die Auswahl merken.
    run(choice, prepared);
    if (remember) void setFinanceSendMode(choice);
  }

  const number = prepared?.values.nummer ?? "";
  const accountEmail = prepared?.accounts[0]?.email ?? "";
  const hasAccount = Boolean(prepared && prepared.accounts.length > 0);
  const options: { mode: FinanceSendMode; icon: typeof Mail; title: string; hint: string; disabled: boolean }[] = [
    {
      mode: "simplave",
      icon: Mail,
      title: t("financeMail.send.inApp"),
      hint: available("simplave", prepared)
        ? t("financeMail.send.inAppHint", { address: accountEmail })
        : t("financeMail.send.inAppNoAccount"),
      disabled: !available("simplave", prepared),
    },
    {
      mode: "draft",
      icon: Inbox,
      title: t("financeMail.send.draft"),
      hint: hasAccount ? t("financeMail.send.draftHint", { address: accountEmail }) : t("financeMail.send.inAppNoAccount"),
      disabled: !hasAccount,
    },
    ...(device.share
      ? [
          {
            mode: "share" as const,
            icon: Share2,
            title: t("financeMail.send.share"),
            hint: t("financeMail.send.shareHint"),
            disabled: false,
          },
        ]
      : []),
    ...(!device.touchOnly
      ? [
          {
            mode: "external" as const,
            icon: ExternalLink,
            title: t("financeMail.send.external"),
            hint: t("financeMail.send.externalDesktopHint"),
            disabled: false,
          },
        ]
      : []),
  ];

  const confirmFooter = (
    <>
      <button
        type="button"
        className="text-xs whitespace-nowrap text-[var(--theme-link)] hover:underline"
        onClick={() => (step === "external" ? downloadEml() : clickDownload(`${pdfHref}&download=1`))}
      >
        {step === "external" ? t("financeMail.send.downloadAgain") : t("financeMail.send.downloadPdf")}
      </button>
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          {t("financeMail.send.notYet")}
        </Button>
        <Button type="button" disabled={busy} data-send-confirm onClick={() => void markSent()}>
          {t("financeMail.send.yesMarkSent")}
        </Button>
      </div>
    </>
  );

  return (
    <Dialog open={open && step !== "loading"} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" data-finance-send-dialog>
        <DialogHeader>
          <DialogTitle>{t("financeMail.send.title", { type: typeLabel, number })}</DialogTitle>
        </DialogHeader>

        {step === "choose" ? (
          <div className="grid gap-2.5" role="radiogroup" aria-label={t("financeMail.send.title", { type: typeLabel, number })}>
            {options.map(({ mode, icon: Icon, title, hint, disabled }) => (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={choice === mode}
                disabled={disabled}
                data-send-mode={mode}
                onClick={() => setChoice(mode)}
                className={cn(
                  "grid grid-cols-[2.25rem_1fr] gap-3 rounded-[5px] border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                  choice === mode && !disabled
                    ? "border-[var(--theme-brand-primary)] bg-[var(--theme-badge-soft-bg)] shadow-[inset_0_0_0_1px_var(--theme-brand-primary)]"
                    : "border-[var(--shell-border-subtle)] hover:bg-muted/40",
                )}
              >
                <span
                  className={cn(
                    "grid size-9 place-items-center rounded-[5px] bg-muted",
                    choice === mode && !disabled && "text-[var(--theme-brand-primary)]",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{title}</span>
                  <span className="block text-xs leading-snug text-[var(--shell-text-secondary)]">{hint}</span>
                  {(mode === "simplave" || mode === "draft") && disabled ? (
                    <Link href={Routes.mail.settings} className="ui-link mt-1 inline-block text-xs">
                      {t("financeMail.send.connectMailbox")}
                    </Link>
                  ) : null}
                </span>
              </button>
            ))}
            {isReminder ? (
              <label className="mt-1 flex items-center gap-2 text-sm" data-send-attach-invoice>
                <Checkbox checked={attachPdf} onCheckedChange={(v) => setAttachPdf(v === true)} />
                {t("financeMail.send.attachInvoice")}
                {prepared ? (
                  <span className="truncate text-xs text-[var(--shell-text-muted)]">{prepared.fileName}</span>
                ) : null}
              </label>
            ) : null}
            <label className="mt-1 flex items-center gap-2 text-xs text-[var(--shell-text-secondary)]">
              <Checkbox checked={remember} onCheckedChange={(v) => setRemember(v === true)} />
              {t("financeMail.send.remember")}
            </label>
          </div>
        ) : null}

        {step === "external" ? (
          <div className="grid gap-3 text-sm">
            <div className="flex items-start gap-3 rounded-[5px] border border-[var(--shell-border-subtle)] bg-muted/30 p-3">
              <Download className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                <span className="block font-semibold">{t("financeMail.send.emlTitle")}</span>
                <span className="block text-xs text-[var(--shell-text-secondary)]">{t("financeMail.send.emlHint")}</span>
              </span>
            </div>
            <p className="m-0">{t("financeMail.send.askSent")}</p>
          </div>
        ) : null}

        {step === "draft" ? (
          <div className="grid gap-3 text-sm" data-send-draft-state={draft.status}>
            <div className="flex items-start gap-3 rounded-[5px] border border-[var(--shell-border-subtle)] bg-muted/30 p-3">
              {draft.status === "saving" ? (
                <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin" aria-hidden />
              ) : (
                <Inbox className="mt-0.5 size-4 shrink-0" aria-hidden />
              )}
              <span>
                <span className="block font-semibold">
                  {draft.status === "saving"
                    ? t("financeMail.send.draftSaving")
                    : draft.status === "done"
                      ? t("financeMail.send.draftDone", { address: accountEmail })
                      : draft.status === "failed"
                        ? t("financeMail.send.draftFailed", { error: draft.error.slice(0, 300) })
                        : t("financeMail.send.draftPending")}
                </span>
                {draft.status === "done" ? (
                  <span className="block text-xs text-[var(--shell-text-secondary)]">{t("financeMail.send.draftDoneHint")}</span>
                ) : null}
              </span>
            </div>
            {draft.status === "done" || draft.status === "pending" ? <p className="m-0">{t("financeMail.send.askSent")}</p> : null}
          </div>
        ) : null}

        {step === "shared" ? (
          <div className="grid gap-3 text-sm">
            <div className="flex items-start gap-3 rounded-[5px] border border-[var(--shell-border-subtle)] bg-muted/30 p-3">
              <FileText className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                <span className="block font-semibold">{t("financeMail.send.shareDone")}</span>
                {prepared && recipientLine(prepared) ? (
                  <span className="block text-xs text-[var(--shell-text-secondary)]">
                    {t("financeMail.send.shareDoneHint", { address: recipientLine(prepared) })}
                  </span>
                ) : null}
              </span>
            </div>
            <p className="m-0">{t("financeMail.send.askSent")}</p>
          </div>
        ) : null}

        <DialogFooter className="items-center sm:justify-between">
          {step === "choose" ? (
            <>
              <button
                type="button"
                className="text-xs whitespace-nowrap text-[var(--theme-link)] hover:underline disabled:opacity-60"
                disabled={busy}
                data-send-mark-only
                onClick={() => void markSent()}
              >
                {t("financeMail.send.markWithoutMail")}
              </button>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  {t("common.cancel")}
                </Button>
                <Button
                  type="button"
                  disabled={busy || (choice === "share" && withAttachment && !shareFile)}
                  data-send-next
                  onClick={next}
                >
                  {choice === "share" && withAttachment && !shareFile ? t("financeMail.send.shareLoading") : t("financeMail.send.next")}
                </Button>
              </div>
            </>
          ) : step === "draft" && draft.status === "saving" ? (
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("financeMail.send.closeDialog")}
            </Button>
          ) : step === "draft" && draft.status === "failed" ? (
            <>
              <span />
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setStep("choose")}>
                  {t("common.back")}
                </Button>
                <Button type="button" onClick={() => prepared && void saveDraftToMailbox(prepared)}>
                  {t("financeMail.send.retry")}
                </Button>
              </div>
            </>
          ) : (
            confirmFooter
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
