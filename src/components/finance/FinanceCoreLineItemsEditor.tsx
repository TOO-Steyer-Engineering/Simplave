"use client";

import { GripVertical, Trash2 } from "lucide-react";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Routes } from "@/lib/routes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AppTable,
  AppTableBody,
  AppTableCell,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableFooter,
  TableRow,
} from "@/components/ui/app-table";
import { FinanceLineRememberedCombobox } from "@/components/finance/FinanceLineRememberedCombobox";
import { useT } from "@/i18n/useT";
import { DOCUMENT_DETAIL_SECTION_TITLE_CLASS } from "@/lib/ui/document-detail-chrome";
import { LIST_TABLE_WIDTH_CLASS } from "@/lib/ui/list-table-patterns";
import { regionalFormatters, type EffectiveRegionalSettings } from "@/lib/regional";
import {
  headerNetMatchesLines,
  lineNetMinor,
  lineStructure,
  sumDocumentLineTotals,
  type FinanceCoreLineInput,
  type FinanceLineType,
} from "@/lib/finance/finance-line-item-totals";
import { cn } from "@/lib/utils";
import { isCompleteLineDraft } from "@/lib/finance/finance-line-item-draft";
import { catalogContainsLabel, normalizeCatalogLabel } from "@/lib/finance/finance-line-catalog";
import {
  forgetDocumentLineCatalogAction,
  listDocumentLineCatalogAction,
  rememberDocumentLineCatalogAction,
} from "@/app/(main)/dashboard/finance/_actions/finance-line-catalog";
import {
  loadLineTaxOptionsAction,
  type LineTaxRef,
} from "@/app/(main)/dashboard/finance/_actions/finance-core-line-items";
import type { DocumentTaxContext, TaxRateOption } from "@/lib/finance/tax/tax-profiles.server";
import { NativeSelect } from "@/components/ui/native-select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export type FinanceCoreLineItemView = {
  id: string;
  position: number;
  /** Zeilenart; fehlt = Position mit Preis. */
  lineType?: FinanceLineType | null;
  description: string;
  /** Detailbeschreibung (Langtext) unter der Bezeichnung. */
  details?: string | null;
  quantity: number;
  unit: string | null;
  unitPriceMinor: number;
  netMinor: number;
  /** Satz aus dem Steuerprofil (Finanzkern). */
  taxRateId?: string | null;
  /** Gespeicherter Satz in Basispunkten (Kern und Altmodell). */
  taxRateBps?: number | null;
};

type ActionResult = { ok: true } | { ok: true; id: string } | { ok: false; error: string };

type Props = {
  items: FinanceCoreLineItemView[];
  currencyCode: string;
  headerNetMinor: number;
  canEdit: boolean;
  regionalSettings: EffectiveRegionalSettings;
  onAdd: (input: FinanceCoreLineInput) => Promise<ActionResult>;
  onUpdate: (itemId: string, input: FinanceCoreLineInput) => Promise<ActionResult>;
  onDelete: (itemId: string) => Promise<ActionResult>;
  headerExtra?: ReactNode;
  /** Beleg, dessen Steuersätze und Vorschlag geladen werden; ohne: keine USt-Spalte. */
  taxRef?: LineTaxRef;
  /** Detailbeschreibung je Position anbieten (Finanzkern: Angebot, Bestellung). */
  withDetails?: boolean;
  /** Alle Positionen auf einmal entfernen (mit Rückfrage). */
  onDeleteAll?: () => Promise<ActionResult>;
  /** Überschrift, Textzeile, Leerzeile, Zwischensumme anbieten und Zeilen per Ziehen ordnen. */
  onReorder?: (orderedIds: string[]) => Promise<ActionResult>;
};

const STRUCTURE_TYPES = ["heading", "text", "spacer", "subtotal"] as const;
type StructureType = (typeof STRUCTURE_TYPES)[number];

type Draft = {
  description: string;
  details: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  /** "" = noch kein Satz (Vorschlag des Servers). */
  taxRateId: string;
};

const EMPTY_DRAFT: Draft = { description: "", details: "", quantity: "1", unit: "", unitPrice: "", taxRateId: "" };

/** Regel- und ermäßigte Sätze nur als Prozent (schmale Spalte), Sonderfälle mit Namen. */
function rateOptionLabel(rate: TaxRateOption): string {
  if (rate.category === "S" || rate.category === "AA") return percentLabel(rate.rateBp);
  return rate.label;
}

