"use client";

import { FileText, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { FinanceDocumentSendDialog } from "@/components/finance/FinanceDocumentSendDialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

type Way = "mail" | "document";

/**
 * „Zahlungserinnerung erstellen“: als E-Mail (Text, Rechnung als PDF im Anhang, kein eigener
 * Beleg) oder als Dokument (Mahnbeleg Stufe 0 mit Nummer und PDF).
 */
export function PaymentReminderDialog({
  invoiceId,
  invoiceNumber,
  summary,
  open,
  onOpenChange,
  onSent,
}: {
  invoiceId: string;
  invoiceNumber: string;
  /** Kurzinfo unter dem Titel, z. B. „offen 2.750,00 €“. */
  summary?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSent: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const [way, setWay] = useState<Way>("mail");
  const [sendOpen, setSendOpen] = useState(false);

  function next() {
    onOpenChange(false);
    if (way === "mail") {
      setSendOpen(true);
      return;
    }
    router.push(`${Routes.finance.dunningNew}?invoice_id=${invoiceId}&level=0`);
  }

  const options: { value: Way; icon: typeof Mail; title: string; hint: string; tag?: string }[] = [
    {
      value: "mail",
      icon: Mail,
      title: t("financeDunning.reminderWay.mail"),
      hint: t("financeDunning.reminderWay.mailHint"),
      tag: t("financeDunning.reminderWay.usual"),
    },
    {
      value: "document",
      icon: FileText,
      title: t("financeDunning.reminderWay.document"),
      hint: t("financeDunning.reminderWay.documentHint"),
    },
  ];

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md" data-payment-reminder-dialog>
          <DialogHeader>
            <DialogTitle>{t("financeDunning.reminderWay.title", { number: invoiceNumber })}</DialogTitle>
            {summary ? <p className="m-0 text-sm text-[var(--shell-text-secondary)]">{summary}</p> : null}
          </DialogHeader>
          <div className="grid gap-2.5" role="radiogroup" aria-label={t("financeDunning.reminderWay.title", { number: invoiceNumber })}>
            {options.map(({ value, icon: Icon, title, hint, tag }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={way === value}
                data-reminder-way={value}
                onClick={() => setWay(value)}
                className={cn(
                  "grid grid-cols-[2.25rem_1fr] gap-3 rounded-[5px] border p-3 text-left transition-colors",
                  way === value
                    ? "border-[var(--theme-brand-primary)] bg-[var(--theme-badge-soft-bg)] shadow-[inset_0_0_0_1px_var(--theme-brand-primary)]"
                    : "border-[var(--shell-border-subtle)] hover:bg-muted/40",
                )}
              >
                <span
                  className={cn(
                    "grid size-9 place-items-center rounded-[5px] bg-muted",
                    way === value && "text-[var(--theme-brand-primary)]",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    {title}
                    {tag ? (
                      <span className="rounded-[4px] bg-[var(--status-ok-bg)] px-1.5 text-[11px] font-medium text-[var(--status-ok-fg)]">
                        {tag}
                      </span>
                    ) : null}
                  </span>
                  <span className="block text-xs leading-snug text-[var(--shell-text-secondary)]">{hint}</span>
                </span>
              </button>
            ))}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="button" onClick={next} data-reminder-next>
              {t("financeMail.send.next")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <FinanceDocumentSendDialog
        kind="reminder"
        documentId={invoiceId}
        typeLabel={t("financeMail.settings.kind.reminder")}
        open={sendOpen}
        onOpenChange={setSendOpen}
        onSent={onSent}
      />
    </>
  );
}
