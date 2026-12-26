"use client";

import type { ReactNode } from "react";
import { BrowseScopePopoverTrigger } from "@/components/ui/browse-scope-popover-trigger";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import { useT } from "@/i18n/useT";
import type { VendorPaymentReportingQuery } from "@/lib/finance/vendor-payment-reporting-query";

type Props = {
  query: VendorPaymentReportingQuery;
  filtersActive: boolean;
  onNavigate: (next: Partial<VendorPaymentReportingQuery>) => void;
};

export function VendorPaymentReportingScopePopover({ query, filtersActive, onNavigate }: Props) {
  const t = useT();
  const scopeLabel = t("finance.openItems.filtersTitle");

  const flags: Array<{
    key: keyof Pick<
      VendorPaymentReportingQuery,
      | "onlyOpenExceptions"
      | "hasOpenExceptions"
      | "readyForFinalization"
      | "submissionGap"
      | "executionGap"
      | "reconciliationGap"
      | "approvalGap"
    >;
    labelKey: string;
  }> = [
    { key: "onlyOpenExceptions", labelKey: "financeVendorPaymentReporting.filters.onlyExceptions" },
    { key: "hasOpenExceptions", labelKey: "financeVendorPaymentReporting.filters.hasExceptions" },
    { key: "readyForFinalization", labelKey: "financeVendorPaymentReporting.filters.readyForFinalization" },
    { key: "submissionGap", labelKey: "financeVendorPaymentReporting.filters.submissionGap" },
    { key: "executionGap", labelKey: "financeVendorPaymentReporting.filters.executionGap" },
    { key: "reconciliationGap", labelKey: "financeVendorPaymentReporting.filters.reconciliationGap" },
    { key: "approvalGap", labelKey: "financeVendorPaymentReporting.filters.approvalGap" },
  ];

  return (
    <Popover>
      <BrowseScopePopoverTrigger ariaLabel={scopeLabel} filtersActive={filtersActive} />
      <PopoverContent className="w-80 max-w-[calc(100vw-2rem)]" align="end" side="bottom" sideOffset={8}>
        <PopoverHeader>
          <PopoverTitle>{scopeLabel}</PopoverTitle>
        </PopoverHeader>
        <div className="grid gap-2">
          {flags.map(({ key, labelKey }) => (
            <GapFlagRow
              key={key}
              label={t(labelKey)}
              checked={Boolean(query[key])}
              onChange={(checked) => onNavigate({ [key]: checked || undefined })}
            />
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function GapFlagRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <Checkbox checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      <span>{label}</span>
    </label>
  );
}
