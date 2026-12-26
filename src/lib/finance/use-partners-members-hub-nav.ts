"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  DEFAULT_MEMBER_DETAIL_TAB,
  mergePartnersMembersHubParams,
  parsePartnersMembersHubParams,
  type PartnersMembersHubParams,
} from "@/lib/finance/partners-members-hub-url";
import { PARTNERS_HUB_PATH } from "@/lib/finance/partners-hub-selection";

/**
 * Members browse filters live in the URL — preserve them when changing
 * selection / detailTab (unlike customers/vendors client-side filters).
 */
export function usePartnersMembersHubNav() {
  const router = useRouter();
  const searchParams = useSearchParams();
  return (patch: Partial<PartnersMembersHubParams>) => {
    const current = parsePartnersMembersHubParams(searchParams);
    const next = mergePartnersMembersHubParams(current, patch);
    const sp = new URLSearchParams(searchParams.toString());
    sp.delete("customerId");
    sp.delete("vendorId");
    sp.delete("contactId");
    sp.delete("partyType");
    sp.delete("memberId");
    sp.set("tab", "members");
    if (next.employeeId) sp.set("employeeId", next.employeeId);
    else sp.delete("employeeId");
    if (next.detailTab !== DEFAULT_MEMBER_DETAIL_TAB) {
      sp.set("detailTab", next.detailTab);
    } else {
      sp.delete("detailTab");
    }
    const qs = sp.toString();
    router.replace(qs ? `${PARTNERS_HUB_PATH}?${qs}` : PARTNERS_HUB_PATH, {
      scroll: false,
    });
  };
}
