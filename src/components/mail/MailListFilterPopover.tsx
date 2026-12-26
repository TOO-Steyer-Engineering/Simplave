"use client";

import { SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { LINK_PICKER_FIELD_CLASS } from "@/components/ui/link-picker-popover";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useI18n } from "@/i18n/I18nProvider";
import { createClient as createBrowserSupabase } from "@/lib/database/browser";
import type { RichLinkTarget } from "@/lib/mail/link-targets";
import type { MailMessageListFilter } from "@/lib/mail/mail-query-keys";
import { cn } from "@/lib/utils";

const SINCE_OPTIONS = [7, 30, 90, 365] as const;

/** Zahl der Filter, die nur im Popover stehen (für „Filter · n“). */
export function advancedFilterCount(filter: MailMessageListFilter): number {
  return [filter.sinceDays, filter.party?.trim(), filter.customer, filter.order].filter(Boolean).length;
}

/**
 * „Filter“: Zeitraum, Von/An, Kunde und Auftrag (über die Mail-Verknüpfungen). Die Auswahl
 * gilt erst mit „Anwenden“; aktive Filter stehen danach als Chips in der Leiste.
 */
export function MailListFilterPopover({
  filter,
  onApply,
  buttonClassName,
}: {
  filter: MailMessageListFilter;
  onApply: (next: MailMessageListFilter) => void;
  buttonClassName: string;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<MailMessageListFilter>(filter);
  const count = advancedFilterCount(filter);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setDraft(filter);
      }}
    >
      <PopoverTrigger
        render={
          <button type="button" className={cn(buttonClassName, "inline-flex items-center gap-1")} data-mail-filter-open>
            <SlidersHorizontal className="size-3" aria-hidden />
            {count > 0 ? t("mail.listFilter.buttonCount", { count }) : t("mail.listFilter.button")}
          </button>
        }
      />
      <PopoverContent
        align="start"
        className="w-[22rem] max-w-[calc(100vw-1.5rem)] gap-3 rounded-xl border border-[var(--shell-border-subtle)] bg-[var(--shell-main-bg)] p-3 text-[13px] text-[var(--shell-text-primary)] shadow-md ring-0"
        data-mail-filter
      >
        <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-2 gap-y-2">
          <label htmlFor="mail-filter-since" className="text-[var(--shell-text-secondary)]">
            {t("mail.listFilter.since")}
          </label>
          <select
            id="mail-filter-since"
            className={LINK_PICKER_FIELD_CLASS}
            value={draft.sinceDays ?? ""}
            onChange={(e) => setDraft({ ...draft, sinceDays: Number(e.target.value) || undefined })}
          >
            <option value="">{t("mail.listFilter.sinceAll")}</option>
            {SINCE_OPTIONS.map((days) => (
              <option key={days} value={days}>
                {t("mail.listFilter.sinceDays", { days })}
              </option>
            ))}
          </select>
          <label htmlFor="mail-filter-party" className="text-[var(--shell-text-secondary)]">
            {t("mail.listFilter.party")}
          </label>
          <input
            id="mail-filter-party"
            className={LINK_PICKER_FIELD_CLASS}
            value={draft.party ?? ""}
            placeholder={t("mail.listFilter.partyPlaceholder")}
            onChange={(e) => setDraft({ ...draft, party: e.target.value || undefined })}
          />
          <span className="text-[var(--shell-text-secondary)]">{t("mail.entity.customer")}</span>
          <EntityFilterField
            entityType="customer"
            value={draft.customer ?? null}
            onChange={(customer) => setDraft({ ...draft, customer: customer ?? undefined })}
          />
          <span className="text-[var(--shell-text-secondary)]">{t("mail.entity.order")}</span>
          <EntityFilterField
            entityType="order"
            customerId={draft.customer?.id ?? null}
            value={draft.order ?? null}
            onChange={(order) => setDraft({ ...draft, order: order ?? undefined })}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <CheckRow
            checked={Boolean(draft.attachments)}
            label={t("mail.listFilter.attachments")}
            onChange={(v) => setDraft({ ...draft, attachments: v || undefined })}
          />
          <CheckRow
            checked={Boolean(draft.unread)}
            label={t("mail.filterUnread")}
            onChange={(v) => setDraft({ ...draft, unread: v || undefined })}
          />
          <CheckRow
            checked={Boolean(draft.unassigned)}
            label={t("mail.filterUnassigned")}
            onChange={(v) => setDraft({ ...draft, unassigned: v || undefined })}
          />
        </div>
        <div className="flex justify-between gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setDraft({ ...draft, sinceDays: undefined, party: undefined, customer: undefined, order: undefined, attachments: undefined, unread: undefined, unassigned: undefined })
            }
          >
            {t("mail.listFilter.reset")}
          </Button>
          <Button
            type="button"
            size="sm"
            data-mail-filter-apply
            onClick={() => {
              onApply(draft);
              setOpen(false);
            }}
          >
            {t("mail.listFilter.apply")}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function CheckRow({ checked, label, onChange }: { checked: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2">
      <input type="checkbox" className="size-3.5 accent-[var(--theme-brand-primary)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

/** Kleines Suchfeld mit Trefferliste für Kunde bzw. Auftrag (Auftrag ggf. nur des Kunden). */
function EntityFilterField({
  entityType,
  customerId = null,
  value,
  onChange,
}: {
  entityType: "customer" | "order";
  customerId?: string | null;
  value: { id: string; label: string } | null;
  onChange: (next: { id: string; label: string } | null) => void;
}) {
  const { t } = useI18n();
  const supabase = useMemo(() => createBrowserSupabase(), []);
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [results, setResults] = useState<RichLinkTarget[]>([]);

  useEffect(() => {
    if (!focused || value) return;
    const timer = setTimeout(() => {
      void supabase
        .schema("mail")
        .rpc("search_link_targets_rich", {
          p_entity_type: entityType,
          p_query: query,
          p_limit: 8,
          p_customer_id: entityType === "order" ? customerId : null,
        })
        .then(({ data }) => setResults((data as RichLinkTarget[] | null) ?? []));
    }, 200);
    return () => clearTimeout(timer);
  }, [focused, query, value, entityType, customerId, supabase]);

  if (value) {
    return (
      <span className={cn(LINK_PICKER_FIELD_CLASS, "flex items-center gap-2")}>
        <span className="min-w-0 flex-1 truncate">{value.label}</span>
        <button type="button" aria-label={t("mail.listFilter.remove")} className="text-[var(--shell-text-muted)]" onClick={() => onChange(null)}>
          ×
        </button>
      </span>
    );
  }
  return (
    <div className="relative">
      <input
        className={LINK_PICKER_FIELD_CLASS}
        value={query}
        placeholder={entityType === "customer" ? t("mail.links.searchCustomer") : t("mail.listFilter.orderPlaceholder")}
        onFocus={() => setFocused(true)}
        onBlur={() => setTimeout(() => setFocused(false), 150)}
        onChange={(e) => setQuery(e.target.value)}
        data-mail-filter-entity={entityType}
      />
      {focused && results.length > 0 ? (
        <ul className="absolute inset-x-0 top-full z-10 mt-1 max-h-48 overflow-y-auto rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-main-bg)] p-1 shadow-md">
          {results.map((row) => {
            const label =
              entityType === "customer" && row.number_value ? `${row.label} (${row.number_value})` : row.label;
            return (
              <li key={row.entity_id}>
                <button
                  type="button"
                  className="w-full rounded-md px-2 py-1 text-left hover:bg-[color-mix(in_srgb,var(--shell-text-muted)_12%,transparent)]"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onChange({ id: row.entity_id, label });
                    setQuery("");
                  }}
                >
                  <span className={cn("block truncate", entityType === "order" && "font-mono")}>{label}</span>
                  {entityType === "order" && row.title ? (
                    <span className="block truncate text-xs text-[var(--shell-text-muted)]">{row.title}</span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
