"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { ManagementLayerScopePopover } from "@/components/finance/ManagementLayerScopePopover";
import { FinanceBrowsePageHintButton } from "@/components/finance/FinanceBrowsePageHintButton";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { useT } from "@/i18n/useT";
import type { CentralSteeringQuery } from "@/lib/finance/central-steering-query";
import {
  buildCentralSteeringHref,
  centralSteeringFiltersActive,
} from "@/lib/finance/central-steering-client-nav";
import {
  ECF_AP_STATUS_LABEL_KEY,
  ECF_AP_STATUS_VALUES,
} from "@/lib/finance/expected-cash-flows-filter-options";

type Props = {
  title: string;
  baseRoute: string;
  query: CentralSteeringQuery;
  defaultQuery: Pick<CentralSteeringQuery, "asOf" | "processFrom" | "processTo">;
  showTrendGrain?: boolean;
  customers: readonly { id: string; name: string | null }[];
  vendors: readonly { id: string; name: string | null; vendor_number?: string | null }[];
  legalEntities: readonly { id: string; name: string | null }[];
  pageHint?: { title: string; body: string } | null;
  children: ReactNode;
};

export function CentralSteeringPageShell({
  title,
  baseRoute,
  query,
  defaultQuery,
  showTrendGrain = false,
  customers,
  vendors,
  legalEntities,
  pageHint,
  children,
}: Props) {
  const t = useT();
  const router = useRouter();

  function navigate(next: Partial<CentralSteeringQuery>) {
    router.push(buildCentralSteeringHref(baseRoute, { ...query, ...next }));
  }

  const customerFilterOptions = useMemo(
    () => [
      { value: "", label: t("financeCentralSteering.filterAll") },
      ...customers.map((c) => ({ value: c.id, label: c.name ?? c.id })),
    ],
    [customers, t],
  );

  const vendorFilterOptions = useMemo(
    () => [
      { value: "", label: t("financeCentralSteering.filterAll") },
      ...vendors.map((v) => ({
        value: v.id,
        label: v.name ?? v.vendor_number ?? v.id,
      })),
    ],
    [vendors, t],
  );

  const legalEntityFilterOptions = useMemo(
    () => [
      { value: "", label: t("financeCentralSteering.filterAll") },
      ...legalEntities.map((e) => ({ value: e.id, label: e.name ?? e.id })),
    ],
    [legalEntities, t],
  );

  const apStatusFilterOptions = useMemo(
    () => [
      { value: "", label: t("financeCentralSteering.filterAll") },
      ...ECF_AP_STATUS_VALUES.map((s) => ({
        value: s,
        label: t(ECF_AP_STATUS_LABEL_KEY[s]),
      })),
    ],
    [t],
  );

  const filtersActive = centralSteeringFiltersActive(query, defaultQuery);

  return (
    <>
      <ShellPageTitle
        title={title}
        trailing={
          <div className="flex shrink-0 items-center gap-2 overflow-visible">
            {pageHint ? <FinanceBrowsePageHintButton title={pageHint.title} body={pageHint.body} /> : null}
            <ManagementLayerScopePopover
              query={query}
              filtersActive={filtersActive}
              customerFilterOptions={customerFilterOptions}
              vendorFilterOptions={vendorFilterOptions}
              legalEntityFilterOptions={legalEntityFilterOptions}
              apStatusFilterOptions={apStatusFilterOptions}
              onNavigate={navigate}
              showTrendGrain={showTrendGrain}
            />
          </div>
        }
      />
      {children}
    </>
  );
}
