import { Routes } from "@/lib/routes";
import type { VendorPaymentRunGovernanceRowInfo } from "@/lib/company/vendor-payment-governance-service";
import {
  parseVendorPaymentRunStatus,
  type VendorPaymentRunStatus,
} from "@/lib/company/vendor-payment-run-types";

export type VendorPaymentRunListQuery = {
  status?: VendorPaymentRunStatus;
  governance?: VendorPaymentRunGovernanceRowInfo["governanceStatus"];
  q?: string;
};

const GOVERNANCE_VALUES: VendorPaymentRunGovernanceRowInfo["governanceStatus"][] = [
  "waiting_first_approval",
  "waiting_second_approval",
  "approved_not_released",
  "released_not_submitted",
  "approved_released",
  "none",
];

export function parseVendorPaymentRunListQuery(params: {
  status?: string;
  governance?: string;
  q?: string;
}): VendorPaymentRunListQuery {
  const status = parseVendorPaymentRunStatus(params.status) ?? undefined;
  const govRaw = params.governance?.trim();
  const governance =
    govRaw && (GOVERNANCE_VALUES as readonly string[]).includes(govRaw)
      ? (govRaw as VendorPaymentRunGovernanceRowInfo["governanceStatus"])
      : undefined;
  const q = params.q?.trim() || undefined;
  return { status, governance, q };
}

export function vendorPaymentRunListFiltersActive(q: VendorPaymentRunListQuery): boolean {
  return Boolean(q.status || q.governance || q.q);
}

export function buildVendorPaymentRunListHref(q: VendorPaymentRunListQuery): string {
  const sp = new URLSearchParams();
  if (q.status) sp.set("status", q.status);
  if (q.governance) sp.set("governance", q.governance);
  if (q.q) sp.set("q", q.q);
  const qs = sp.toString();
  return qs ? `${Routes.finance.vendorPaymentRuns}?${qs}` : Routes.finance.vendorPaymentRuns;
}

export function filterVendorPaymentRunRows<
  T extends { runNumber: string; status: string; id: string },
>(
  rows: T[],
  query: VendorPaymentRunListQuery,
  govMap: Map<string, VendorPaymentRunGovernanceRowInfo>,
): T[] {
  let filtered = rows;
  if (query.status) {
    filtered = filtered.filter((r) => r.status === query.status);
  }
  if (query.governance && query.governance !== "none") {
    filtered = filtered.filter(
      (r) => (govMap.get(r.id)?.governanceStatus ?? "none") === query.governance,
    );
  }
  const q = query.q?.toLowerCase();
  if (q) {
    filtered = filtered.filter((r) => r.runNumber.toLowerCase().includes(q));
  }
  return filtered;
}
