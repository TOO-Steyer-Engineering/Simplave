"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  mergePartnersCustomersHubParams,
  partnersCustomersHubUrl,
  parsePartnersCustomersHubParams,
  type PartnersCustomersHubParams,
} from "@/lib/finance/partners-customers-hub-url";

export function usePartnersCustomersHubNav() {
  const router = useRouter();
  const searchParams = useSearchParams();
  return (patch: Partial<PartnersCustomersHubParams>) => {
    const current = parsePartnersCustomersHubParams(searchParams);
    router.replace(partnersCustomersHubUrl(mergePartnersCustomersHubParams(current, patch)), {
      scroll: false,
    });
  };
}
