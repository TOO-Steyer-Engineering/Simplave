"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ListTableFilterField } from "@/components/list/ListTableFilterField";
import {
  listTableDateInputClass,
  listTableSelectTriggerClass,
} from "@/components/list/list-table-filters-classes";
import { Routes } from "@/lib/routes";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import type { CentralSteeringQuery } from "@/lib/finance/central-steering-query";
import type { AccountsPayableStatus } from "@/lib/finance/accounts-payable-types";
import {
  buildManagementLayerPresetHref,
  isManagementLayerWindowPresetActive,
  type ManagementLayerWindowPreset,
} from "@/lib/finance/finance-management-layer-window-presets";
import { financeHubNavPresetLinkClass } from "@/lib/finance/finance-hub-nav";
import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/useT";

const AP_STATUS_VALUES: AccountsPayableStatus[] = [
  "draft",
  "open",
  "partially_paid",
  "paid",
  "void",
];

const AP_STATUS_LABEL_KEY: Record<AccountsPayableStatus, string> = {
  draft: "financeAccountsPayable.statusDraft",
  open: "financeAccountsPayable.statusOpen",
  partially_paid: "financeAccountsPayable.statusPartiallyPaid",
  paid: "financeAccountsPayable.statusPaid",
  void: "financeAccountsPayable.statusVoid",
};

const WINDOW_PRESETS: ManagementLayerWindowPreset[] = ["month", "30d", "90d", "ytd"];

type Customer = { id: string; name: string | null };
type Vendor = { id: string; name: string | null; vendor_number: string | null };
type LegalEntity = { id: string; name: string | null };

type Props = {
  query: CentralSteeringQuery;
  /** Defaults to Management Layer Phase 2 route. */
  actionHref?: string;
  /** Optional Trend-Granularität für Snapshot-Bundle (GET `grain`). */
  showTrendGrain?: boolean;
  trendGrain?: "week" | "month";
  customers: readonly Customer[];
  vendors: readonly Vendor[] | null;
  legalEntities: readonly LegalEntity[] | null;
  inModal?: boolean;
  quickNav?: ReactNode;
  labels: {
    filtersTitle: string;
    filtersIntro: string;
    filterGroupStock: string;
    filterGroupStockHelp: string;
    filterAsOf: string;
    filterGroupMovement: string;
    filterGroupMovementHelp: string;
    filterProcFrom: string;
    filterProcTo: string;
    filterGroupContext: string;
    filterGroupContextHelp: string;
    filterCustomer: string;
    filterVendor: string;
    filterLegalEntity: string;
    filterApStatus: string;
    filterAll: string;
    apply: string;
    reset?: string;
    presetsLabel?: string;
    presetMonth?: string;
    preset30d?: string;
    preset90d?: string;
    presetYtd?: string;
    quickNavTitle?: string;
    scopeDetailsSummary?: string;
    /** Nur bei `showTrendGrain` (Snapshot-Bundle). */
    filterGrain?: string;
    grainMonth?: string;
    grainWeek?: string;
  };
};

function presetLabel(labels: Props["labels"], preset: ManagementLayerWindowPreset): string {
  switch (preset) {
    case "month":
      return labels.presetMonth ?? "This month";
    case "30d":
      return labels.preset30d ?? "30 days";
    case "90d":
      return labels.preset90d ?? "90 days";
    case "ytd":
      return labels.presetYtd ?? "YTD";
  }
}

function ScopeDetailsPanel({ labels }: { labels: Props["labels"] }) {
  const hints = [
    labels.filtersIntro,
    labels.filterGroupStockHelp,
    labels.filterGroupMovementHelp,
    labels.filterGroupContextHelp,
  ].filter(Boolean);

  if (hints.length === 0) return null;

  return (
    <details className="ui-section-muted rounded-[5px] px-3 py-2">
      <summary className="cursor-pointer text-[11px] font-medium ui-text-strong">
        {labels.scopeDetailsSummary ?? "Status & Hinweise"}
      </summary>
      <ul className="ui-text-muted mt-2 list-inside list-disc space-y-0.5 text-[11px]">
        {hints.map((hint) => (
          <li key={hint}>{hint}</li>
        ))}
      </ul>
    </details>
  );
}

