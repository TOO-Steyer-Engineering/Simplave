"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import {
  savePurchaseOrderItems,
  updatePurchaseOrderHeader,
} from "@/app/(main)/dashboard/finance/finance-core-purchase-orders/actions";
import type { PurchaseOrderOption } from "@/components/finance/purchase-orders/NewPurchaseOrderDialog";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/i18n/useT";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { appToast } from "@/lib/ui/app-toast";

export type PurchaseOrderEditorItem = {
  key: string;
  title: string;
  description: string;
  quantity: number;
  unit: string;
  unitPriceMinor: number;
  taxRateBps: number;
};

type ItemDraft = {
  key: string;
  title: string;
  description: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  taxPercent: string;
};

/** „1.234,50“ oder „1234.5“ → Zahl; leer oder ungültig → 0. */
function parseDecimal(value: string): number {
  const raw = value.trim().replace(/\s/g, "");
  if (!raw) return 0;
  const normalized = raw.includes(",") ? raw.replace(/\./g, "").replace(",", ".") : raw;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
}

function formatDecimal(value: number, digits = 2): string {
  return value.toLocaleString("de-DE", { minimumFractionDigits: 0, maximumFractionDigits: digits, useGrouping: false });
}

function toDraft(item: PurchaseOrderEditorItem): ItemDraft {
  return {
    key: item.key,
    title: item.title,
    description: item.description,
    quantity: formatDecimal(item.quantity, 3),
    unit: item.unit,
    unitPrice: formatDecimal(item.unitPriceMinor / 100),
    taxPercent: formatDecimal(item.taxRateBps / 100),
  };
}

let newKey = 0;
function emptyDraft(taxPercent: string): ItemDraft {
  newKey += 1;
  return { key: `new-${newKey}`, title: "", description: "", quantity: "1", unit: "", unitPrice: "", taxPercent };
}

