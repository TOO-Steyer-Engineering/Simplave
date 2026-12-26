"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  mergePartnersContactsHubParams,
  partnersContactsHubUrl,
  parsePartnersContactsHubParams,
  type PartnersContactsHubParams,
} from "@/lib/finance/partners-contacts-hub-url";

export function usePartnersContactsHubNav() {
  const router = useRouter();
  const searchParams = useSearchParams();
  return (patch: Partial<PartnersContactsHubParams>) => {
    const current = parsePartnersContactsHubParams(searchParams);
    router.replace(partnersContactsHubUrl(mergePartnersContactsHubParams(current, patch)), {
      scroll: false,
    });
  };
}
