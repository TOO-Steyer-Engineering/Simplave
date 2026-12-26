import { Routes } from "@/lib/routes";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { DatePicker } from "@/components/ui/date-picker";
import type { CentralSteeringQuery } from "@/lib/finance/central-steering-query";
import type { AccountsPayableStatus } from "@/lib/finance/accounts-payable-types";
import { NativeSelect } from "@/components/ui/native-select";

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

type Customer = { id: string; name: string | null };
type Vendor = { id: string; name: string | null; vendor_number: string | null };
type LegalEntity = { id: string; name: string | null };

type Props = {
  query: CentralSteeringQuery;
  actionHref: string;
  customers: readonly Customer[];
  vendors: readonly Vendor[] | null;
  legalEntities: readonly LegalEntity[] | null;
  labels: {
    filtersTitle: string;
    filtersIntro: string;
    filtersQueryCoherenceHint: string;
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
  };
  t: (key: string) => string;
};

export function FinanceExpectedCashFlowsFiltersForm({
  query,
  actionHref,
  customers,
  vendors,
  legalEntities,
  labels,
  t,
}: Props) {
  return (
    <form
      method="get"
      action={actionHref}
      className="ui-section p-5 space-y-5"
    >
      <div>
        <p className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.filtersTitle}</p>
        <p className="text-xs text-[var(--shell-text-muted)] mt-1">{labels.filtersIntro}</p>
        <p className="text-xs text-[var(--shell-text-muted)] mt-2 border-t border-[var(--shell-border-subtle)] pt-2">
          {labels.filtersQueryCoherenceHint}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-[5px] bg-[var(--color-neutral-100)] p-4 space-y-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--shell-text-secondary)]">
              {labels.filterGroupStock}
            </p>
            <p className="text-xs text-[var(--shell-text-muted)] mt-0.5">{labels.filterGroupStockHelp}</p>
          </div>
          <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
            {labels.filterAsOf}
            <DatePicker
              name="asOf"
              defaultValue={query.asOf}
              aria-label={labels.filterAsOf}
              className="mt-1 w-full"
            />
          </label>
        </div>

        <div className="rounded-[5px] bg-[var(--color-neutral-100)] p-4 space-y-3 lg:col-span-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--shell-text-secondary)]">
              {labels.filterGroupMovement}
            </p>
            <p className="text-xs text-[var(--shell-text-muted)] mt-0.5">{labels.filterGroupMovementHelp}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
              {labels.filterProcFrom}
              <DatePicker
                name="procFrom"
                defaultValue={query.processFrom}
                aria-label={labels.filterProcFrom}
                className="mt-1 w-full"
              />
            </label>
            <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
              {labels.filterProcTo}
              <DatePicker
                name="procTo"
                defaultValue={query.processTo}
                aria-label={labels.filterProcTo}
                className="mt-1 w-full"
              />
            </label>
          </div>
        </div>
      </div>

      <div className="rounded-[5px] border border-dashed border-[var(--shell-border-subtle)] p-4 space-y-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--shell-text-secondary)]">
            {labels.filterGroupContext}
          </p>
          <p className="text-xs text-[var(--shell-text-muted)] mt-0.5">{labels.filterGroupContextHelp}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
          <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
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
          <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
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
          <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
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
          <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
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

      <Button className={buttonClasses({ variant: "default", size: "sm" })} type="submit">
        {labels.apply}
      </Button>
    </form>
  );
}

export const financeExpectedCashFlowsFiltersDefaultAction = Routes.finance.steering;
