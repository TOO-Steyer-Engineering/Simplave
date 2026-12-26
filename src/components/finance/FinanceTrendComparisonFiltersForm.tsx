import Link from "next/link";
import { Routes } from "@/lib/routes";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { DatePicker } from "@/components/ui/date-picker";
import type { FinanceCustomerOption, FinanceSteeringQuery } from "@/lib/finance/finance-steering";
import { financeSteeringQueryToSearchParams, steeringRangeFromPreset } from "@/lib/finance/finance-steering";
import { NativeSelect } from "@/components/ui/native-select";

type Props = {
  query: FinanceSteeringQuery;
  customers: FinanceCustomerOption[];
  labels: {
    title: string;
    queryCoherenceHint: string;
    from: string;
    to: string;
    grain: string;
    grainMonth: string;
    grainWeek: string;
    customer: string;
    allCustomers: string;
    recStatus: string;
    recStatusAll: string;
    recOpen: string;
    recPartial: string;
    recOverdue: string;
    payStatus: string;
    paySucceeded: string;
    payPending: string;
    payFailed: string;
    payRefunded: string;
    payAll: string;
    apply: string;
    reset: string;
    presets: string;
    preset30: string;
    preset90: string;
    preset12m: string;
    presetYtd: string;
  };
  /** Popover-Inhalt ohne äußere Section-Chrome. */
  inPopover?: boolean;
};

function mergeQuery(base: FinanceSteeringQuery, patch: Partial<FinanceSteeringQuery>): FinanceSteeringQuery {
  return { ...base, ...patch };
}

/** GET-Filter für die Trend-/Comparison-Seite (gleiche Keys wie Finanzübersicht/Cash-In-Steering). */
export function FinanceTrendComparisonFiltersForm({ query, customers, labels, inPopover = false }: Props) {
  const p30 = steeringRangeFromPreset("30d");
  const p90 = steeringRangeFromPreset("90d");
  const p12 = steeringRangeFromPreset("12m");
  const pytd = steeringRangeFromPreset("ytd");

  const hrefFor = (patch: Partial<FinanceSteeringQuery>) => {
    const merged = mergeQuery(query, patch);
    const s = financeSteeringQueryToSearchParams(merged);
    return `${Routes.finance.steering}?${s.toString()}`;
  };

  const formBody = (
    <form method="get" action={Routes.finance.steering} className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs text-[var(--shell-text-muted)]" htmlFor="tc-from">
              {labels.from}
            </label>
            <DatePicker
              id="tc-from"
              name="from"
              defaultValue={query.from}
              aria-label={labels.from}
              className="mt-0.5"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--shell-text-muted)]" htmlFor="tc-to">
              {labels.to}
            </label>
            <DatePicker
              id="tc-to"
              name="to"
              defaultValue={query.to}
              aria-label={labels.to}
              className="mt-0.5"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--shell-text-muted)]" htmlFor="tc-grain">
              {labels.grain}
            </label>
            <NativeSelect
              id="tc-grain"
              name="grain"
              defaultValue={query.granularity}
              className="mt-0.5 min-w-[120px]"
            >
              <option value="month">{labels.grainMonth}</option>
              <option value="week">{labels.grainWeek}</option>
            </NativeSelect>
          </div>
          <div>
            <label className="block text-xs text-[var(--shell-text-muted)]" htmlFor="tc-cust">
              {labels.customer}
            </label>
            <NativeSelect
              id="tc-cust"
              name="customer"
              defaultValue={query.customerId ?? ""}
              className="mt-0.5 min-w-[180px] max-w-[240px]"
            >
              <option value="">{labels.allCustomers}</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name ?? c.id.slice(0, 8)}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div>
            <label className="block text-xs text-[var(--shell-text-muted)]" htmlFor="tc-rec">
              {labels.recStatus}
            </label>
            <NativeSelect
              id="tc-rec"
              name="rec_status"
              defaultValue={query.receivablesStatus ?? ""}
              className="mt-0.5 min-w-[140px]"
            >
              <option value="">{labels.recStatusAll}</option>
              <option value="open">{labels.recOpen}</option>
              <option value="partial">{labels.recPartial}</option>
              <option value="overdue">{labels.recOverdue}</option>
            </NativeSelect>
          </div>
          <div>
            <label className="block text-xs text-[var(--shell-text-muted)]" htmlFor="tc-pay">
              {labels.payStatus}
            </label>
            <NativeSelect
              id="tc-pay"
              name="pay_status"
              defaultValue={query.paymentStatus}
              className="mt-0.5 min-w-[140px]"
            >
              <option value="succeeded">{labels.paySucceeded}</option>
              <option value="pending">{labels.payPending}</option>
              <option value="failed">{labels.payFailed}</option>
              <option value="refunded">{labels.payRefunded}</option>
              <option value="all">{labels.payAll}</option>
            </NativeSelect>
          </div>
          <Button type="submit" className={buttonClasses({ variant: "primary" })}>
            {labels.apply}
          </Button>
          <Link href={Routes.finance.steering} className={buttonClasses({ variant: "secondary" })}>
            {labels.reset}
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--shell-border-subtle)] pt-3 text-xs">
          <span className="font-medium text-[var(--shell-text-secondary)]">{labels.presets}:</span>
          <Link className="ui-link" href={hrefFor({ ...query, ...p30 })}>
            {labels.preset30}
          </Link>
          <span className="text-gray-300 dark:text-gray-600">·</span>
          <Link className="ui-link" href={hrefFor({ ...query, ...p90 })}>
            {labels.preset90}
          </Link>
          <span className="text-gray-300 dark:text-gray-600">·</span>
          <Link className="ui-link" href={hrefFor({ ...query, ...p12 })}>
            {labels.preset12m}
          </Link>
          <span className="text-gray-300 dark:text-gray-600">·</span>
          <Link className="ui-link" href={hrefFor({ ...query, ...pytd })}>
            {labels.presetYtd}
          </Link>
        </div>
      </form>
  );

  if (inPopover) {
    return (
      <div className="space-y-3">
        <p className="text-xs text-muted-foreground">{labels.queryCoherenceHint}</p>
        {formBody}
      </div>
    );
  }

  return (
    <section className="ui-section-muted p-4">
      <h2 className="mb-2 text-sm font-medium text-[var(--shell-text-primary)]">{labels.title}</h2>
      <p className="mb-3 text-xs text-[var(--shell-text-muted)] border-b border-[var(--shell-border-subtle)] pb-2">
        {labels.queryCoherenceHint}
      </p>
      {formBody}
    </section>
  );
}
