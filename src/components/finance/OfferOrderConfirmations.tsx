"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";

import {
  analyzeCustomerOrderFile,
  createOrderFromOfferSplit,
  type CustomerOrderAnalysis,
} from "@/app/(main)/dashboard/finance/_actions/offer-order-split";
import { uploadDocumentAttachment } from "@/app/(main)/dashboard/finance/_actions/document-attachments";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n/useT";
import { offerSplitProgress, planOrderFromSelection, type OfferSplitRow } from "@/lib/finance/offer-order-split";
import type { OfferOrderSummary } from "@/lib/finance/offer-order-split.server";
import { appToast } from "@/lib/ui/app-toast";
import { DOCUMENT_DETAIL_SECTION_TITLE_CLASS } from "@/lib/ui/document-detail-chrome";
import { cn } from "@/lib/utils";
import type { CustomerOrderMatchRow } from "@/lib/finance/customer-order/match";
import type { CustomerOrderLine } from "@/lib/finance/customer-order/types";

/** Farben je Auftragsbestätigung (Balken, Markierungen); danach wiederholt. */
const ORDER_COLORS = ["#5b8fd6", "#4fae74", "#e0a53b", "#a36fd1", "#d0665a", "#3fa7a3"];

function orderColor(index: number): string {
  return ORDER_COLORS[index % ORDER_COLORS.length];
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatQty(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toLocaleString("de-DE", { maximumFractionDigits: 3 });
}

function OrderChip({ number, index }: { number: string; index: number }) {
  const color = orderColor(index);
  return (
    <span
      className="inline-block rounded-[4px] px-1.5 py-px text-[11.5px] font-semibold whitespace-nowrap"
      style={{ background: `${color}22`, color }}
    >
      {number}
    </span>
  );
}

/**
 * Angebot → mehrere Auftragsbestätigungen (eine je Kundenbestellung). Zeigt, was schon bestätigt
 * ist, und legt aus gewählten Positionen eine neue AB mit Bestellnummer des Kunden an.
 */
export function OfferOrderConfirmations({
  offerId,
  offerNumber,
  rows,
  orders,
  canWrite,
  money,
  date,
}: {
  offerId: string;
  offerNumber: string;
  rows: OfferSplitRow[];
  orders: OfferOrderSummary[];
  canWrite: boolean;
  money: (minor: number) => string;
  date: (iso: string | null) => string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [showAllocation, setShowAllocation] = useState(false);
  const progress = useMemo(() => offerSplitProgress(rows), [rows]);
  const active = orders.filter((o) => o.status !== "cancelled");
  const indexById = new Map(active.map((o, i) => [o.id, i]));
  const items = rows.filter((r) => r.lineType === "item");

  return (
    <section className="space-y-3" data-offer-order-confirmations>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={DOCUMENT_DETAIL_SECTION_TITLE_CLASS}>{t("financeOffers.split.title")}</h2>
        {canWrite && progress.openItemCount > 0 ? (
          <Button type="button" size="sm" onClick={() => setOpen(true)} data-offer-split-open>
            {t("financeOffers.split.create")}
          </Button>
        ) : null}
      </div>

      {active.length === 0 ? (
        <p className="m-0 text-sm text-[var(--shell-text-secondary)]">{t("financeOffers.split.none")}</p>
      ) : (
        <>
          <div className="flex items-center gap-3">
            <div className="flex h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--shell-muted-bg)]" aria-hidden>
              {active.map((order, index) => (
                <span
                  key={order.id}
                  style={{
                    width: `${progress.offerNetMinor > 0 ? Math.min(100, (order.netMinor / progress.offerNetMinor) * 100) : 0}%`,
                    background: orderColor(index),
                  }}
                />
              ))}
            </div>
            <span className="text-sm whitespace-nowrap">
              <b>{progress.percent} %</b> {t("financeOffers.split.confirmed")}
              {progress.openNetMinor > 0 ? ` · ${t("financeOffers.split.open")} ${money(progress.openNetMinor)}` : ""}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--shell-border-subtle)] text-left text-xs text-[var(--shell-text-muted)]">
                  <th className="py-1.5 pr-3 font-semibold">{t("financeOffers.split.order")}</th>
                  <th className="py-1.5 pr-3 font-semibold">{t("financeOffers.split.customerOrderNumber")}</th>
                  <th className="py-1.5 pr-3 font-semibold">{t("financeOffers.split.customerOrderDate")}</th>
                  <th className="py-1.5 pr-3 text-right font-semibold">{t("financeOffers.split.items")}</th>
                  <th className="py-1.5 text-right font-semibold">{t("financeOffers.split.net")}</th>
                </tr>
              </thead>
              <tbody>
                {active.map((order, index) => (
                  <tr key={order.id} className="border-b border-[var(--shell-border-subtle)]" data-offer-split-order={order.id}>
                    <td className="py-2 pr-3">
                      <Link href={`/dashboard/finance/finance-core-orders/${order.id}`} className="no-underline">
                        <OrderChip number={order.orderNumber} index={index} />
                      </Link>
                    </td>
                    <td className="py-2 pr-3">{order.customerOrderNumber ?? "–"}</td>
                    <td className="py-2 pr-3">{order.customerOrderDate ? date(order.customerOrderDate) : "–"}</td>
                    <td className="py-2 pr-3 text-right">{order.itemCount}</td>
                    <td className="py-2 text-right tabular-nums">{money(order.netMinor)}</td>
                  </tr>
                ))}
                {progress.openItemCount > 0 ? (
                  <tr className="text-[var(--shell-text-secondary)]">
                    <td className="py-2 pr-3">
                      <span className="rounded-[4px] bg-[var(--shell-muted-bg)] px-1.5 py-px text-[11.5px] font-semibold">
                        {t("financeOffers.split.openChip")}
                      </span>
                    </td>
                    <td className="py-2 pr-3" colSpan={3}>
                      {t("financeOffers.split.openItems", { count: progress.openItemCount })}
                    </td>
                    <td className="py-2 text-right tabular-nums">{money(progress.openNetMinor)}</td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            className="text-xs text-[var(--theme-link)] hover:underline"
            onClick={() => setShowAllocation((v) => !v)}
          >
            {showAllocation ? t("financeOffers.split.hideAllocation") : t("financeOffers.split.showAllocation")}
          </button>
          {showAllocation ? (
            <ul className="m-0 list-none space-y-1 p-0 text-sm" data-offer-split-allocation>
              {items.map((row) => (
                <li key={row.id} className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 truncate">{row.title}</span>
                  {row.orders.map((o) => (
                    <span key={o.orderId} className="inline-flex items-center gap-1">
                      <OrderChip number={o.orderNumber} index={indexById.get(o.orderId) ?? 0} />
                      {Math.abs(o.quantity - row.quantity) > 1e-6 ? (
                        <span className="text-xs text-[var(--shell-text-muted)]">{formatQty(o.quantity)}</span>
                      ) : null}
                    </span>
                  ))}
                  {row.remaining > 1e-6 ? (
                    <span className="text-xs text-[var(--shell-text-muted)]">
                      {t("financeOffers.split.openQty", { qty: formatQty(row.remaining) })}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}

      {open ? (
        <OfferSplitDialog
          offerId={offerId}
          offerNumber={offerNumber}
          rows={rows}
          orderIndex={indexById}
          money={money}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </section>
  );
}

function allOpen(rows: readonly OfferSplitRow[]): Record<string, number> {
  return Object.fromEntries(rows.filter((r) => r.lineType === "item" && r.remaining > 0).map((r) => [r.id, r.remaining]));
}

/**
 * Dialog „Auftragsbestätigung aus Angebot“. Mit `afterAccept` kommt er direkt nach „Angenommen“:
 * alle offenen Positionen vorgewählt, Hinweis oben, „Später“ statt „Abbrechen“.
 */
export function OfferSplitDialog({
  offerId,
  offerNumber,
  rows,
  orderIndex = new Map(),
  money,
  onClose,
  afterAccept = false,
}: {
  offerId: string;
  offerNumber: string;
  rows: OfferSplitRow[];
  orderIndex?: Map<string, number>;
  money: (minor: number) => string;
  onClose: () => void;
  afterAccept?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [customerOrderNumber, setCustomerOrderNumber] = useState("");
  const [customerOrderDate, setCustomerOrderDate] = useState(today());
  const [selection, setSelection] = useState<Record<string, number>>(() => (afterAccept ? allOpen(rows) : {}));
  const [busy, setBusy] = useState(false);
  // Kundenbestellung als Datei: KI liest Nummer, Datum, Positionen; Zuordnung per Regeln.
  const [poFile, setPoFile] = useState<File | null>(null);
  const [analysis, setAnalysis] = useState<Extract<CustomerOrderAnalysis, { ok: true }> | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [attachPo, setAttachPo] = useState(true);
  const [aiFields, setAiFields] = useState<{ number: boolean; date: boolean }>({ number: false, date: false });
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function readPoFile(file: File) {
    setPoFile(file);
    setAnalysis(null);
    setAnalyzing(true);
    const form = new FormData();
    form.set("offerId", offerId);
    form.set("file", file);
    // Bricht die Anfrage selbst ab (zu groß, Verbindung), kommt kein Ergebnis zurück.
    const result = await analyzeCustomerOrderFile(form).catch(() => ({
      ok: false as const,
      error: (file.size > 1024 * 1024 ? "upload_failed" : "failed") as "failed",
    }));
    setAnalyzing(false);
    if (!result.ok) {
      appToast.error(t(`financeOffers.split.po.errors.${result.error}`));
      return;
    }
    setAnalysis(result);
    const next = { number: false, date: false };
    if (result.order.orderNumber) {
      setCustomerOrderNumber(result.order.orderNumber);
      next.number = true;
    }
    if (result.order.orderDate) {
      setCustomerOrderDate(result.order.orderDate);
      next.date = true;
    }
    setAiFields(next);
    if (result.match.rows.length > 0) setSelection(result.match.selection);
  }

  const matchByItem = useMemo(
    () => new Map((analysis?.match.rows ?? []).map((m) => [m.offerItemId, m])),
    [analysis],
  );
  const showMatch = (analysis?.order.lines.length ?? 0) > 0;

  const plan = useMemo(() => planOrderFromSelection(rows, selection), [rows, selection]);
  const progress = useMemo(() => offerSplitProgress(rows), [rows]);
  const selectedNet = plan.ok ? plan.netMinor : 0;
  const completesOffer = plan.ok && progress.openNetMinor > 0 && selectedNet >= progress.openNetMinor;

  function setQty(id: string, value: number) {
    setSelection((current) => ({ ...current, [id]: value }));
  }

  async function submit() {
    if (!customerOrderNumber.trim()) {
      appToast.error(t("financeOffers.split.errors.customer_order_number_required"));
      return;
    }
    setBusy(true);
    const result = await createOrderFromOfferSplit({
      offerId,
      customerOrderNumber,
      customerOrderDate: customerOrderDate || null,
      selection,
    });
    if (!result.ok) {
      setBusy(false);
      appToast.error(t(`financeOffers.split.errors.${result.error}`));
      return;
    }
    if (poFile && attachPo) {
      const form = new FormData();
      form.set("documentType", "order");
      form.set("documentId", result.orderId);
      form.set("documentStatus", "open");
      form.set("file", poFile);
      form.set("label", poFile.name);
      const uploaded = await uploadDocumentAttachment(form).catch(() => null);
      if (!uploaded?.success) appToast.error(t("financeOffers.split.po.attachFailed"));
    }
    setBusy(false);
    appToast.success(t("financeOffers.split.created"));
    onClose();
    router.push(`/dashboard/finance/finance-core-orders/${result.orderId}`);
  }

  return (
    <Dialog open onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent className="sm:max-w-4xl" data-offer-split-dialog>
        <DialogHeader>
          <DialogTitle>{t("financeOffers.split.dialogTitle", { number: offerNumber })}</DialogTitle>
          {afterAccept ? (
            <p className="m-0 text-sm text-[var(--shell-text-secondary)]" data-offer-split-after-accept>
              {t("financeOffers.split.afterAccept")}
            </p>
          ) : null}
        </DialogHeader>
        <input
          ref={fileInput}
          type="file"
          accept="application/pdf,image/jpeg,image/png,image/webp"
          className="hidden"
          data-offer-split-po-file
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void readPoFile(file);
          }}
        />
        {poFile ? (
          <div
            className="flex flex-wrap items-center gap-3 rounded-[6px] border border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)] px-3.5 py-2.5"
            data-offer-split-po-card
          >
            <span className="flex h-10 w-8 items-center justify-center rounded-[4px] bg-[var(--color-neutral-100)] text-[10px] font-bold text-[var(--theme-ink)]">
              {poFile.name.toLowerCase().endsWith(".pdf") ? "PDF" : "IMG"}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{poFile.name}</div>
              <div className="text-xs text-[var(--shell-text-muted)]">
                {analyzing
                  ? t("financeOffers.split.po.reading")
                  : analysis
                    ? analysis.order.lines.length > 0
                      ? analysis.source === "text"
                        ? t("financeOffers.split.po.recognizedByText", { count: analysis.match.rows.length })
                        : t("financeOffers.split.po.recognized", { count: analysis.order.lines.length })
                      : analysis.order.orderNumber
                        ? t(analysis.aiError ? "financeOffers.split.po.numberOnlyNoAi" : "financeOffers.split.po.numberOnly")
                        : t("financeOffers.split.po.nothingFound")
                    : t("financeOffers.split.po.notRead")}
              </div>
            </div>
            {analysis && analysis.order.lines.length > 0 ? (
              <span className="rounded-[4px] bg-[#efe9fb] px-2 py-0.5 text-xs font-semibold text-[#5b3aa8]" data-offer-split-po-ai>
                {analysis.source === "text"
                  ? t("financeOffers.split.po.textBadge", { count: analysis.match.rows.length })
                  : t("financeOffers.split.po.aiBadge", { count: analysis.match.rows.length })}
              </span>
            ) : null}
            <Button type="button" variant="outline" size="sm" disabled={analyzing} onClick={() => fileInput.current?.click()}>
              {t("financeOffers.split.po.otherFile")}
            </Button>
          </div>
        ) : (
          <button
            type="button"
            className={cn(
              "rounded-[6px] border-[1.5px] border-dashed px-4 py-4 text-center text-sm text-[var(--shell-text-muted)]",
              dragOver ? "border-[var(--theme-brand-primary)] bg-[var(--theme-tint)]" : "border-[var(--shell-border-strong,#c9c5be)] bg-[var(--shell-muted-bg)]",
            )}
            data-offer-split-po-drop
            onClick={() => fileInput.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void readPoFile(file);
            }}
          >
            <b className="text-[var(--shell-text-primary)]">{t("financeOffers.split.po.drop")}</b>{" "}
            <span className="text-[var(--theme-link)]">{t("financeOffers.split.po.choose")}</span>
            <br />
            <span className="text-xs">{t("financeOffers.split.po.hint")}</span>
          </button>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-[var(--shell-text-muted)]">
            {t("financeOffers.split.customerOrderNumber")}
            <Input
              autoFocus
              value={customerOrderNumber}
              onChange={(e) => {
                setCustomerOrderNumber(e.target.value);
                setAiFields((f) => ({ ...f, number: false }));
              }}
              placeholder="4500123456"
              data-offer-split-po
              className={cn(
                "mt-1 h-9 text-sm text-[var(--shell-text-primary)]",
                aiFields.number && "border-[#cdbff0] bg-[#f7f4fd]",
              )}
            />
          </label>
          <label className="text-xs text-[var(--shell-text-muted)]">
            {t("financeOffers.split.customerOrderDate")}
            <Input
              type="date"
              value={customerOrderDate}
              onChange={(e) => {
                setCustomerOrderDate(e.target.value);
                setAiFields((f) => ({ ...f, date: false }));
              }}
              data-offer-split-po-date
              className={cn(
                "mt-1 h-9 text-sm text-[var(--shell-text-primary)]",
                aiFields.date && "border-[#cdbff0] bg-[#f7f4fd]",
              )}
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSelection(allOpen(rows))}
          >
            {t("financeOffers.split.selectAllOpen")}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setSelection({})}>
            {t("financeOffers.split.clear")}
          </Button>
          <span className="text-[var(--shell-text-muted)]">{t("financeOffers.split.dialogHint")}</span>
        </div>
        <div className="max-h-[50vh] overflow-y-auto rounded-[5px] border border-[var(--shell-border-subtle)]">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-[var(--shell-card-bg)]">
              <tr className="border-b border-[var(--shell-border-subtle)] text-left text-xs text-[var(--shell-text-muted)]">
                <th className="w-8 py-1.5 pl-2" />
                <th className="py-1.5 pr-2 font-semibold">{t("financeOffers.split.position")}</th>
                <th className="py-1.5 pr-2 text-right font-semibold">{t("financeOffers.split.offerQty")}</th>
                <th className="py-1.5 pr-2 text-right font-semibold">{t("financeOffers.split.alreadyConfirmed")}</th>
                <th className="py-1.5 pr-2 text-right font-semibold">{t("financeOffers.split.thisOrder")}</th>
                <th className="py-1.5 pr-2 text-right font-semibold">{t("financeOffers.split.net")}</th>
                {showMatch ? (
                  <>
                    <th className="py-1.5 pr-2 font-semibold">{t("financeOffers.split.po.inOrder")}</th>
                    <th className="py-1.5 pr-2 font-semibold">{t("financeOffers.split.po.check")}</th>
                  </>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                if (row.lineType === "heading") {
                  return (
                    <tr key={row.id} className="bg-[var(--shell-muted-bg)]">
                      <td />
                      <td colSpan={showMatch ? 7 : 5} className="py-1.5 pr-2 font-semibold">
                        {row.title}
                      </td>
                    </tr>
                  );
                }
                if (row.lineType !== "item") return null;
                const done = row.remaining <= 1e-6;
                const qty = selection[row.id] ?? 0;
                const checked = qty > 0;
                const line = plan.ok ? plan.lines.find((l) => l.source.id === row.id) : null;
                return (
                  <tr
                    key={row.id}
                    className={cn("border-b border-[var(--shell-border-subtle)]", done && "text-[var(--shell-text-muted)]")}
                    data-offer-split-row={row.id}
                  >
                    <td className="py-1.5 pl-2">
                      <Checkbox
                        checked={checked}
                        disabled={done}
                        aria-label={row.title}
                        onCheckedChange={(v) => setQty(row.id, v === true ? row.remaining : 0)}
                      />
                    </td>
                    <td className="py-1.5 pr-2">{row.title}</td>
                    <td className="py-1.5 pr-2 text-right whitespace-nowrap">
                      {formatQty(row.quantity)} {row.unit ?? ""}
                    </td>
                    <td className="py-1.5 pr-2 text-right whitespace-nowrap">
                      {row.orders.length === 0
                        ? "0"
                        : row.orders.map((o) => (
                            <span key={o.orderId} className="ml-1 inline-flex items-center gap-1">
                              <OrderChip number={o.orderNumber} index={orderIndex.get(o.orderId) ?? 0} /> {formatQty(o.quantity)}
                            </span>
                          ))}
                    </td>
                    <td className="py-1.5 pr-2 text-right">
                      {done ? (
                        "–"
                      ) : (
                        <Input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={row.remaining}
                          step="any"
                          value={checked ? String(qty) : ""}
                          placeholder="0"
                          onChange={(e) => {
                            const n = Number(e.target.value.replace(",", "."));
                            setQty(row.id, Number.isFinite(n) ? Math.max(0, Math.min(n, row.remaining)) : 0);
                          }}
                          data-offer-split-qty={row.id}
                          className="ml-auto h-7 w-20 text-right text-sm"
                        />
                      )}
                    </td>
                    <td className="py-1.5 pr-2 text-right tabular-nums">{line ? money(line.netMinor) : ""}</td>
                    {showMatch ? <MatchCells match={matchByItem.get(row.id)} analysis={analysis} money={money} /> : null}
                  </tr>
                );
              })}
              {showMatch && analysis
                ? analysis.match.unmatched.map((index) => {
                    const po = analysis.order.lines[index];
                    return (
                      <tr key={`po-${index}`} className="border-b border-[var(--shell-border-subtle)]" data-offer-split-po-unmatched>
                        <td />
                        <td className="py-1.5 pr-2 text-[var(--shell-text-muted)]">—</td>
                        <td className="py-1.5 pr-2 text-right">{po.quantity ?? ""}</td>
                        <td />
                        <td />
                        <td className="py-1.5 pr-2 text-right tabular-nums">
                          {po.lineTotalMinor !== null ? money(po.lineTotalMinor) : ""}
                        </td>
                        <td className="py-1.5 pr-2 text-xs text-[var(--shell-text-muted)]">{poLabel(po)}</td>
                        <td className="py-1.5 pr-2">
                          <StatusChip tone="bad">{t("financeOffers.split.po.notInOffer")}</StatusChip>
                        </td>
                      </tr>
                    );
                  })
                : null}
            </tbody>
          </table>
        </div>
        {analysis && analysis.match.orderNetMinor !== null ? (
          <div
            className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-[6px] border border-[var(--shell-border-subtle)] bg-[var(--shell-muted-bg)] px-3.5 py-2 text-sm"
            data-offer-split-po-summary
          >
            <span>
              {t("financeOffers.split.po.orderTotal")}: <b>{money(analysis.match.orderNetMinor)}</b>
            </span>
            {Math.abs(analysis.match.orderNetMinor - selectedNet) <= 1 ? (
              <StatusChip tone="ok">{t("financeOffers.split.po.totalMatches")}</StatusChip>
            ) : (
              <StatusChip tone="warn">
                {t("financeOffers.split.po.totalDiff", { net: money(Math.abs(analysis.match.orderNetMinor - selectedNet)) })}
              </StatusChip>
            )}
          </div>
        ) : null}
        <DialogFooter className="items-center sm:justify-between">
          <div className="text-sm">
            {poFile ? (
              <label className="mb-1 flex items-center gap-2 text-sm" data-offer-split-po-attach>
                <Checkbox checked={attachPo} onCheckedChange={(v) => setAttachPo(v === true)} />
                {t("financeOffers.split.po.attach")}
              </label>
            ) : null}
            {t("financeOffers.split.summary", {
              net: money(selectedNet),
              count: plan.ok ? plan.itemCount : 0,
            })}
            {completesOffer ? (
              <div className="text-xs text-[var(--status-ok-fg,var(--status-ok))]">{t("financeOffers.split.completes")}</div>
            ) : null}
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose} data-offer-split-later={afterAccept || undefined}>
              {afterAccept ? t("financeOffers.split.later") : t("common.cancel")}
            </Button>
            <Button type="button" disabled={busy || !plan.ok || !customerOrderNumber.trim()} onClick={() => void submit()} data-offer-split-submit>
              {t("financeOffers.split.submit")}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function poLabel(po: CustomerOrderLine): string {
  return [po.position ? `Pos. ${po.position}` : null, po.articleNumber, `„${po.description}“`].filter(Boolean).join(" · ");
}

function StatusChip({ tone, children }: { tone: "ok" | "warn" | "bad"; children: React.ReactNode }) {
  const cls =
    tone === "ok" ? "ui-status ui-status--ok" : tone === "warn" ? "ui-status ui-status--warn" : "ui-status ui-status--bad";
  return <span className={cn("inline-block rounded-[4px] px-1.5 py-px text-[11.5px] font-semibold whitespace-nowrap", cls)}>{children}</span>;
}

/** Spalten „In der Bestellung“ und „Abgleich“ einer Angebotsposition. */
function MatchCells({
  match,
  analysis,
  money,
}: {
  match: CustomerOrderMatchRow | undefined;
  analysis: Extract<CustomerOrderAnalysis, { ok: true }> | null;
  money: (minor: number) => string;
}) {
  const t = useT();
  if (!match || !analysis) {
    return (
      <>
        <td />
        <td />
      </>
    );
  }
  const po = analysis.order.lines[match.poLineIndex];
  return (
    <>
      <td className="py-1.5 pr-2 text-xs text-[var(--shell-text-muted)]" data-offer-split-po-line>
        {poLabel(po)}
      </td>
      <td className="py-1.5 pr-2" data-offer-split-po-status={match.status}>
        {match.status === "ok" ? (
          <StatusChip tone="ok">{t("financeOffers.split.po.ok")}</StatusChip>
        ) : match.status === "unverified" ? (
          <StatusChip tone="warn">{t("financeOffers.split.po.unverified")}</StatusChip>
        ) : match.status === "price_diff" ? (
          <StatusChip tone="warn">
            {t("financeOffers.split.po.priceDiff", {
              delta: `${match.priceDeltaMinor > 0 ? "+" : "−"}${money(Math.abs(match.priceDeltaMinor))}`,
            })}
          </StatusChip>
        ) : (
          <StatusChip tone="warn">{t("financeOffers.split.po.qtyDiff", { qty: po.quantity ?? "" })}</StatusChip>
        )}
      </td>
    </>
  );
}