/** Kopfdaten und Positionen einer Bestellung. */
export function PurchaseOrderEditor({
  editable,
  projects,
  header,
  items,
}: {
  editable: boolean;
  projects: PurchaseOrderOption[];
  header: {
    id: string;
    subject: string | null;
    projectId: string | null;
    orderDate: string;
    deliveryDate: string | null;
    introText: string | null;
    closingText: string | null;
    notesInternal: string | null;
    currencyCode: string;
    totalNetMinor: number;
    totalTaxMinor: number;
    totalGrossMinor: number;
  };
  items: PurchaseOrderEditorItem[];
}) {
  const t = useT();
  const router = useRouter();
  const fmt = useRegionalFormatters();
  const [subject, setSubject] = useState(header.subject ?? "");
  const [projectId, setProjectId] = useState(header.projectId ?? "");
  const [orderDate, setOrderDate] = useState(header.orderDate);
  const [deliveryDate, setDeliveryDate] = useState(header.deliveryDate ?? "");
  const [introText, setIntroText] = useState(header.introText ?? "");
  const [closingText, setClosingText] = useState(header.closingText ?? "");
  const [notesInternal, setNotesInternal] = useState(header.notesInternal ?? "");
  const [rows, setRows] = useState<ItemDraft[]>(() => (items.length ? items.map(toDraft) : [emptyDraft("19")]));
  const [busy, setBusy] = useState<"header" | "items" | null>(null);

  const totals = useMemo(() => {
    let net = 0;
    let tax = 0;
    for (const row of rows) {
      const lineNet = Math.round(parseDecimal(row.quantity) * Math.round(parseDecimal(row.unitPrice) * 100));
      net += lineNet;
      tax += Math.round((lineNet * Math.round(parseDecimal(row.taxPercent) * 100)) / 10000);
    }
    return { net, tax, gross: net + tax };
  }, [rows]);

  function updateRow(key: string, patch: Partial<ItemDraft>) {
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  async function saveHeader() {
    setBusy("header");
    const result = await updatePurchaseOrderHeader({
      id: header.id,
      subject,
      projectId: projectId || null,
      orderDate,
      deliveryDate: deliveryDate || null,
      introText,
      closingText,
      notesInternal,
    });
    setBusy(null);
    if (!result.ok) {
      appToast.error(t(result.error));
      return;
    }
    appToast.success(t("purchaseOrders.saved"));
    router.refresh();
  }

  async function saveItems() {
    setBusy("items");
    const result = await savePurchaseOrderItems(
      header.id,
      rows.map((row) => ({
        title: row.title,
        description: row.description || null,
        quantity: parseDecimal(row.quantity),
        unit: row.unit || null,
        unitPriceMinor: Math.round(parseDecimal(row.unitPrice) * 100),
        taxRateBps: Math.round(parseDecimal(row.taxPercent) * 100),
      })),
    );
    setBusy(null);
    if (!result.ok) {
      appToast.error(t(result.error));
      return;
    }
    appToast.success(t("purchaseOrders.saved"));
    router.refresh();
  }

  const label = "mb-1 block text-xs font-medium text-[var(--shell-text-secondary)]";
  const lastTax = rows[rows.length - 1]?.taxPercent ?? "19";

  return (
    <div className="space-y-6" data-purchase-order-editor>
      <section className="space-y-3">
        <h2 className="m-0 text-sm font-semibold">{t("purchaseOrders.items.title")}</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--shell-border-subtle)] text-left text-xs text-[var(--shell-text-secondary)]">
                <th className="w-8 py-2 pr-2 font-medium">#</th>
                <th className="py-2 pr-2 font-medium">{t("purchaseOrders.items.name")}</th>
                <th className="w-24 py-2 pr-2 text-right font-medium">{t("purchaseOrders.items.quantity")}</th>
                <th className="w-24 py-2 pr-2 font-medium">{t("purchaseOrders.items.unit")}</th>
                <th className="w-32 py-2 pr-2 text-right font-medium">{t("purchaseOrders.items.unitPrice")}</th>
                <th className="w-20 py-2 pr-2 text-right font-medium">{t("purchaseOrders.items.tax")}</th>
                <th className="w-32 py-2 pr-2 text-right font-medium">{t("purchaseOrders.items.total")}</th>
                {editable ? <th className="w-10" /> : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => {
                const lineNet = Math.round(parseDecimal(row.quantity) * Math.round(parseDecimal(row.unitPrice) * 100));
                return (
                  <tr key={row.key} className="border-b border-[var(--shell-border-subtle)] align-top" data-po-item>
                    <td className="py-2 pr-2 pt-3.5 text-[var(--shell-text-secondary)] tabular-nums">{index + 1}</td>
                    <td className="space-y-1 py-2 pr-2">
                      {editable ? (
                        <>
                          <Input
                            value={row.title}
                            onChange={(e) => updateRow(row.key, { title: e.target.value })}
                            placeholder={t("purchaseOrders.items.name")}
                          />
                          <Textarea
                            value={row.description}
                            rows={1}
                            onChange={(e) => updateRow(row.key, { description: e.target.value })}
                            placeholder={t("purchaseOrders.items.description")}
                            className="min-h-8 text-sm"
                          />
                        </>
                      ) : (
                        <>
                          <div className="pt-1.5 font-medium">{row.title || "—"}</div>
                          {row.description ? (
                            <div className="whitespace-pre-line text-[var(--shell-text-secondary)]">{row.description}</div>
                          ) : null}
                        </>
                      )}
                    </td>
                    <td className="py-2 pr-2">
                      {editable ? (
                        <Input
                          value={row.quantity}
                          inputMode="decimal"
                          className="text-right"
                          onChange={(e) => updateRow(row.key, { quantity: e.target.value })}
                        />
                      ) : (
                        <div className="pt-1.5 text-right tabular-nums">{row.quantity}</div>
                      )}
                    </td>
                    <td className="py-2 pr-2">
                      {editable ? (
                        <Input value={row.unit} onChange={(e) => updateRow(row.key, { unit: e.target.value })} />
                      ) : (
                        <div className="pt-1.5">{row.unit || "—"}</div>
                      )}
                    </td>
                    <td className="py-2 pr-2">
                      {editable ? (
                        <Input
                          value={row.unitPrice}
                          inputMode="decimal"
                          className="text-right"
                          onChange={(e) => updateRow(row.key, { unitPrice: e.target.value })}
                        />
                      ) : (
                        <div className="pt-1.5 text-right tabular-nums">
                          {fmt.currency(Math.round(parseDecimal(row.unitPrice) * 100), header.currencyCode)}
                        </div>
                      )}
                    </td>
                    <td className="py-2 pr-2">
                      {editable ? (
                        <Input
                          value={row.taxPercent}
                          inputMode="decimal"
                          className="text-right"
                          onChange={(e) => updateRow(row.key, { taxPercent: e.target.value })}
                        />
                      ) : (
                        <div className="pt-1.5 text-right tabular-nums">{row.taxPercent} %</div>
                      )}
                    </td>
                    <td className="py-2 pr-2 pt-3.5 text-right tabular-nums">{fmt.currency(lineNet, header.currencyCode)}</td>
                    {editable ? (
                      <td className="py-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={t("purchaseOrders.items.remove")}
                          onClick={() => setRows((prev) => prev.filter((r) => r.key !== row.key))}
                        >
                          <Trash2 className="size-4" strokeWidth={1.5} aria-hidden />
                        </Button>
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {rows.length === 0 ? (
          <p className="m-0 text-sm text-[var(--shell-text-secondary)]">{t("purchaseOrders.items.empty")}</p>
        ) : null}
        <div className="flex flex-wrap items-start justify-between gap-4">
          {editable ? (
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setRows((prev) => [...prev, emptyDraft(lastTax)])}>
                <Plus className="size-4" strokeWidth={1.5} aria-hidden />
                {t("purchaseOrders.items.add")}
              </Button>
              <Button type="button" onClick={() => void saveItems()} disabled={busy !== null} data-po-save-items>
                {t("purchaseOrders.items.save")}
              </Button>
            </div>
          ) : (
            <span />
          )}
          <dl className="m-0 grid min-w-56 grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-sm tabular-nums" data-po-totals>
            <dt className="text-[var(--shell-text-secondary)]">{t("purchaseOrders.net")}</dt>
            <dd className="m-0 text-right">{fmt.currency(totals.net, header.currencyCode)}</dd>
            <dt className="text-[var(--shell-text-secondary)]">{t("purchaseOrders.tax")}</dt>
            <dd className="m-0 text-right">{fmt.currency(totals.tax, header.currencyCode)}</dd>
            <dt className="font-semibold">{t("purchaseOrders.gross")}</dt>
            <dd className="m-0 text-right font-semibold">{fmt.currency(totals.gross, header.currencyCode)}</dd>
          </dl>
        </div>
      </section>

      <section className="space-y-3 border-t border-[var(--shell-border-subtle)] pt-5">
        <h2 className="m-0 text-sm font-semibold">{t("purchaseOrders.headerTitle")}</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <label className="block md:col-span-2">
            <span className={label}>{t("purchaseOrders.subject")}</span>
            <Input value={subject} disabled={!editable} onChange={(e) => setSubject(e.target.value)} />
          </label>
          <label className="block">
            <span className={label}>{t("purchaseOrders.project")}</span>
            <NativeSelect className="w-full" value={projectId} disabled={!editable} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">{t("purchaseOrders.noProject")}</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </NativeSelect>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className={label}>{t("purchaseOrders.orderDate")}</span>
              <DatePicker value={orderDate} disabled={!editable} onChange={(value) => setOrderDate(value)} />
            </div>
            <div>
              <span className={label}>{t("purchaseOrders.deliveryDate")}</span>
              <DatePicker value={deliveryDate} disabled={!editable} onChange={(value) => setDeliveryDate(value)} />
            </div>
          </div>
          <label className="block md:col-span-2">
            <span className={label}>{t("purchaseOrders.intro")}</span>
            <Textarea rows={3} value={introText} disabled={!editable} onChange={(e) => setIntroText(e.target.value)} />
          </label>
          <label className="block md:col-span-2">
            <span className={label}>{t("purchaseOrders.closing")}</span>
            <Textarea rows={3} value={closingText} disabled={!editable} onChange={(e) => setClosingText(e.target.value)} />
          </label>
          <label className="block md:col-span-2">
            <span className={label}>{t("purchaseOrders.notesInternal")}</span>
            <Textarea rows={2} value={notesInternal} disabled={!editable} onChange={(e) => setNotesInternal(e.target.value)} />
          </label>
        </div>
        {editable ? (
          <div className="flex justify-end">
            <Button type="button" variant="outline" onClick={() => void saveHeader()} disabled={busy !== null} data-po-save-header>
              {t("purchaseOrders.saveHeader")}
            </Button>
          </div>
        ) : null}
      </section>
    </div>
  );
}
