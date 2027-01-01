"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FileText, Paperclip } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
// Bild- und Tabellen-Knoten sind zwingend: StarterKit kennt beide nicht, und
// setContent verwirft still alles, was das Schema nicht kennt — eine Signatur
// mit Logo oder Tabellenlayout wuerde sonst spurlos verschwinden.
import Image from "@tiptap/extension-image";
// TableKit buendelt Tabelle, Zeile, Zelle und Kopfzelle in einer Erweiterung.
import { TableKit } from "@tiptap/extension-table";

import { useI18n } from "@/i18n/I18nProvider";
import { useIsMobile } from "@/hooks/use-mobile";
import { MOBILE_TAP_SECONDARY_CONTROL_CLASS, MOBILE_TAP_SECONDARY_ROW_CLASS, MOBILE_TAP_SECONDARY_TARGET_CLASS } from "@/lib/ui/mobile-tap";
import { PinchZoomPane } from "@/components/ui/pinch-zoom-pane";
import type { RecipientHint } from "@/lib/ai/mail-prefill-types";
import type { MailAccount } from "@/lib/mail/types";
import { mailAccountsForCompose } from "@/lib/mail/account-access";
import { formatMailAccountOptionLabel } from "@/lib/mail/mailbox-signature";
import { RecipientInput } from "@/components/mail/RecipientInput";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { formDialogContentClass } from "@/lib/ui/dialog-form-patterns";
import { SIGNATURE_MARKER_ATTR } from "@/lib/mail/signature-render";
import { replaceSignatureBlock } from "@/lib/mail/mailbox-signature";
import { cn } from "@/lib/utils";
import { Scissors01, Stars01, Translate01, Type01 } from "@/components/icons/duotone";

/**
 * Compose: schlichter Dialog mit TipTap-Editor.
 * Empfaenger als Chips (Enter/Komma fuegt hinzu); Antwort/Weiterleiten
 * uebergeben Prefill inkl. zitiertem Verlauf.
 */

export type ComposePrefill = {
  accountId?: string;
  to?: Array<{ address: string; name?: string | null }>;
  cc?: Array<{ address: string; name?: string | null }>;
  subject?: string;
  bodyHtml?: string;
  bodyText?: string;
  quotedHtml?: string;
  inReplyToMessageId?: string;
  recipientHints?: RecipientHint[];
  ccSuggestions?: RecipientHint[];
  aiDraftId?: string;
  /** Direkte Zuordnung: nach dem Versand/Speichern wird die Mail mit dieser Entität verknüpft. */
  entityLink?: { entityType: string; entityId: string };
  /** „Bearbeiten und senden“: ersetzt diese nicht gesendete Mail (Anhänge werden übernommen). */
  replacesMessageId?: string;
  /** Dateinamen der Anhänge, die von der ersetzten Mail mitgehen (nur Anzeige). */
  keptAttachments?: string[];
  /** Beleg-PDFs als Anhang; der Server rendert sie beim Senden (nie aus dem Browser hochgeladen). */
  financeDocuments?: Array<{ kind: string; id: string; fileName: string }>;
  /** Stundenzettel-PDF als Anhang (Server rendert beim Senden). */
  timesheets?: Array<{
    employeeId: string;
    scope: "customer" | "month";
    customerId: string | null;
    periodYear: number;
    periodMonth: number;
    /** Zeitzone des Browsers für die Uhrzeiten im Anhang. */
    timeZone?: string;
    fileName: string;
  }>;
  /** Nach dem Einreihen zum Senden (nicht beim Entwurf), mit der Id der ausgehenden Mail. */
  onSent?: (messageId: string | null) => void;
  /** „Als Standardtext speichern“: bekommt Betreff und Text ohne Signatur und Zitat. */
  saveTemplate?: (subject: string, bodyText: string) => Promise<boolean>;
};

/** Editor-HTML als Klartext: Absätze mit Leerzeile, Zeilenumbrüche bleiben. */
function composeHtmlToPlainText(html: string): string {
  const withBreaks = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6])>/gi, "\n\n");
  const doc = new DOMParser().parseFromString(withBreaks, "text/html");
  return (doc.body.textContent ?? "").replace(/\n{3,}/g, "\n\n").trim();
}

function textToSimpleHtml(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => `<p>${paragraph.replace(/\n/g, "<br/>")}</p>`)
    .join("");
}