function percentLabel(rateBps: number): string {
  return `${(rateBps / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })} %`;
}

/** Option zur Position: per id (Kern) oder per Satz (Altmodell). */
function optionForItem(item: FinanceCoreLineItemView, rates: TaxRateOption[]): TaxRateOption | undefined {
  if (item.taxRateId) return rates.find((r) => r.id === item.taxRateId);
  if (item.taxRateBps != null) {
    return rates.find((r) => r.rateBp === item.taxRateBps && r.isDefault) ?? rates.find((r) => r.rateBp === item.taxRateBps);
  }
  return undefined;
}

function parseDecimal(raw: string): number {
  return Number(raw.replace(",", "."));
}

function draftToInput(draft: Draft, rates: TaxRateOption[] = [], withDetails = false): FinanceCoreLineInput | null {
  const quantity = parseDecimal(draft.quantity);
  const unitPriceNet = parseDecimal(draft.unitPrice);
  if (!draft.description.trim() || !Number.isFinite(quantity) || quantity <= 0) return null;
  if (!Number.isFinite(unitPriceNet) || unitPriceNet < 0) return null;
  const rate = rates.find((r) => r.id === draft.taxRateId);
  return {
    description: draft.description,
    ...(withDetails ? { details: draft.details.trim() || null } : {}),
    quantity,
    unit: draft.unit.trim() || null,
    unitPriceNet,
    ...(rate ? { taxRateId: rate.id, taxRateBps: rate.rateBp } : {}),
  };
}

function draftNetMinor(draft: Draft): number {
  const quantity = parseDecimal(draft.quantity);
  const unitPriceNet = parseDecimal(draft.unitPrice);
  if (!Number.isFinite(quantity) || !Number.isFinite(unitPriceNet)) return 0;
  return lineNetMinor({ quantity, unitPriceMinor: Math.round(unitPriceNet * 100) });
}

function itemToDraft(item: FinanceCoreLineItemView, rates: TaxRateOption[] = []): Draft {
  return {
    description: item.description,
    details: item.details ?? "",
    quantity: String(item.quantity),
    unit: item.unit ?? "",
    unitPrice: (item.unitPriceMinor / 100).toFixed(2),
    taxRateId: optionForItem(item, rates)?.id ?? "",
  };
}

