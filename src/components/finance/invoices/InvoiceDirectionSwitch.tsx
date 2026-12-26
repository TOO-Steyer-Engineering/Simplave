"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { useT } from "@/i18n/useT";
import { parseInvoiceDirection, type InvoiceDirection, vertriebHubHref } from "@/lib/nav/module-hub-tabs";
import { cn } from "@/lib/utils";

const OPTIONS: Array<{ id: InvoiceDirection; key: string }> = [
  { id: "alle", key: "purchaseOrders.direction.all" },
  { id: "ausgang", key: "purchaseOrders.direction.out" },
  { id: "eingang", key: "purchaseOrders.direction.in" },
];

/** Vertrieb → Rechnungen: Ausgang (Kundenrechnungen), Eingang (Lieferantenrechnungen) oder beide. */
export function InvoiceDirectionSwitch() {
  const t = useT();
  const params = useSearchParams();
  const active = parseInvoiceDirection(params.get("richtung") ?? undefined);
  return (
    <div
      role="tablist"
      aria-label={t("nav.invoices")}
      className="inline-flex overflow-hidden rounded-[5px] border border-[var(--shell-border-subtle)] text-sm"
      data-invoice-direction={active}
    >
      {OPTIONS.map((opt) => (
        <Link
          key={opt.id}
          role="tab"
          aria-selected={opt.id === active}
          href={vertriebHubHref("invoices", opt.id === "ausgang" ? undefined : { richtung: opt.id })}
          className={cn(
            "px-3 py-1.5 no-underline",
            opt.id === active
              ? "bg-[var(--shell-nav-active-bg,var(--shell-nav-hover-bg))] font-semibold text-[var(--shell-text-primary,inherit)]"
              : "text-[var(--shell-text-secondary)] hover:bg-[var(--shell-nav-hover-bg)]",
          )}
        >
          {t(opt.key)}
        </Link>
      ))}
    </div>
  );
}
