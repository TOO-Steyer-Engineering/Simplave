"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  mergePartnersVendorsHubParams,
  partnersVendorsHubUrl,
  parsePartnersVendorsHubParams,
  type PartnersVendorsHubParams,
} from "@/lib/finance/partners-vendors-hub-url";

export function usePartnersVendorsHubNav() {
  const router = useRouter();
  const searchParams = useSearchParams();
  return (patch: Partial<PartnersVendorsHubParams>) => {
    const current = parsePartnersVendorsHubParams(searchParams);
    router.replace(partnersVendorsHubUrl(mergePartnersVendorsHubParams(current, patch)), {
      scroll: false,
    });
  };
}