function WindowPresetsBar({
  query,
  actionHref,
  showTrendGrain,
  trendGrain,
  labels,
}: {
  query: CentralSteeringQuery;
  actionHref: string;
  showTrendGrain: boolean;
  trendGrain: "week" | "month";
  labels: Props["labels"];
}) {
  return (
    <div className="ui-section-muted space-y-2 rounded-[5px] p-3">
      <p className="text-xs font-semibold ui-text-strong">{labels.presetsLabel ?? "Quick window"}</p>
      <div className="flex flex-wrap items-center gap-1.5">
        {WINDOW_PRESETS.map((preset) => {
          const active = isManagementLayerWindowPresetActive(query, preset);
          return (
            <Link
              key={preset}
              href={buildManagementLayerPresetHref(actionHref, query, preset, {
                showTrendGrain,
                trendGrain,
              })}
              className={financeHubNavPresetLinkClass(active)}
              aria-current={active ? "page" : undefined}
            >
              {presetLabel(labels, preset)}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function CompactFilterFields({
  query,
  showTrendGrain,
  trendGrain,
  customers,
  vendors,
  legalEntities,
  labels,
}: Omit<Props, "actionHref" | "inModal" | "quickNav">) {
  const t = useT();
  const selectClass = cn(listTableSelectTriggerClass(), "min-w-0 w-full");

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="ui-section-muted space-y-3 rounded-[5px] p-3">
          <p className="text-xs font-semibold ui-text-strong">{labels.filterGroupStock}</p>
          <ListTableFilterField id="ml-asOf" label={labels.filterAsOf}>
            <DatePicker
              name="asOf"
              defaultValue={query.asOf}
              aria-label={labels.filterAsOf}
              className={listTableDateInputClass()}
            />
          </ListTableFilterField>
        </section>

        <section className="ui-section-muted space-y-3 rounded-[5px] p-3">
          <p className="text-xs font-semibold ui-text-strong">{labels.filterGroupMovement}</p>
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex shrink-0 items-end gap-2">
              <ListTableFilterField id="ml-procFrom" label={labels.filterProcFrom}>
                <DatePicker
                  name="procFrom"
                  defaultValue={query.processFrom}
                  aria-label={labels.filterProcFrom}
                  className={listTableDateInputClass()}
                />
              </ListTableFilterField>
              <ListTableFilterField id="ml-procTo" label={labels.filterProcTo}>
                <DatePicker
                  name="procTo"
                  defaultValue={query.processTo}
                  aria-label={labels.filterProcTo}
                  className={listTableDateInputClass()}
                />
              </ListTableFilterField>
            </div>
            {showTrendGrain && labels.filterGrain && labels.grainMonth && labels.grainWeek ? (
              <ListTableFilterField id="ml-grain" label={labels.filterGrain}>
                <NativeSelect
                  name="grain"
                  defaultValue={trendGrain}
                  className={listTableSelectTriggerClass("narrow")}
                >
                  <option value="month">{labels.grainMonth}</option>
                  <option value="week">{labels.grainWeek}</option>
                </NativeSelect>
              </ListTableFilterField>
            ) : null}
          </div>
        </section>
      </div>

      <section className="ui-section-muted space-y-3 rounded-[5px] p-3">
        <p className="text-xs font-semibold ui-text-strong">{labels.filterGroupContext}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <ListTableFilterField id="ml-customer" label={labels.filterCustomer}>
            <NativeSelect name="customer" defaultValue={query.customerId ?? ""} className={selectClass}>
              <option value="">{labels.filterAll}</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name ?? c.id}
                </option>
              ))}
            </NativeSelect>
          </ListTableFilterField>
          <ListTableFilterField id="ml-vendor" label={labels.filterVendor}>
            <NativeSelect name="vendorId" defaultValue={query.vendorId ?? ""} className={selectClass}>
              <option value="">{labels.filterAll}</option>
              {(vendors ?? []).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.vendor_number ? `${v.vendor_number} · ` : ""}
                  {v.name}
                </option>
              ))}
            </NativeSelect>
          </ListTableFilterField>
          <ListTableFilterField id="ml-legalEntity" label={labels.filterLegalEntity}>
            <NativeSelect
              name="legalEntityId"
              defaultValue={query.legalEntityId ?? ""}
              className={selectClass}
            >
              <option value="">{labels.filterAll}</option>
              {(legalEntities ?? []).map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </NativeSelect>
          </ListTableFilterField>
          <ListTableFilterField id="ml-apStatus" label={labels.filterApStatus}>
            <NativeSelect name="apStatus" defaultValue={query.apStatus ?? ""} className={selectClass}>
              <option value="">{labels.filterAll}</option>
              {AP_STATUS_VALUES.map((s) => (
                <option key={s} value={s}>
                  {t(AP_STATUS_LABEL_KEY[s])}
                </option>
              ))}
            </NativeSelect>
          </ListTableFilterField>
        </div>
      </section>
    </>
  );
}

