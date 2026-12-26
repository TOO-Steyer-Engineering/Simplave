"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useI18n } from "@/i18n/I18nProvider";
import {
  formatLinkAmount,
  formatLinkDate,
  linkTargetHref,
  linkTargetStatusKey,
  type RichLinkTarget,
} from "@/lib/mail/link-targets";
import { financeDocumentStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import { cn } from "@/lib/utils";

/**
 * Verknüpfung als Chip. Überfahren (Rechner), Klick oder Rechtsklick öffnet eine Karte mit den
 * Eckdaten, „öffnen“ und „Verknüpfung lösen“.
 */
export function MailLinkChip({
  entityType,
  entityId,
  typeLabel,
  label,
  detail,
  variant,
  suggestion,
  onUnlink,
}: {
  entityType: string;
  entityId: string;
  typeLabel: string;
  label: string;
  detail: RichLinkTarget | null;
  variant: "default" | "secondary" | "outline";
  suggestion: boolean;
  onUnlink: () => void;
}) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const href = linkTargetHref(entityType, entityId);
  const statusKey = linkTargetStatusKey(entityType, detail?.status ?? null);
  const amount = formatLinkAmount(detail?.amount_minor ?? null, detail?.currency_code ?? null, locale);
  const date = formatLinkDate(detail?.doc_date ?? null, locale);
  const chipLabel =
    entityType === "customer" && detail?.number_value ? `${label} (${detail.number_value})` : label;

  const rows: Array<[string, string]> = [];
  if (detail) {
    if (entityType !== "customer" && detail.customer_name) rows.push([t("mail.entity.customer"), detail.customer_name]);
    if (detail.title && detail.title !== detail.label && detail.title !== detail.customer_name) {
      rows.push([t("mail.links.info.subject"), detail.title]);
    }
    if (entityType === "customer" && detail.sublabel) rows.push([t("mail.links.info.number"), detail.sublabel]);
    if (entityType === "customer" && detail.open_orders != null) {
      rows.push([t("mail.entity.order"), t("mail.links.openOrders", { count: detail.open_orders })]);
    }
    if (entityType === "order" && detail.sublabel?.startsWith("Best. ")) {
      rows.push([t("mail.links.info.customerOrder"), detail.sublabel.split(" · ")[0]!.slice(6)]);
    }
    if (amount) rows.push([t("mail.links.info.amount"), amount]);
    if (date) rows.push([t("mail.links.info.date"), date]);
  }

  const hoverOpen = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(true);
  };
  const hoverClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), 180);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Badge variant={variant} className="gap-1 pr-1" data-mail-link-chip={entityType}>
        <PopoverTrigger
          render={
            <button
              type="button"
              className="inline-flex min-w-0 items-center gap-1"
              onMouseEnter={(event) => {
                // Nur Maus: auf Touch-Geräten öffnet der Tipp die Karte.
                if (window.matchMedia("(hover: hover)").matches && event.buttons === 0) hoverOpen();
              }}
              onMouseLeave={hoverClose}
              onContextMenu={(event) => {
                event.preventDefault();
                setOpen(true);
              }}
            />
          }
        >
          <span className="text-[10px] uppercase opacity-70">{typeLabel}</span>
          <span className="max-w-[22rem] truncate">{chipLabel}</span>
          {suggestion ? <span className="opacity-70">({t("mail.links.suggestion")})</span> : null}
        </PopoverTrigger>
        <button
          type="button"
          className="ml-0.5 rounded-full px-1 hover:bg-black/10"
          title={t("mail.links.unlink")}
          aria-label={t("mail.links.unlink")}
          onClick={onUnlink}
        >
          ×
        </button>
      </Badge>
      <PopoverContent
        align="start"
        className="w-80 max-w-[calc(100vw-1.5rem)] gap-2 rounded-xl border border-[var(--shell-border-subtle)] bg-[var(--shell-main-bg)] p-3 text-[13px] text-[var(--shell-text-primary)] shadow-md ring-0"
        onMouseEnter={hoverOpen}
        onMouseLeave={hoverClose}
        data-mail-link-info
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className={cn("min-w-0 truncate font-semibold", entityType !== "customer" && "font-mono")}>{label}</span>
          {statusKey ? (
            <Badge variant={financeDocumentStatusBadgeVariant(detail?.status ?? "")} className="shrink-0">
              {t(statusKey)}
            </Badge>
          ) : null}
        </div>
        {rows.length > 0 ? (
          <dl className="m-0 grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-2 gap-y-1">
            {rows.map(([key, value]) => (
              <div key={key} className="contents">
                <dt className="text-[var(--shell-text-muted)]">{key}</dt>
                <dd className="m-0 min-w-0 break-words">{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="m-0 text-[var(--shell-text-muted)]">{typeLabel}</p>
        )}
        <div className="flex items-center gap-3 pt-1">
          {href ? (
            <Link href={href} className="font-semibold text-[var(--theme-link)] no-underline hover:underline" data-mail-link-open>
              {t("mail.links.open")}
            </Link>
          ) : null}
          <button
            type="button"
            className="text-[var(--shell-text-secondary)] hover:text-[var(--shell-text-primary)]"
            onClick={() => {
              setOpen(false);
              onUnlink();
            }}
          >
            {t("mail.links.unlink")}
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