/** Editor-Inhalt vor dem ersten Zitat — unsere Signatur steht nie im Blockquote. */
function splitComposeHtmlBeforeQuote(html: string): { prefix: string; quoteSuffix: string } {
  const blockquoteIdx = html.search(/<blockquote[\s>]/i);
  if (blockquoteIdx < 0) return { prefix: html, quoteSuffix: "" };
  return { prefix: html.slice(0, blockquoteIdx), quoteSuffix: html.slice(blockquoteIdx) };
}

function hasOwnSignatureMarker(html: string): boolean {
  return splitComposeHtmlBeforeQuote(html).prefix.includes(SIGNATURE_MARKER_ATTR);
}

function replaceOwnSignatureBlock(html: string, nextSignatureHtml: string): string {
  const { prefix, quoteSuffix } = splitComposeHtmlBeforeQuote(html);
  return replaceSignatureBlock(prefix, nextSignatureHtml) + quoteSuffix;
}

export function ComposeDialog({
  open,
  onOpenChange,
  accounts,
  prefill,
  onSent,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: MailAccount[];
  prefill: ComposePrefill | null;
  onSent: () => void;
}) {
  const { t, locale } = useI18n();
  const isMobile = useIsMobile();
  const tapRow = isMobile ? MOBILE_TAP_SECONDARY_ROW_CLASS : undefined;
  const tapIcon = isMobile ? MOBILE_TAP_SECONDARY_TARGET_CLASS : undefined;
  const tapControl = isMobile ? MOBILE_TAP_SECONDARY_CONTROL_CLASS : undefined;
  const activeAccounts = useMemo(
    () => mailAccountsForCompose(accounts),
    [accounts],
  );
  const accountSelectItems = useMemo(
    () =>
      activeAccounts.map((account) => ({
        value: account.id,
        label: formatMailAccountOptionLabel(account),
      })),
    [activeAccounts],
  );
  const [accountId, setAccountId] = useState<string>("");
  const [to, setTo] = useState<string[]>([]);
  const [cc, setCc] = useState<string[]>([]);
  const [bcc, setBcc] = useState<string[]>([]);
  const [showCcBcc, setShowCcBcc] = useState(false);
  const [subject, setSubject] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Zuletzt angewandter Prefill; `undefined` = in dieser Oeffnung noch keiner. */
  const appliedPrefillRef = useRef<ComposePrefill | null | undefined>(undefined);
  /** Zuletzt selbst geschriebener Editor-Inhalt — Grundlage fuer die Frage,
   *  ob der Benutzer seither getippt hat. */
  const writtenHtmlRef = useRef<string | null>(null);
  /** Konto, dessen Signatur aktuell im Editor steht (null = noch nicht gesetzt). */
  const signatureAccountRef = useRef<string | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: false }),
      Link.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder: t("mail.bodyPlaceholder") }),
      // Bewusst ohne Bedienelemente in der Toolbar: die Knoten dienen nur dazu,
      // dass eingefuegtes Signatur-Markup erhalten bleibt.
      Image,
      TableKit.configure({ table: { resizable: false } }),
    ],
    content: "",
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          "prose prose-sm max-w-none h-full min-h-full p-3 focus:outline-none dark:prose-invert",
      },
    },
  });

  // Signatur wird beim Oeffnen geholt. Der Prefill-Effect wartet auf das
  // Ergebnis, damit der Editor genau EINMAL beschrieben wird.
  const [signature, setSignature] = useState<{ status: "loading" | "done"; html: string }>({
    status: "loading",
    html: "",
  });

  useEffect(() => {
    if (!open) {
      setSignature({ status: "loading", html: "" });
      return;
    }
    if (!accountId) return;

    setSignature({ status: "loading", html: "" });
    const controller = new AbortController();
    void fetch(`/api/mail/signature?accountId=${encodeURIComponent(accountId)}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) return "";
        const data = (await res.json()) as { html?: string };
        return data.html ?? "";
      })
      // Eine fehlende Signatur darf den Composer nie blockieren.
      .catch(() => "")
      .then((html) => {
        if (!controller.signal.aborted) setSignature({ status: "done", html });
      });
    return () => controller.abort();
  }, [open, accountId]);

  // Prefill uebernehmen, wenn der Dialog geoeffnet wird.
  //
  // `useEditor` liefert wegen `immediatelyRender: false` beim ersten Render noch
  // `null`. Frueher lief dieser Effect genau dann, `editor?.commands.setContent`
  // verpuffte still durch das Optional Chaining und der Body blieb leer — Betreff
  // und Empfaenger sind normale State-Setter und waren deshalb korrekt gefuellt.
  // Darum: `editor` gehoert in die Dependencies, und der Prefill wird erst
  // angewandt, wenn der Editor existiert. `appliedPrefillRef` stellt sicher, dass
  // das pro Oeffnung/Prefill genau einmal passiert und getippte Aenderungen nicht
  // durch ein erneutes Effect-Durchlaufen ueberschrieben werden.
  useEffect(() => {
    if (!open) {
      appliedPrefillRef.current = undefined;
      signatureAccountRef.current = null;
      return;
    }
    if (!editor) return;
    const current = prefill ?? null;
    if (appliedPrefillRef.current !== undefined && appliedPrefillRef.current === current) return;
    appliedPrefillRef.current = current;
    signatureAccountRef.current = null;

    setError(null);
    const nextAccountId = prefill?.accountId ?? activeAccounts[0]?.id ?? "";
    setAccountId(nextAccountId);
    setTo((prefill?.to ?? []).map((r) => r.address));
    setCc((prefill?.cc ?? []).map((r) => r.address));
    setBcc([]);
    setShowCcBcc((prefill?.cc?.length ?? 0) > 0);
    setSubject(prefill?.subject ?? "");
    const body =
      prefill?.bodyHtml ?? (prefill?.bodyText ? textToSimpleHtml(prefill.bodyText) : "<p></p>");
    // Nicht doppelt einsetzen: ein Prefill kann schon eine Signatur enthalten.
    const signatureHtml = body.includes(SIGNATURE_MARKER_ATTR) ? "" : signature.html;
    editor.commands.setContent(`${body}${signatureHtml}${prefill?.quotedHtml ?? ""}`);
    writtenHtmlRef.current = editor.getHTML();
    if (body.includes(SIGNATURE_MARKER_ATTR)) {
      signatureAccountRef.current = nextAccountId;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur bei open/prefill/editor
  }, [open, prefill, editor]);

  // Die Signatur wird NACHTRAEGLICH ergaenzt, sobald sie eintrifft.
  //
  // Bewusst entkoppelt: Empfaenger, Betreff und Text duerfen nicht auf einen
  // fremden Netzwerkaufruf warten. Vorher blockierte der Prefill, bis
  // /api/mail/signature geantwortet hatte — bei kalt kompilierter Route stand
  // der Composer sekundenlang leer da.
  //
  // Nachgetragen wird nur, wenn der Benutzer seither nichts getippt hat
  // (Vergleich gegen den zuletzt selbst geschriebenen Inhalt). Ohne
  // Signatur-Markup wird angehaengt; mit Markup ersetzt der Effect die
  // Signatur nur beim From-Wechsel (anderes Konto), nicht beim ersten
  // Oeffnen mit bereits enthaltener Signatur.
  useEffect(() => {
    if (!open || !editor) return;
    if (signature.status !== "done") return;
    if (appliedPrefillRef.current === undefined) return; // Prefill noch nicht angewandt
    const currentHtml = editor.getHTML();
    if (writtenHtmlRef.current !== currentHtml) return; // Benutzer hat getippt

    if (hasOwnSignatureMarker(currentHtml)) {
      const sigAccount = signatureAccountRef.current;
      if (!sigAccount || sigAccount === accountId) {
        if (!sigAccount) signatureAccountRef.current = accountId;
        return;
      }
      const next = replaceOwnSignatureBlock(currentHtml, signature.html);
      if (next === currentHtml) return;
      editor.commands.setContent(next);
      writtenHtmlRef.current = editor.getHTML();
      signatureAccountRef.current = accountId;
      return;
    }

    if (!signature.html) return;

    const body =
      prefill?.bodyHtml ?? (prefill?.bodyText ? textToSimpleHtml(prefill.bodyText) : "<p></p>");
    editor.commands.setContent(`${body}${signature.html}${prefill?.quotedHtml ?? ""}`);
    writtenHtmlRef.current = editor.getHTML();
    signatureAccountRef.current = accountId;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur bei signature/editor/open/accountId
  }, [open, editor, signature, accountId]);

  const formatHintDate = (iso: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(iso));

  const addCcSuggestion = (email: string) => {
    const normalized = email.toLowerCase();
    setShowCcBcc(true);
    setCc((prev) => (prev.includes(normalized) ? prev : [...prev, normalized]));
  };

  const visibleCcSuggestions = useMemo(() => {
    const existing = new Set(cc.map((address) => address.toLowerCase()));
    return (prefill?.ccSuggestions ?? []).filter((hint) => !existing.has(hint.email.toLowerCase()));
  }, [cc, prefill?.ccSuggestions]);

  const [aiBusy, setAiBusy] = useState(false);

  const runAi = async (action: string, instruction?: string) => {
    if (!editor) return;
    setAiBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/mail/compose", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action,
          draft: editor.getText(),
          instruction: instruction ?? null,
          messageId: prefill?.inReplyToMessageId ?? null,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(res.status === 503 ? t("mail.ai.unavailable") : (data.error ?? `HTTP ${res.status}`));
      }
      const data = (await res.json()) as { text: string };
      const html = data.text
        .split(/\n{2,}/)
        .map((paragraph) => `<p>${paragraph.replace(/\n/g, "<br/>")}</p>`)
        .join("");
      editor.commands.setContent(html);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setAiBusy(false);
    }
  };

  const send = async (draftOnly: boolean) => {
    if (!accountId || (!draftOnly && to.length === 0)) return;
    setSending(true);
    setError(null);
    try {
      const bodyHtml = editor?.getHTML() ?? "";
      const bodyText = editor?.getText() ?? "";
      const endpoint = draftOnly ? "/api/mail/drafts" : "/api/mail/send";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          accountId,
          to: to.map((address) => ({ address })),
          cc: cc.map((address) => ({ address })),
          bcc: bcc.map((address) => ({ address })),
          subject,
          bodyHtml,
          bodyText,
          inReplyToMessageId: prefill?.inReplyToMessageId ?? null,
          financeDocuments: prefill?.financeDocuments?.map(({ kind, id, fileName }) => ({ kind, id, fileName })),
          timesheets: prefill?.timesheets?.map(({ fileName: _fileName, ...ref }) => ref),
          replacesMessageId: draftOnly ? undefined : prefill?.replacesMessageId,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }
      const result = (await res.json().catch(() => ({}))) as { messageId?: string };
      // Direkte Zuordnung (Best-Effort): frisch angelegte Mail mit der Entität verknüpfen.
      if (prefill?.entityLink && result.messageId) {
        void fetch("/api/mail/link", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            messageId: result.messageId,
            entityType: prefill.entityLink.entityType,
            entityId: prefill.entityLink.entityId,
            linkRole: "primary",
          }),
        }).catch(() => {});
      }
      onOpenChange(false);
      onSent();
      if (!draftOnly) prefill?.onSent?.(result.messageId ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSending(false);
    }
  };

  const [templateState, setTemplateState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  useEffect(() => {
    if (open) setTemplateState("idle");
  }, [open, prefill]);
  const saveAsTemplate = async () => {
    if (!prefill?.saveTemplate || !editor) return;
    setTemplateState("saving");
    const { prefix } = splitComposeHtmlBeforeQuote(editor.getHTML());
    const withoutSignature = replaceSignatureBlock(prefix, "");
    const ok = await prefill.saveTemplate(subject, composeHtmlToPlainText(withoutSignature)).catch(() => false);
    setTemplateState(ok ? "saved" : "failed");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={formDialogContentClass}
        open={open}
        showCloseButton={!isMobile}
      >
        <DialogHeader className="shrink-0">
          {isMobile ? (
            <div className="flex min-h-8 items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-2"
                onClick={() => onOpenChange(false)}
              >
                {t("common.cancel")}
              </Button>
              <DialogTitle className="min-w-0 flex-1 truncate text-base">
                {t("mail.compose")}
              </DialogTitle>
            </div>
          ) : (
            <DialogTitle>{t("mail.compose")}</DialogTitle>
          )}
        </DialogHeader>

        <ModalDialogBody variant="form" centered={false} className="min-h-0 overflow-y-auto">
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
          <div className="shrink-0 space-y-2">
          {activeAccounts.length > 1 ? (
            <Select
              value={accountId}
              onValueChange={(value) => setAccountId(value ?? "")}
              items={accountSelectItems}
            >
              <SelectTrigger className={cn("h-8", tapControl)}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {activeAccounts.map((account) => (
                  <SelectItem key={account.id} value={account.id}>
                    {formatMailAccountOptionLabel(account)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

          {prefill?.recipientHints?.length ? (
            <div className="rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              {prefill.recipientHints.map((hint) => (
                <div key={hint.email}>
                  <span className="font-medium">{hint.email}</span> — {hint.label}
                  {hint.lastUsedAt
                    ? ` · ${t("mail.handoff.lastUsed", { date: formatHintDate(hint.lastUsedAt) })}`
                    : null}
                </div>
              ))}
            </div>
          ) : null}

          <RecipientInput
            label={t("mail.to")}
            recipients={to}
            onChange={setTo}
            placeholder={t("mail.recipientPlaceholder")}
          />
          {showCcBcc ? (
            <>
              <RecipientInput label={t("mail.cc")} recipients={cc} onChange={setCc} placeholder="" />
              {visibleCcSuggestions.length > 0 ? (
                <div className="ml-12 flex flex-wrap gap-1">
                  {visibleCcSuggestions.map((hint) => (
                    <button
                      key={hint.email}
                      type="button"
                      className="rounded-[3px] border border-border/60 bg-muted/30 px-2 py-0.5 text-[11px] text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                      onClick={() => addCcSuggestion(hint.email)}
                    >
                      {t("mail.handoff.addCc", { email: hint.email, label: hint.label })}
                    </button>
                  ))}
                </div>
              ) : null}
              <RecipientInput label={t("mail.bcc")} recipients={bcc} onChange={setBcc} placeholder="" />
            </>
          ) : (
            <>
              <button
                type="button"
                className={cn(
                  "ml-12 text-xs text-muted-foreground hover:text-foreground",
                  isMobile && "min-h-11 px-2",
                )}
                onClick={() => setShowCcBcc(true)}
              >
                + {t("mail.cc")}/{t("mail.bcc")}
              </button>
              {visibleCcSuggestions.length > 0 ? (
                <div className="ml-12 flex flex-wrap gap-1">
                  {visibleCcSuggestions.map((hint) => (
                    <button
                      key={hint.email}
                      type="button"
                      className="rounded-[3px] border border-border/60 bg-muted/30 px-2 py-0.5 text-[11px] text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                      onClick={() => addCcSuggestion(hint.email)}
                    >
                      {t("mail.handoff.addCc", { email: hint.email, label: hint.label })}
                    </button>
                  ))}
                </div>
              ) : null}
            </>
          )}

          <div className="flex items-center gap-2">
            <span className="w-10 text-right text-xs text-muted-foreground">{t("mail.subject")}</span>
            <Input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={t("mail.subjectPlaceholder")}
              className={cn(
                "h-8 flex-1 rounded-md border-[var(--shell-border-subtle)] bg-transparent focus-visible:border-[var(--shell-border-strong)] focus-visible:ring-1 focus-visible:ring-ring/25 dark:bg-transparent",
                tapControl,
              )}
            />
          </div>

          {prefill?.timesheets?.length ? (
            <div className="flex flex-wrap items-center gap-2" data-compose-attachments>
              <span className="w-10 text-right text-xs text-muted-foreground">
                <Paperclip className="ml-auto size-3.5" aria-label={t("financeMail.compose.attachments")} />
              </span>
              {prefill.timesheets.map((doc) => (
                <span
                  key={doc.fileName}
                  className="inline-flex items-center gap-1.5 rounded-[5px] border border-dashed border-[var(--shell-border-subtle)] px-2 py-1 text-xs"
                >
                  <FileText className="size-3.5" aria-hidden />
                  {doc.fileName}
                </span>
              ))}
            </div>
          ) : null}
          {prefill?.financeDocuments?.length ? (
            <div className="flex flex-wrap items-center gap-2" data-compose-attachments>
              <span className="w-10 text-right text-xs text-muted-foreground">
                <Paperclip className="ml-auto size-3.5" aria-label={t("financeMail.compose.attachments")} />
              </span>
              {prefill.financeDocuments.map((doc) => (
                <a
                  key={`${doc.kind}:${doc.id}`}
                  href={`/api/finance/documents/pdf?kind=${encodeURIComponent(doc.kind)}&id=${encodeURIComponent(doc.id)}`}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex items-center gap-1.5 rounded-[5px] border border-dashed border-[var(--shell-border-subtle)] px-2 py-1 text-xs hover:bg-muted/50"
                >
                  <FileText className="size-3.5" aria-hidden />
                  {doc.fileName}
                </a>
              ))}
            </div>
          ) : null}
          {prefill?.keptAttachments?.length ? (
            <div className="flex flex-wrap items-center gap-2" data-compose-kept-attachments>
              <span className="w-10 text-right text-xs text-muted-foreground">
                <Paperclip className="ml-auto size-3.5" aria-label={t("mail.unsent.keptAttachments")} />
              </span>
              {prefill.keptAttachments.map((name) => (
                <span
                  key={name}
                  className="inline-flex items-center gap-1.5 rounded-[5px] border border-dashed border-[var(--shell-border-subtle)] px-2 py-1 text-xs"
                >
                  <FileText className="size-3.5" aria-hidden />
                  {name}
                </span>
              ))}
            </div>
          ) : null}

          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border">
            <div className="flex shrink-0 flex-wrap items-center gap-0.5 border-b p-1">
              {(
                [
                  ["improve", Stars01, t("mail.ai.improve")],
                  ["shorten", Scissors01, t("mail.ai.shorten")],
                  ["formal", Type01, t("mail.ai.formal")],
                ] as const
              ).map(([action, Icon, label]) => (
                <Button
                  key={action}
                  type="button"
                  variant="ghost"
                  size={isMobile ? "icon" : "icon-sm"}
                  className={tapIcon}
                  title={label}
                  aria-label={label}
                  disabled={aiBusy || !editor}
                  onClick={() => void runAi(action)}
                >
                  <Icon className="size-4" />
                </Button>
              ))}
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size={isMobile ? "icon" : "icon-sm"}
                      className={tapIcon}
                      title={t("mail.ai.translateInto")}
                      aria-label={t("mail.ai.translateInto")}
                      disabled={aiBusy || !editor}
                    />
                  }
                >
                  <Translate01 className="size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuItem onClick={() => void runAi("translate_de")}>
                    {t("mail.ai.translateDe")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => void runAi("translate_en")}>
                    {t("mail.ai.translateEn")}
                  </DropdownMenuItem>
                  {(["fr", "it", "es", "nl", "pl", "tr", "ro", "pt"] as const).map((code) => (
                    <DropdownMenuItem
                      key={code}
                      onClick={() =>
                        void runAi("translate", `Zielsprache: ${t(`mail.ai.lang.${code}`)}`)
                      }
                    >
                      {t(`mail.ai.lang.${code}`)}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              {aiBusy ? (
                <span className="ml-1 self-center text-xs text-muted-foreground">{t("mail.ai.working")}</span>
              ) : null}
            </div>
            <PinchZoomPane className="min-h-0 flex-1 overflow-y-auto">
              <EditorContent
                editor={editor}
                className="min-h-full [&_.tiptap]:min-h-[12rem] max-md:[&_.tiptap]:text-[16px]"
              />
            </PinchZoomPane>
          </div>

          {error ? <p className="shrink-0 text-sm text-destructive">{error}</p> : null}
        </div>
        </ModalDialogBody>

        <div
          className={cn(
            "flex items-center justify-end gap-2 border-t pt-3",
            isMobile && "pt-2",
          )}
        >
          {prefill?.saveTemplate ? (
            <button
              type="button"
              data-compose-save-template
              className="mr-auto text-xs text-[var(--theme-link)] hover:underline disabled:opacity-60"
              disabled={templateState === "saving" || !editor}
              onClick={() => void saveAsTemplate()}
            >
              {templateState === "saved"
                ? t("financeMail.compose.templateSaved")
                : templateState === "failed"
                  ? t("financeMail.compose.templateFailed")
                  : t("financeMail.compose.saveAsTemplate")}
            </button>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            className={cn(tapRow, isMobile && "h-9 min-h-9")}
            disabled={sending}
            onClick={() => void send(true)}
          >
            {t("mail.saveDraft")}
          </Button>
          <Button
            size="sm"
            className={cn(tapRow, isMobile && "h-9 min-h-9")}
            disabled={sending || to.length === 0 || !accountId}
            onClick={() => void send(false)}
          >
            {t("mail.send")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