export function FinanceManagementLayerFiltersForm({
  query,
  actionHref = Routes.finance.steering,
  showTrendGrain = false,
  trendGrain = "month",
  customers,
  vendors,
  legalEntities,
  labels,
  inModal = false,
  quickNav,
}: Props) {
  const t = useT();
  const resetHref = buildManagementLayerPresetHref(actionHref, query, "month", {
    showTrendGrain,
    trendGrain: "month",
  });

  if (inModal) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <WindowPresetsBar
          query={query}
          actionHref={actionHref}
          showTrendGrain={showTrendGrain}
          trendGrain={trendGrain}
          labels={labels}
        />

        <form method="get" action={actionHref} className="flex min-h-0 flex-1 flex-col gap-4">
          <CompactFilterFields
            query={query}
            showTrendGrain={showTrendGrain}
            trendGrain={trendGrain}
            customers={customers}
            vendors={vendors}
            legalEntities={legalEntities}
            labels={labels}
          />

          {quickNav ? (
            <section className="ui-section-muted space-y-2 rounded-[5px] p-3">
              <p className="text-xs font-semibold ui-text-strong">
                {labels.quickNavTitle ?? "Source pages"}
              </p>
              {quickNav}
            </section>
          ) : null}

          <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <Button variant="primary" type="submit">
              {labels.apply}
            </Button>
            {labels.reset ? (
              <Button variant="secondary" nativeButton={false} render={<Link href={resetHref} />} size="sm">
                {labels.reset}
              </Button>
            ) : null}
          </div>
        </form>

        <ScopeDetailsPanel labels={labels} />
      </div>
    );
  }

  return (
    <form method="get" action={actionHref} className="ui-section space-y-4 p-4">
      <div>
        <p className="text-sm font-semibold ui-text-strong">{labels.filtersTitle}</p>
        <p className="mt-1 text-xs ui-text-muted">{labels.filtersIntro}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="ui-section-muted space-y-3 rounded-[5px] p-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide ui-text-secondary">
              {labels.filterGroupStock}
            </p>
            <p className="mt-0.5 text-xs ui-text-faint">{labels.filterGroupStockHelp}</p>
          </div>
          <label className="block text-xs font-medium ui-text-strong">
            {labels.filterAsOf}
            <DatePicker
              name="asOf"
              defaultValue={query.asOf}
              aria-label={labels.filterAsOf}
              className="mt-1 w-full"
            />
          </label>
        </div>

        <div className="ui-section-muted space-y-3 rounded-[5px] p-4 lg:col-span-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide ui-text-secondary">
              {labels.filterGroupMovement}
            </p>
            <p className="mt-0.5 text-xs ui-text-faint">{labels.filterGroupMovementHelp}</p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex shrink-0 items-end gap-2">
              <label className="block text-xs font-medium ui-text-strong">
                {labels.filterProcFrom}
                <DatePicker
                  name="procFrom"
                  defaultValue={query.processFrom}
                  aria-label={labels.filterProcFrom}
                  className={listTableDateInputClass()}
                />
              </label>
              <label className="block text-xs font-medium ui-text-strong">
                {labels.filterProcTo}
                <DatePicker
                  name="procTo"
                  defaultValue={query.processTo}
                  aria-label={labels.filterProcTo}
                  className={listTableDateInputClass()}
                />
              </label>
            </div>
            {showTrendGrain && labels.filterGrain && labels.grainMonth && labels.grainWeek ? (
              <label className="block text-xs font-medium ui-text-strong">
                {labels.filterGrain}
                <NativeSelect
                  name="grain"
                  defaultValue={trendGrain}
                  className="mt-1 min-w-[9rem]"
                >
                  <option value="month">{labels.grainMonth}</option>
                  <option value="week">{labels.grainWeek}</option>
                </NativeSelect>
              </label>
            ) : null}
          </div>
        </div>
      </div>

      <div className="ui-section-muted space-y-3 rounded-[5px] border border-dashed border-border p-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide ui-text-secondary">
            {labels.filterGroupContext}
          </p>
          <p className="mt-0.5 text-xs ui-text-faint">{labels.filterGroupContextHelp}</p>
        </div>
        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-xs font-medium ui-text-strong">
            {labels.filterCustomer}
            <NativeSelect
              name="customer"
              defaultValue={query.customerId ?? ""}
              className="mt-1 w-full"
            >
              <option value="">{labels.filterAll}</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name ?? c.id}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="block text-xs font-medium ui-text-strong">
            {labels.filterVendor}
            <NativeSelect
              name="vendorId"
              defaultValue={query.vendorId ?? ""}
              className="mt-1 w-full"
            >
              <option value="">{labels.filterAll}</option>
              {(vendors ?? []).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.vendor_number ? `${v.vendor_number} · ` : ""}
                  {v.name}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="block text-xs font-medium ui-text-strong">
            {labels.filterLegalEntity}
            <NativeSelect
              name="legalEntityId"
              defaultValue={query.legalEntityId ?? ""}
              className="mt-1 w-full"
            >
              <option value="">{labels.filterAll}</option>
              {(legalEntities ?? []).map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="block text-xs font-medium ui-text-strong">
            {labels.filterApStatus}
            <NativeSelect
              name="apStatus"
              defaultValue={query.apStatus ?? ""}
              className="mt-1 w-full"
            >
              <option value="">{labels.filterAll}</option>
              {AP_STATUS_VALUES.map((s) => (
                <option key={s} value={s}>
                  {t(AP_STATUS_LABEL_KEY[s])}
                </option>
              ))}
            </NativeSelect>
          </label>
        </div>
      </div>

      <Button variant="default" size="sm" type="submit">
        {labels.apply}
      </Button>
    </form>
  );
}
