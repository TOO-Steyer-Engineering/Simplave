"use client";

import { ChevronLeft } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LINK_PICKER_FIELD_CLASS } from "@/components/ui/link-picker-popover";
import { useI18n } from "@/i18n/I18nProvider";
import { createClient as createBrowserSupabase } from "@/lib/database/browser";
import {
  CUSTOMER_SCOPED_TYPES,
  DOCUMENT_TYPES,
  formatLinkAmount,
  formatLinkDate,
  linkTargetStatusKey,
  type LinkSuggestion,
  type RichLinkTarget,
} from "@/lib/mail/link-targets";
import { financeDocumentStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import { cn } from "@/lib/utils";

/** Reiter oben; seltene Arten unter „Mehr“. */
const MAIN_TYPES = ["customer", "order", "offer", "invoice", "project"] as const;
const MORE_TYPES = ["supplier", "lead", "task", "ticket", "document"] as const;

export const MAIL_LINK_ENTITY_LABEL_KEY: Record<string, string> = {
  customer: "mail.entity.customer",
  supplier: "mail.entity.supplier",
  lead: "mail.entity.lead",
  customer_contact: "mail.entity.customerContact",
  vendor_contact: "mail.entity.vendorContact",
  project: "mail.entity.project",
  task: "mail.entity.task",
  ticket: "mail.entity.ticket",
  offer: "mail.entity.offer",
  order: "mail.entity.order",
  invoice: "mail.entity.invoice",
  document: "mail.entity.document",
  appointment: "mail.entity.appointment",
};

type Customer = { id: string; name: string; number: string | null };

/**
 * „Verknüpfen mit…“: Reiter je Art, Treffer mit Nummer, Status, Betreff, Datum und Betrag.
 * Ist ein Kunde verknüpft, zeigen Belege und Projekte nur seine (abwählbar); ohne Kunden lässt
 * sich erst ein Kunde wählen. Oben stehen Vorschläge, die zur Mail passen.
 */
export function MailLinkPicker({
  messageId,
  linkedKeys,
  linkedCustomer,
  onSelect,
}: {
  messageId: string;
  /** „type:id“ der schon verknüpften Einträge (werden ausgeblendet). */
  linkedKeys: Set<string>;
  linkedCustomer: Customer | null;
  onSelect: (entityType: string, entityId: string) => Promise<void>;
}) {
  const { t } = useI18n();
  const supabase = useMemo(() => createBrowserSupabase(), []);
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<string>("customer");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<RichLinkTarget[]>([]);
  const [loading, setLoading] = useState(false);
  const [onlyLinkedCustomer, setOnlyLinkedCustomer] = useState(true);
  const [pickedCustomer, setPickedCustomer] = useState<Customer | null>(null);
  const [choosingCustomer, setChoosingCustomer] = useState(false);
  const [suggestions, setSuggestions] = useState<Array<RichLinkTarget & { entity_type: string }>>([]);

  const scoped = CUSTOMER_SCOPED_TYPES.has(type) && !choosingCustomer;
  const filterCustomer = scoped
    ? linkedCustomer
      ? onlyLinkedCustomer
        ? linkedCustomer
        : null
      : pickedCustomer
    : null;
  const searchType = choosingCustomer ? "customer" : type;

  // Vorschläge einmal je Öffnen laden und mit Details anreichern.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void (async () => {
      const { data } = await supabase.schema("mail").rpc("suggest_link_targets", { p_message_id: messageId });
      const rows = ((data as LinkSuggestion[] | null) ?? []).filter(
        (row) => !linkedKeys.has(`${row.entity_type}:${row.entity_id}`),
      );
      const byType = new Map<string, string[]>();
      for (const row of rows) byType.set(row.entity_type, [...(byType.get(row.entity_type) ?? []), row.entity_id]);
      const enriched: Array<RichLinkTarget & { entity_type: string }> = [];
      await Promise.all(
        [...byType].map(async ([entityType, ids]) => {
          const { data: details } = await supabase.schema("mail").rpc("search_link_targets_rich", {
            p_entity_type: entityType,
            p_query: "",
            p_limit: 50,
            p_ids: ids,
          });
          for (const row of (details as RichLinkTarget[] | null) ?? []) enriched.push({ ...row, entity_type: entityType });
        }),
      );
      if (!cancelled) setSuggestions(enriched);
    })();
    return () => {
      cancelled = true;
    };
    // linkedKeys ändert sich mit jeder Verknüpfung; Vorschläge nur beim Öffnen neu laden.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, messageId, supabase]);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    const timer = setTimeout(() => {
      void supabase
        .schema("mail")
        .rpc("search_link_targets_rich", {
          p_entity_type: searchType,
          p_query: query,
          p_limit: 50,
          p_customer_id: filterCustomer?.id ?? null,
        })
        .then(({ data }) => {
          setResults((data as RichLinkTarget[] | null) ?? []);
          setLoading(false);
        });
    }, 200);
    return () => clearTimeout(timer);
  }, [open, searchType, query, filterCustomer?.id, supabase]);

  const typeSuggestions = choosingCustomer
    ? []
    : suggestions.filter(
        (row) =>
          row.entity_type === type &&
          !linkedKeys.has(`${type}:${row.entity_id}`) &&
          (!filterCustomer || row.customer_id === filterCustomer.id),
      );
  const suggestedIds = new Set(typeSuggestions.map((row) => row.entity_id));
  const listRows = results.filter(
    (row) => !suggestedIds.has(row.entity_id) && (choosingCustomer || !linkedKeys.has(`${type}:${row.entity_id}`)),
  );

  function reset() {
    setQuery("");
    setChoosingCustomer(false);
  }

  async function pick(row: RichLinkTarget) {
    if (choosingCustomer) {
      setPickedCustomer({ id: row.entity_id, name: row.label, number: row.number_value });
      setChoosingCustomer(false);
      setQuery("");
      return;
    }
    await onSelect(type, row.entity_id);
    setOpen(false);
    reset();
  }

  const label = (entityType: string) =>
    MAIL_LINK_ENTITY_LABEL_KEY[entityType] ? t(MAIL_LINK_ENTITY_LABEL_KEY[entityType]) : entityType;
  const customerText = (c: Customer) => (c.number ? `${c.name} (${c.number})` : c.name);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <PopoverTrigger
        render={
          <Button variant="outline" size="sm" className="h-6 px-2 text-xs" data-mail-link-add>
            {`+ ${t("mail.links.add")}`}
          </Button>
        }
      />
      <PopoverContent
        align="start"
        className="w-[30rem] max-w-[calc(100vw-1.5rem)] gap-0 rounded-xl border border-[var(--shell-border-subtle)] bg-[var(--shell-main-bg)] p-0 text-[var(--shell-text-primary)] shadow-md ring-0"
        data-mail-link-picker
      >
        <div className="flex flex-wrap items-end gap-x-1 border-b border-[var(--shell-border-subtle)] px-2 pt-1.5" role="tablist">
          {MAIN_TYPES.map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={type === value}
              data-mail-link-tab={value}
              onClick={() => {
                setType(value);
                setChoosingCustomer(false);
              }}
              className={cn(
                "-mb-px border-b-2 px-2 py-1.5 text-[13px]",
                type === value
                  ? "border-[var(--theme-brand-primary)] font-semibold text-[var(--shell-text-primary)]"
                  : "border-transparent text-[var(--shell-text-secondary)] hover:text-[var(--shell-text-primary)]",
              )}
            >
              {label(value)}
            </button>
          ))}
          <select
            aria-label={t("mail.links.more")}
            className={cn(
              "mb-1 ml-auto h-7 rounded-md border border-transparent bg-transparent px-1 text-[13px] hover:border-[var(--shell-border-subtle)]",
              (MORE_TYPES as readonly string[]).includes(type) ? "font-semibold" : "text-[var(--shell-text-secondary)]",
            )}
            value={(MORE_TYPES as readonly string[]).includes(type) ? type : ""}
            onChange={(event) => {
              if (event.target.value) {
                setType(event.target.value);
                setChoosingCustomer(false);
              }
            }}
          >
            <option value="">{t("mail.links.more")}</option>
            {MORE_TYPES.map((value) => (
              <option key={value} value={value}>
                {label(value)}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2 p-2">
          {choosingCustomer ? (
            <button
              type="button"
              className="inline-flex items-center gap-1 text-[13px] text-[var(--theme-link)]"
              onClick={() => setChoosingCustomer(false)}
            >
              <ChevronLeft className="size-3.5" aria-hidden />
              {t("mail.links.chooseCustomerBack", { type: label(type) })}
            </button>
          ) : null}
          <input
            type="search"
            autoFocus
            aria-label={t("mail.links.searchPlaceholder")}
            className={LINK_PICKER_FIELD_CLASS}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={
              searchType === "customer"
                ? t("mail.links.searchCustomer")
                : DOCUMENT_TYPES.has(searchType)
                  ? t("mail.links.searchDocument")
                  : t("mail.links.searchPlaceholder")
            }
          />
          {scoped ? (
            linkedCustomer ? (
              <label className="flex cursor-pointer items-center gap-2 rounded-md bg-[var(--shell-muted-bg)] px-2 py-1.5 text-[13px]" data-mail-link-only-customer>
                <Checkbox checked={onlyLinkedCustomer} onCheckedChange={(next) => setOnlyLinkedCustomer(Boolean(next))} />
                <span className="min-w-0 truncate">
                  {t("mail.links.onlyCustomer", { name: customerText(linkedCustomer) })}
                </span>
              </label>
            ) : (
              <div className="flex items-center gap-2 rounded-md bg-[var(--shell-muted-bg)] px-2 py-1 text-[13px]">
                <span className="text-[var(--shell-text-muted)]">{t("mail.entity.customer")}:</span>
                <button
                  type="button"
                  className="min-w-0 truncate text-left text-[var(--theme-link)]"
                  onClick={() => {
                    setChoosingCustomer(true);
                    setQuery("");
                  }}
                  data-mail-link-pick-customer
                >
                  {pickedCustomer ? customerText(pickedCustomer) : t("mail.links.allCustomers")}
                </button>
                {pickedCustomer ? (
                  <button
                    type="button"
                    className="ml-auto text-[var(--shell-text-muted)] hover:text-[var(--shell-text-primary)]"
                    aria-label={t("mail.links.clearCustomer")}
                    onClick={() => setPickedCustomer(null)}
                  >
                    ×
                  </button>
                ) : null}
              </div>
            )
          ) : null}

          <div className="max-h-80 overflow-y-auto">
            {typeSuggestions.length > 0 ? (
              <>
                <SectionLabel>{t("mail.links.suggestedForMail")}</SectionLabel>
                {typeSuggestions.map((row) => (
                  <ResultRow key={row.entity_id} type={type} row={row} suggested onPick={() => void pick(row)} />
                ))}
                <SectionLabel>
                  {filterCustomer && scoped ? t("mail.links.moreOfCustomer") : t("mail.links.all")}
                </SectionLabel>
              </>
            ) : null}
            {listRows.length === 0 ? (
              <p className="px-2 py-3 text-center text-xs text-[var(--shell-text-muted)]">
                {loading ? t("mail.links.loading") : t("mail.links.noResults")}
              </p>
            ) : (
              listRows.map((row) => (
                <ResultRow key={row.entity_id} type={searchType} row={row} onPick={() => void pick(row)} />
              ))
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="m-0 px-2 pt-2 pb-1 text-[11px] font-medium tracking-[0.05em] text-[var(--shell-text-muted)] uppercase">
      {children}
    </p>
  );
}

function ResultRow({
  type,
  row,
  suggested = false,
  onPick,
}: {
  type: string;
  row: RichLinkTarget;
  suggested?: boolean;
  onPick: () => void;
}) {
  const { t, locale } = useI18n();
  const isDoc = DOCUMENT_TYPES.has(type);
  const statusKey = linkTargetStatusKey(type, row.status);
  const amount = formatLinkAmount(row.amount_minor, row.currency_code, locale);
  const date = formatLinkDate(row.doc_date, locale);
  const meta =
    type === "customer"
      ? [row.sublabel, row.open_orders != null ? t("mail.links.openOrders", { count: row.open_orders }) : null]
      : [date, isDoc ? row.sublabel : null];
  const secondLine = isDoc ? row.title : type === "customer" ? null : row.sublabel;

  return (
    <button
      type="button"
      onClick={onPick}
      data-mail-link-result={row.entity_id}
      className={cn(
        "flex w-full items-start gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-[color-mix(in_srgb,var(--shell-text-muted)_12%,transparent)]",
        suggested && "border border-[color-mix(in_srgb,var(--status-warn-fg,#b7791f)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-warn-fg,#b7791f)_7%,transparent)]",
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-2">
          <span className={cn("min-w-0 truncate text-sm", isDoc ? "font-mono text-[13px] font-semibold" : "font-medium")}>
            {row.label}
          </span>
          {statusKey ? (
            <Badge variant={financeDocumentStatusBadgeVariant(row.status ?? "")} className="shrink-0">
              {t(statusKey)}
            </Badge>
          ) : null}
          {suggested ? (
            <span className="ml-auto shrink-0 text-[11px] text-[var(--shell-text-muted)]">{t("mail.links.suggestion")}</span>
          ) : null}
        </span>
        {secondLine ? <span className="block truncate text-[13px]">{secondLine}</span> : null}
        {meta.some(Boolean) ? (
          <span className="block truncate text-xs text-[var(--shell-text-muted)]">{meta.filter(Boolean).join(" · ")}</span>
        ) : null}
      </span>
      {amount ? <span className="shrink-0 pt-0.5 text-xs tabular-nums text-[var(--shell-text-secondary)]">{amount}</span> : null}
    </button>
  );
}