export function FinanceCoreLineItemsEditor({
  items,
  currencyCode,
  headerNetMinor,
  canEdit,
  regionalSettings,
  onAdd,
  onUpdate,
  onDelete,
  headerExtra,
  taxRef,
  withDetails = false,
  onDeleteAll,
  onReorder,
}: Props) {
  const t = useT();
  const router = useRouter();
  const fmt = regionalFormatters(regionalSettings);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [newDraft, setNewDraft] = useState<Draft>(EMPTY_DRAFT);
  const [units, setUnits] = useState<string[]>([]);
  const [descriptions, setDescriptions] = useState<string[]>([]);
  const [tax, setTax] = useState<DocumentTaxContext | null>(null);
  // Positionen, deren Detailfeld aufgeklappt ist (auch leer); "new" für die neue Zeile.
  const [detailsOpen, setDetailsOpen] = useState<Set<string>>(new Set());
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  // Reihenfolge lokal (sofort beim Ziehen), Server folgt.
  const [order, setOrder] = useState<string[]>(items.map((item) => item.id));
  const [dragId, setDragId] = useState<string | null>(null);
  // Neue Überschrift/Textzeile: Typ, solange das Eingabefeld offen ist.
  const [newStructure, setNewStructure] = useState<{ type: "heading" | "text"; text: string } | null>(null);
  const taxKind = taxRef?.kind;
  const taxDocId = taxRef?.id;
  const rates = tax?.rates ?? [];
  const showTax = Boolean(taxRef) && !tax?.smallBusiness && rates.length > 0;

  useEffect(() => {
    if (!taxKind || !taxDocId) return;
    let cancelled = false;
    void loadLineTaxOptionsAction({ kind: taxKind, id: taxDocId })
      .then((ctx) => {
        if (cancelled) return;
        setTax(ctx);
        setNewDraft((prev) => (prev.taxRateId ? prev : { ...prev, taxRateId: ctx.suggestedRateId ?? "" }));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [taxKind, taxDocId]);

  useEffect(() => {
    setOrder(items.map((item) => item.id));
  }, [items]);

  useEffect(() => {
    setDrafts(Object.fromEntries(items.map((item) => [item.id, itemToDraft(item, rates)])));
    // rates: erst nach dem Laden der Sätze sind die Auswahlfelder der Positionen belegt
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, tax]);

  function lineBps(draft: Draft | undefined, item?: FinanceCoreLineItemView): number {
    const rate = rates.find((r) => r.id === draft?.taxRateId);
    if (rate) return rate.rateBp;
    return item?.taxRateBps ?? 0;
  }

  useEffect(() => {
    let cancelled = false;
    void listDocumentLineCatalogAction()
      .then((catalog) => {
        if (cancelled) return;
        setUnits(catalog.units);
        setDescriptions(catalog.descriptions);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const mismatch =
    items.length === 0
      ? headerNetMinor !== 0
      : !headerNetMatchesLines(
          headerNetMinor,
          items.map((item) => ({
            quantity: item.quantity,
            unitPriceMinor: item.unitPriceMinor,
            taxRateBps: 0,
          })),
        );

  const byId = new Map(items.map((item) => [item.id, item]));
  const orderedItems = order.map((id) => byId.get(id)).filter((item): item is FinanceCoreLineItemView => Boolean(item));
  for (const item of items) if (!order.includes(item.id)) orderedItems.push(item);
  const isStructure = (item: FinanceCoreLineItemView) => Boolean(item.lineType && item.lineType !== "item");
  const priced = orderedItems.filter((item) => !isStructure(item));

  const liveLines = priced.map((item) => {
    const draft = drafts[item.id];
    if (!draft) {
      return { quantity: item.quantity, unitPriceMinor: item.unitPriceMinor, taxRateBps: item.taxRateBps ?? 0 };
    }
    const input = draftToInput(draft, rates, withDetails);
    return {
      quantity: input?.quantity ?? item.quantity,
      unitPriceMinor: input ? Math.round(input.unitPriceNet * 100) : item.unitPriceMinor,
      taxRateBps: tax?.smallBusiness ? 0 : lineBps(draft, item),
    };
  });
  const newInput = draftToInput(newDraft, rates, withDetails);
  const footerLines = newInput
    ? [
        ...liveLines,
        {
          quantity: newInput.quantity,
          unitPriceMinor: Math.round(newInput.unitPriceNet * 100),
          taxRateBps: tax?.smallBusiness ? 0 : lineBps(newDraft),
        },
      ]
    : liveLines;
  const totals = sumDocumentLineTotals(footerLines);
  // Steuer je Satz für die Summenzeilen (nur Sätze über 0 %).
  const taxByRate = new Map<number, { net: number; tax: number }>();
  for (const line of footerLines) {
    const bps = line.taxRateBps ?? 0;
    if (bps <= 0) continue;
    const net = lineNetMinor(line);
    const sum = taxByRate.get(bps) ?? { net: 0, tax: 0 };
    taxByRate.set(bps, { net: sum.net + net, tax: sum.tax + Math.round((net * bps) / 10_000) });
  }
  const footerCount = priced.length + (newInput ? 1 : 0);
  const structure = lineStructure(
    orderedItems.map((item) => {
      const draft = drafts[item.id];
      return { lineType: item.lineType ?? "item", netMinor: isStructure(item) ? 0 : draft ? draftNetMinor(draft) : item.netMinor };
    }),
  );
  const colSpan = (canEdit ? 7 : 6) + (showTax ? 1 : 0);
  // Fußzeilen: Zähler unter #/Beschreibung/Menge, Beschriftung unter Einheit+Stückpreis,
  // Betrag unter Netto; danach leere Zellen für USt und Aktionen.
  const countSpan = 3;
  const labelSpan = 2;

  function run(action: () => Promise<ActionResult>, afterOk?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      afterOk?.();
      router.refresh();
    });
  }

  function patchDraft(id: string, patch: Partial<Draft>) {
    setDrafts((prev) => ({ ...prev, [id]: { ...(prev[id] ?? EMPTY_DRAFT), ...patch } }));
  }

  function rememberUnit(label: string) {
    const normalized = normalizeCatalogLabel(label);
    if (!normalized) return;
    setUnits((prev) => (catalogContainsLabel(prev, normalized) ? prev : [...prev, normalized]));
    void rememberDocumentLineCatalogAction("unit", normalized);
  }

  function rememberDescription(label: string) {
    const normalized = normalizeCatalogLabel(label);
    if (!normalized) return;
    setDescriptions((prev) => (catalogContainsLabel(prev, normalized) ? prev : [...prev, normalized]));
    void rememberDocumentLineCatalogAction("description", normalized);
  }

  function forgetDescription(label: string) {
    const normalized = normalizeCatalogLabel(label);
    if (!normalized) return;
    setDescriptions((prev) => prev.filter((item) => item.toLowerCase() !== normalized.toLowerCase()));
    void forgetDocumentLineCatalogAction("description", normalized);
  }

  function saveRow(item: FinanceCoreLineItemView, patch?: Partial<Draft>) {
    const draft = { ...(drafts[item.id] ?? itemToDraft(item, rates)), ...patch };
    if (patch) patchDraft(item.id, patch);
    const input = draftToInput(draft, rates, withDetails);
    if (!input) return;
    const unchanged =
      draft.description === item.description &&
      (!withDetails || draft.details.trim() === (item.details ?? "").trim()) &&
      parseDecimal(draft.quantity) === item.quantity &&
      (draft.unit.trim() || null) === (item.unit ?? null) &&
      Math.round(parseDecimal(draft.unitPrice) * 100) === item.unitPriceMinor &&
      draft.taxRateId === itemToDraft(item, rates).taxRateId;
    if (unchanged) return;
    rememberUnit(draft.unit);
    run(() => onUpdate(item.id, input));
  }

  function addStructure(type: StructureType, text = "") {
    run(() => onAdd({ lineType: type, description: text, quantity: 0, unitPriceNet: 0 }));
  }

  function saveStructure(item: FinanceCoreLineItemView, text: string) {
    if (text.trim() === item.description.trim()) return;
    if (!text.trim() && (item.lineType === "heading" || item.lineType === "text")) return;
    run(() => onUpdate(item.id, { lineType: item.lineType ?? "text", description: text, quantity: 0, unitPriceNet: 0 }));
  }

  function dropOn(targetId: string) {
    if (!dragId || dragId === targetId || !onReorder) return;
    const ids = orderedItems.map((item) => item.id);
    const from = ids.indexOf(dragId);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0) return;
    ids.splice(to, 0, ids.splice(from, 1)[0]);
    setOrder(ids);
    setDragId(null);
    run(() => onReorder(ids));
  }

  function submitNew(draft: Draft = newDraft) {
    if (!isCompleteLineDraft(draft)) return;
    const input = draftToInput(draft, rates, withDetails);
    if (!input) return;
    rememberUnit(draft.unit);
    run(
      () => onAdd(input),
      () => {
        setNewDraft({ ...EMPTY_DRAFT, taxRateId: tax?.suggestedRateId ?? "" });
        setDetailsOpen((prev) => {
          const next = new Set(prev);
          next.delete("new");
          return next;
        });
      },
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={DOCUMENT_DETAIL_SECTION_TITLE_CLASS}>{t("financeOffers.positions")}</h2>
        <div className="flex flex-wrap items-center gap-2">
          {canEdit && onDeleteAll && items.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-line-items-delete-all
              disabled={pending}
              onClick={() => setConfirmDeleteAll(true)}
            >
              <Trash2 className="size-3.5" aria-hidden />
              {t("financeOffers.deleteAllItems")}
            </Button>
          ) : null}
          {headerExtra}
        </div>
      </div>
      {onDeleteAll ? (
        <AlertDialog open={confirmDeleteAll} onOpenChange={setConfirmDeleteAll}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("financeOffers.deleteAllTitle")}</AlertDialogTitle>
              <AlertDialogDescription>{t("financeOffers.deleteAllDescription", { count: items.length })}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => {
                  setConfirmDeleteAll(false);
                  run(onDeleteAll);
                }}
              >
                {t("financeOffers.deleteAllItems")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
      {mismatch ? (
        <p className="rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-sm text-[var(--status-warn-fg)]">
          {t("financeOffers.lineTotalMismatch")}
        </p>
      ) : null}
      {error ? <p className="text-sm text-[var(--status-bad-fg)]">{error}</p> : null}

      <AppTable scrollable={false} className={LIST_TABLE_WIDTH_CLASS}>
        <AppTableHeader>
          <TableRow>
            <AppTableHead className="w-16">#</AppTableHead>
            <AppTableHead>{t("common.description")}</AppTableHead>
            <AppTableHead className={showTax ? "w-20" : "w-28"}>{t("financeOffers.qty")}</AppTableHead>
            <AppTableHead className={showTax ? "w-28" : "w-32"}>{t("financeOffers.unit")}</AppTableHead>
            <AppTableHead className={showTax ? "w-28" : "w-36"}>{t("financeOffers.unitPrice")}</AppTableHead>
            <AppTableHead className={showTax ? "w-28" : "w-36"}>{t("finance.net")}</AppTableHead>
            {showTax ? <AppTableHead className="w-24">{t("finance.vatColumn")}</AppTableHead> : null}
            {canEdit ? <AppTableHead className="w-10" /> : null}
          </TableRow>
        </AppTableHeader>
        <AppTableBody>
          {items.length === 0 && !canEdit ? (
            <AppTableEmptyRow colSpan={colSpan}>{t("financeOffers.noPositionsHint")}</AppTableEmptyRow>
          ) : (
            orderedItems.map((item, index) => {
              const draft = drafts[item.id] ?? itemToDraft(item, rates);
              const dragProps =
                canEdit && onReorder
                  ? {
                      onDragOver: (e: React.DragEvent) => {
                        if (dragId) e.preventDefault();
                      },
                      onDrop: (e: React.DragEvent) => {
                        e.preventDefault();
                        dropOn(item.id);
                      },
                      "data-line-row": item.id,
                      className: cn(dragId === item.id && "opacity-50"),
                    }
                  : {};
              const handle = (
                <AppTableCell className="text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    {canEdit && onReorder ? (
                      <span
                        draggable
                        role="button"
                        tabIndex={-1}
                        aria-label={t("financeOffers.structure.drag")}
                        data-line-drag={item.id}
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = "move";
                          e.dataTransfer.setData("text/plain", item.id);
                          setDragId(item.id);
                        }}
                        onDragEnd={() => setDragId(null)}
                        className="cursor-grab text-[var(--shell-text-muted)] active:cursor-grabbing"
                      >
                        <GripVertical className="size-3.5" aria-hidden />
                      </span>
                    ) : null}
                    {structure.numbers.get(index) ?? ""}
                  </span>
                </AppTableCell>
              );
              if (isStructure(item)) {
                const type = item.lineType as StructureType;
                const remove = canEdit ? (
                  <AppTableCell className="overflow-visible text-right">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      type="button"
                      disabled={pending}
                      aria-label={t("financeOffers.removeItem")}
                      onClick={() => run(() => onDelete(item.id))}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </AppTableCell>
                ) : null;
                if (type === "subtotal") {
                  return (
                    <TableRow key={item.id} {...dragProps} data-line-type="subtotal">
                      {handle}
                      <AppTableCell colSpan={4} className="text-right text-xs font-medium text-[var(--shell-text-secondary)]">
                        {t("financeOffers.structure.subtotal")}
                      </AppTableCell>
                      <AppTableCell className="font-mono text-xs font-semibold">
                        {fmt.currency(structure.subtotals.get(index) ?? 0, currencyCode)}
                      </AppTableCell>
                      {showTax ? <AppTableCell /> : null}
                      {remove}
                    </TableRow>
                  );
                }
                return (
                  <TableRow key={item.id} {...dragProps} data-line-type={type}>
                    {handle}
                    <AppTableCell colSpan={showTax ? 6 : 5} className="overflow-visible">
                      {type === "spacer" ? (
                        <span className="text-xs text-[var(--shell-text-muted)]">{t("financeOffers.structure.spacer")}</span>
                      ) : canEdit ? (
                        <StructureTextInput
                          kind={type}
                          initial={item.description}
                          disabled={pending}
                          placeholder={t(`financeOffers.structure.${type}`)}
                          onCommit={(text) => saveStructure(item, text)}
                        />
                      ) : (
                        <span className={type === "heading" ? "font-semibold" : "italic text-[var(--shell-text-secondary)]"}>
                          {item.description}
                        </span>
                      )}
                    </AppTableCell>
                    {remove}
                  </TableRow>
                );
              }
              return (
                <TableRow key={item.id} {...dragProps}>
                  {handle}
                  <AppTableCell className={canEdit ? "overflow-visible" : "whitespace-normal break-words"}>
                    {canEdit ? (
                      <FinanceLineRememberedCombobox
                        kind="description"
                        value={draft.description}
                        options={descriptions}
                        disabled={pending}
                        onChange={(description) => patchDraft(item.id, { description })}
                        onCommit={(description) => saveRow(item, { description })}
                        onRemember={rememberDescription}
                        onForget={forgetDescription}
                      />
                    ) : (
                      item.description
                    )}
                    {withDetails ? (
                      <LineDetails
                        value={draft.details}
                        open={detailsOpen.has(item.id) || Boolean(draft.details.trim())}
                        canEdit={canEdit}
                        disabled={pending}
                        onOpen={() => setDetailsOpen((prev) => new Set(prev).add(item.id))}
                        onChange={(details) => patchDraft(item.id, { details })}
                        onCommit={() => saveRow(item)}
                      />
                    ) : null}
                  </AppTableCell>
                  <AppTableCell>
                    {canEdit ? (
                      <Input
                        type="number"
                        min="0.001"
                        step="any"
                        value={draft.quantity}
                        onChange={(e) => patchDraft(item.id, { quantity: e.target.value })}
                        onBlur={() => saveRow(item)}
                        disabled={pending}
                      />
                    ) : (
                      item.quantity
                    )}
                  </AppTableCell>
                  <AppTableCell className={canEdit ? "overflow-visible" : "whitespace-normal break-words"}>
                    {canEdit ? (
                      <FinanceLineRememberedCombobox
                        kind="unit"
                        value={draft.unit}
                        options={units}
                        disabled={pending}
                        placeholder={t("financeOffers.unit")}
                        onChange={(unit) => patchDraft(item.id, { unit })}
                        onCommit={(unit) => {
                          rememberUnit(unit);
                          saveRow(item, { unit });
                        }}
                        onRemember={rememberUnit}
                      />
                    ) : (
                      item.unit ?? "—"
                    )}
                  </AppTableCell>
                  <AppTableCell>
                    {canEdit ? (
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={draft.unitPrice}
                        onChange={(e) => patchDraft(item.id, { unitPrice: e.target.value })}
                        onBlur={() => saveRow(item)}
                        disabled={pending}
                      />
                    ) : (
                      fmt.currency(item.unitPriceMinor, currencyCode)
                    )}
                  </AppTableCell>
                  <AppTableCell className="font-mono text-xs">
                    {fmt.currency(canEdit ? draftNetMinor(draft) : item.netMinor, currencyCode)}
                  </AppTableCell>
                  {showTax ? (
                    <AppTableCell>
                      {canEdit ? (
                        <TaxRateSelect
                          rates={rates}
                          value={draft.taxRateId}
                          disabled={pending}
                          label={t("finance.vatColumn")}
                          onChange={(taxRateId) => saveRow(item, { taxRateId })}
                        />
                      ) : (
                        <span className="font-mono text-xs">{percentLabel(item.taxRateBps ?? 0)}</span>
                      )}
                    </AppTableCell>
                  ) : null}
                  {canEdit ? (
                    <AppTableCell className="overflow-visible text-right">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        type="button"
                        disabled={pending}
                        aria-label={t("financeOffers.removeItem")}
                        onClick={() => run(() => onDelete(item.id))}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </AppTableCell>
                  ) : null}
                </TableRow>
              );
            })
          )}
          {canEdit ? (
            <TableRow>
              <AppTableCell className="text-xs text-muted-foreground">{priced.length + 1}</AppTableCell>
              <AppTableCell className="overflow-visible">
                <FinanceLineRememberedCombobox
                  kind="description"
                  value={newDraft.description}
                  options={descriptions}
                  disabled={pending}
                  placeholder={t("common.description")}
                  onChange={(description) => setNewDraft((prev) => ({ ...prev, description }))}
                  onCommit={(description) => submitNew({ ...newDraft, description })}
                  onRemember={rememberDescription}
                  onForget={forgetDescription}
                />
                {withDetails ? (
                  <LineDetails
                    value={newDraft.details}
                    open={detailsOpen.has("new") || Boolean(newDraft.details.trim())}
                    canEdit
                    disabled={pending}
                    onOpen={() => setDetailsOpen((prev) => new Set(prev).add("new"))}
                    onChange={(details) => setNewDraft((prev) => ({ ...prev, details }))}
                    onCommit={() => undefined}
                  />
                ) : null}
              </AppTableCell>
              <AppTableCell>
                <Input
                  type="number"
                  min="0.001"
                  step="any"
                  value={newDraft.quantity}
                  onChange={(e) => setNewDraft((prev) => ({ ...prev, quantity: e.target.value }))}
                  placeholder={t("financeOffers.qty")}
                  disabled={pending}
                />
              </AppTableCell>
              <AppTableCell className="overflow-visible">
                <FinanceLineRememberedCombobox
                  kind="unit"
                  value={newDraft.unit}
                  options={units}
                  disabled={pending}
                  placeholder={t("financeOffers.unit")}
                  onChange={(unit) => setNewDraft((prev) => ({ ...prev, unit }))}
                  onCommit={(unit) => {
                    setNewDraft((prev) => ({ ...prev, unit }));
                    rememberUnit(unit);
                  }}
                  onRemember={rememberUnit}
                />
              </AppTableCell>
              <AppTableCell>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={newDraft.unitPrice}
                  onChange={(e) => setNewDraft((prev) => ({ ...prev, unitPrice: e.target.value }))}
                  onBlur={(e) => submitNew({ ...newDraft, unitPrice: e.target.value })}
                  placeholder={t("financeOffers.unitPrice")}
                  disabled={pending}
                />
              </AppTableCell>
              <AppTableCell className="font-mono text-xs">
                {fmt.currency(draftNetMinor(newDraft), currencyCode)}
              </AppTableCell>
              {showTax ? (
                <AppTableCell>
                  <TaxRateSelect
                    rates={rates}
                    value={newDraft.taxRateId}
                    disabled={pending}
                    label={t("finance.vatColumn")}
                    onChange={(taxRateId) => setNewDraft((prev) => ({ ...prev, taxRateId }))}
                  />
                </AppTableCell>
              ) : null}
              <AppTableCell />
            </TableRow>
          ) : null}
          {canEdit && newStructure ? (
            <TableRow data-line-type-new={newStructure.type}>
              <AppTableCell />
              <AppTableCell colSpan={showTax ? 6 : 5} className="overflow-visible">
                <StructureTextInput
                  kind={newStructure.type}
                  initial=""
                  autoFocus
                  disabled={pending}
                  placeholder={t(`financeOffers.structure.${newStructure.type}`)}
                  onCommit={(text) => {
                    setNewStructure(null);
                    if (text.trim()) addStructure(newStructure.type, text);
                  }}
                />
              </AppTableCell>
              <AppTableCell />
            </TableRow>
          ) : null}
        </AppTableBody>
        <TableFooter>
          {/* Labels under unit price, amounts under line net; trailing cells for tax column and actions. */}
          <TableRow>
            <AppTableCell colSpan={countSpan}>
              {footerCount} {t("financeOffers.positions")}
            </AppTableCell>
            <AppTableCell colSpan={labelSpan}>{t("finance.net")}</AppTableCell>
            <AppTableCell className="font-mono text-xs">{fmt.currency(totals.netMinor, currencyCode)}</AppTableCell>
            {showTax ? <AppTableCell /> : null}
            {canEdit ? <AppTableCell /> : null}
          </TableRow>
          {[...taxByRate.entries()]
            .sort(([a], [b]) => b - a)
            .map(([bps, sum]) => (
              <TableRow key={bps}>
                <AppTableCell colSpan={countSpan} />
                <AppTableCell colSpan={labelSpan}>
                  {t("finance.vatOn", { rate: percentLabel(bps), net: fmt.currency(sum.net, currencyCode) })}
                </AppTableCell>
                <AppTableCell className="font-mono text-xs">{fmt.currency(sum.tax, currencyCode)}</AppTableCell>
                {showTax ? <AppTableCell /> : null}
                {canEdit ? <AppTableCell /> : null}
              </TableRow>
            ))}
          <TableRow>
            <AppTableCell colSpan={countSpan} />
            <AppTableCell colSpan={labelSpan}>{t("finance.gross")}</AppTableCell>
            <AppTableCell className="font-mono text-xs">{fmt.currency(totals.grossMinor, currencyCode)}</AppTableCell>
            {showTax ? <AppTableCell /> : null}
            {canEdit ? <AppTableCell /> : null}
          </TableRow>
          {tax?.smallBusiness && tax.smallBusinessNote ? (
            <TableRow>
              <AppTableCell colSpan={colSpan} className="text-xs text-muted-foreground">
                {tax.smallBusinessNote}
              </AppTableCell>
            </TableRow>
          ) : null}
          {taxRef && tax && !tax.profileId ? (
            <TableRow>
              <AppTableCell colSpan={colSpan} className="text-xs text-muted-foreground">
                {t("finance.vatNoProfile")}{" "}
                <Link href={Routes.company.taxes} className="ui-link font-medium" data-tax-profile-link>
                  {t("finance.vatNoProfileLink")}
                </Link>
              </AppTableCell>
            </TableRow>
          ) : null}
        </TableFooter>
      </AppTable>
      {canEdit && onReorder ? (
        <div className="flex flex-wrap gap-1.5" data-line-structure-buttons>
          {STRUCTURE_TYPES.map((type) => (
            <Button
              key={type}
              type="button"
              variant="outline"
              size="sm"
              disabled={pending}
              data-add-line-type={type}
              onClick={() => (type === "heading" || type === "text" ? setNewStructure({ type, text: "" }) : addStructure(type))}
            >
              + {t(`financeOffers.structure.${type}`)}
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function TaxRateSelect({
  rates,
  value,
  disabled,
  label,
  onChange,
}: {
  rates: TaxRateOption[];
  value: string;
  disabled: boolean;
  label: string;
  onChange: (taxRateId: string) => void;
}) {
  return (
    <NativeSelect
      aria-label={label}
      className="w-full"
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    >
      {value === "" ? <option value="">—</option> : null}
      {rates.map((rate) => (
        <option key={rate.id} value={rate.id}>
          {rateOptionLabel(rate)}
        </option>
      ))}
    </NativeSelect>
  );
}

/** Detailbeschreibung unter der Bezeichnung: zuerst ein Link, dann ein mitwachsendes Textfeld. */
function LineDetails({
  value,
  open,
  canEdit,
  disabled,
  onOpen,
  onChange,
  onCommit,
}: {
  value: string;
  open: boolean;
  canEdit: boolean;
  disabled: boolean;
  onOpen: () => void;
  onChange: (value: string) => void;
  onCommit: () => void;
}) {
  const t = useT();
  if (!canEdit) {
    return value.trim() ? (
      <p className="mt-1 text-xs whitespace-pre-wrap text-[var(--shell-text-secondary)]">{value}</p>
    ) : null;
  }
  if (!open) {
    return (
      <button
        type="button"
        data-line-details-add
        disabled={disabled}
        className="mt-1 text-xs text-[var(--theme-link)] hover:underline"
        onClick={onOpen}
      >
        + {t("financeOffers.details")}
      </button>
    );
  }
  return (
    <textarea
      value={value}
      rows={Math.min(8, Math.max(2, value.split("\n").length))}
      disabled={disabled}
      data-line-details
      aria-label={t("financeOffers.details")}
      placeholder={t("financeOffers.detailsPlaceholder")}
      className="mt-1.5 w-full resize-y rounded-[5px] border border-[var(--input)] bg-transparent px-2.5 py-1.5 text-xs leading-relaxed outline-none focus-visible:outline-2 focus-visible:outline-[var(--theme-brand-primary)]"
      onChange={(e) => onChange(e.target.value)}
      onBlur={onCommit}
    />
  );
}

/** Text einer Überschrift oder Textzeile; speichert beim Verlassen oder mit Enter. */
function StructureTextInput({
  kind,
  initial,
  disabled,
  placeholder,
  autoFocus,
  onCommit,
}: {
  kind: "heading" | "text";
  initial: string;
  disabled: boolean;
  placeholder: string;
  autoFocus?: boolean;
  onCommit: (text: string) => void;
}) {
  const [value, setValue] = useState(initial);
  useEffect(() => setValue(initial), [initial]);
  return (
    <Input
      value={value}
      autoFocus={autoFocus}
      disabled={disabled}
      placeholder={placeholder}
      data-structure-input={kind}
      className={kind === "heading" ? "font-semibold" : "italic"}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => onCommit(value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
      }}
    />
  );
}
