"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Routes } from "@/lib/routes";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { financeHubNavPresetLinkClass } from "@/lib/finance/finance-hub-nav";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { FinanceCustomerOption, FinanceSteeringQuery } from "@/lib/finance/finance-steering";
import {
  financeSteeringQueryToSearchParams,
  steeringQueryMatchesPresetRange,
  steeringRangeFromPreset,
} from "@/lib/finance/finance-steering";

type Props = {
  query: FinanceSteeringQuery;
  customers: FinanceCustomerOption[];
  labels: {
    title: string;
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
};

function customerOptionLabel(customer: FinanceCustomerOption): string {
  return customer.name?.trim() || customer.id.slice(0, 8);
}

function mergeQuery(base: FinanceSteeringQuery, patch: Partial<FinanceSteeringQuery>): FinanceSteeringQuery {
  return { ...base, ...patch };
}

export function FinanceSteeringFiltersForm({ query, customers, labels }: Props) {
  const p30 = steeringRangeFromPreset("30d");
  const p90 = steeringRangeFromPreset("90d");
  const p12 = steeringRangeFromPreset("12m");
  const pytd = steeringRangeFromPreset("ytd");
  const active30 = steeringQueryMatchesPresetRange(query, p30);
  const active90 = steeringQueryMatchesPresetRange(query, p90);
  const active12 = steeringQueryMatchesPresetRange(query, p12);
  const activeYtd = steeringQueryMatchesPresetRange(query, pytd);

  const querySignature = financeSteeringQueryToSearchParams(query).toString();

  const [from, setFrom] = useState(query.from);
  const [to, setTo] = useState(query.to);
  const [grain, setGrain] = useState(query.granularity);
  const [customerId, setCustomerId] = useState(query.customerId ?? "");
  const [recStatus, setRecStatus] = useState(query.receivablesStatus ?? "");
  const [payStatus, setPayStatus] = useState(query.paymentStatus);

  useEffect(() => {
    setFrom(query.from);
    setTo(query.to);
    setGrain(query.granularity);
    setCustomerId(query.customerId ?? "");
    setRecStatus(query.receivablesStatus ?? "");
    setPayStatus(query.paymentStatus);
  }, [querySignature, query]);

  const customerSelectItems = useMemo(() => {
    const items = [
      { value: "", label: labels.allCustomers },
      ...customers.map((customer) => ({
        value: customer.id,
        label: customerOptionLabel(customer),
      })),
    ];
    if (customerId && !customers.some((customer) => customer.id === customerId)) {
      items.push({ value: customerId, label: customerId.slice(0, 8) });
    }
    return items;
  }, [customers, customerId, labels.allCustomers]);

  const selectedCustomerLabel = useMemo(() => {
    if (!customerId) return null;
    return (
      customerSelectItems.find((item) => item.value === customerId)?.label ??
      customerId.slice(0, 8)
    );
  }, [customerId, customerSelectItems]);

  const selectedGrainLabel = grain === "week" ? labels.grainWeek : labels.grainMonth;

  const selectedRecStatusLabel = useMemo(() => {
    if (!recStatus) return labels.recStatusAll;
    if (recStatus === "open") return labels.recOpen;
    if (recStatus === "partial") return labels.recPartial;
    if (recStatus === "overdue") return labels.recOverdue;
    return recStatus;
  }, [recStatus, labels.recStatusAll, labels.recOpen, labels.recPartial, labels.recOverdue]);

  const selectedPayStatusLabel = useMemo(() => {
    const byValue: Record<FinanceSteeringQuery["paymentStatus"], string> = {
      succeeded: labels.paySucceeded,
      pending: labels.payPending,
      failed: labels.payFailed,
      refunded: labels.payRefunded,
      all: labels.payAll,
    };
    return byValue[payStatus] ?? payStatus;
  }, [
    payStatus,
    labels.paySucceeded,
    labels.payPending,
    labels.payFailed,
    labels.payRefunded,
    labels.payAll,
  ]);

  const hrefFor = (patch: Partial<FinanceSteeringQuery>) => {
    const merged = mergeQuery(query, patch);
    const s = financeSteeringQueryToSearchParams(merged);
    return `${Routes.finance.root}?${s.toString()}`;
  };

  return (
    <section className="ui-section-muted p-4">
      <h2 className="mb-3 text-sm font-medium text-foreground">{labels.title}</h2>
      <form method="get" action={Routes.finance.root} className="flex flex-col gap-4">
        <input type="hidden" name="grain" value={grain} />
        <input type="hidden" name="customer" value={customerId} />
        <input type="hidden" name="rec_status" value={recStatus} />
        <input type="hidden" name="pay_status" value={payStatus} />

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <Label className="text-xs font-normal text-muted-foreground" htmlFor="st-from">
              {labels.from}
            </Label>
            <DatePicker
              id="st-from"
              name="from"
              value={from}
              onChange={setFrom}
              aria-label={labels.from}
              className="mt-0.5 w-auto"
            />
          </div>
          <div>
            <Label className="text-xs font-normal text-muted-foreground" htmlFor="st-to">
              {labels.to}
            </Label>
            <DatePicker
              id="st-to"
              name="to"
              value={to}
              onChange={setTo}
              aria-label={labels.to}
              className="mt-0.5 w-auto"
            />
          </div>
          <div>
            <Label className="text-xs font-normal text-muted-foreground" htmlFor="st-grain">
              {labels.grain}
            </Label>
            <Select value={grain} onValueChange={(value) => value && setGrain(value as typeof grain)}>
              <SelectTrigger id="st-grain" size="default" className="mt-0.5 min-w-[120px]">
                <SelectValue>{selectedGrainLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="month">{labels.grainMonth}</SelectItem>
                <SelectItem value="week">{labels.grainWeek}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs font-normal text-muted-foreground" htmlFor="st-cust">
              {labels.customer}
            </Label>
            <Select value={customerId} onValueChange={(value) => setCustomerId(value ?? "")}>
              <SelectTrigger
                id="st-cust"
                size="default"
                title={selectedCustomerLabel ?? undefined}
                className="mt-0.5 min-w-[180px] max-w-[240px]"
              >
                <SelectValue placeholder={labels.allCustomers}>
                  {selectedCustomerLabel}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="" title={labels.allCustomers}>
                  <span className="block truncate">{labels.allCustomers}</span>
                </SelectItem>
                {customers.map((customer) => {
                  const label = customerOptionLabel(customer);
                  return (
                    <SelectItem key={customer.id} value={customer.id} title={label}>
                      <span className="block truncate">{label}</span>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs font-normal text-muted-foreground" htmlFor="st-rec">
              {labels.recStatus}
            </Label>
            <Select value={recStatus} onValueChange={(value) => setRecStatus(value ?? "")}>
              <SelectTrigger id="st-rec" size="default" className="mt-0.5 min-w-[140px]">
                <SelectValue placeholder={labels.recStatusAll}>{selectedRecStatusLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">{labels.recStatusAll}</SelectItem>
                <SelectItem value="open">{labels.recOpen}</SelectItem>
                <SelectItem value="partial">{labels.recPartial}</SelectItem>
                <SelectItem value="overdue">{labels.recOverdue}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs font-normal text-muted-foreground" htmlFor="st-pay">
              {labels.payStatus}
            </Label>
            <Select value={payStatus} onValueChange={(value) => value && setPayStatus(value as typeof payStatus)}>
              <SelectTrigger id="st-pay" size="default" className="mt-0.5 min-w-[140px]">
                <SelectValue>{selectedPayStatusLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="succeeded">{labels.paySucceeded}</SelectItem>
                <SelectItem value="pending">{labels.payPending}</SelectItem>
                <SelectItem value="failed">{labels.payFailed}</SelectItem>
                <SelectItem value="refunded">{labels.payRefunded}</SelectItem>
                <SelectItem value="all">{labels.payAll}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" variant="primary">
            {labels.apply}
          </Button>
          <Link href={Routes.finance.root} className={buttonClasses({ variant: "secondary" })}>
            {labels.reset}
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <span className="text-xs font-medium text-muted-foreground">{labels.presets}:</span>
          <Link
            className={financeHubNavPresetLinkClass(active30)}
            href={hrefFor({ ...query, ...p30 })}
            aria-current={active30 ? "page" : undefined}
          >
            {labels.preset30}
          </Link>
          <Link
            className={financeHubNavPresetLinkClass(active90)}
            href={hrefFor({ ...query, ...p90 })}
            aria-current={active90 ? "page" : undefined}
          >
            {labels.preset90}
          </Link>
          <Link
            className={financeHubNavPresetLinkClass(active12)}
            href={hrefFor({ ...query, ...p12 })}
            aria-current={active12 ? "page" : undefined}
          >
            {labels.preset12m}
          </Link>
          <Link
            className={financeHubNavPresetLinkClass(activeYtd)}
            href={hrefFor({ ...query, ...pytd })}
            aria-current={activeYtd ? "page" : undefined}
          >
            {labels.presetYtd}
          </Link>
        </div>
      </form>
    </section>
  );
}
