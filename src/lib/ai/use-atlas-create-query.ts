"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

import { peekAtlasCreatePrefill, stashAtlasCreatePrefill } from "@/lib/ai/atlas-create-prefill-pending";
import { ATLAS_CREATE_PREFILL_KEYS, parseAtlasCreateQuery } from "@/lib/ai/atlas-create-href";

export function useAtlasCreateQuery(
  enabled: boolean,
  onOpen: (prefill: Record<string, string>) => void,
) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;

  useEffect(() => {
    if (!enabled) return;
    const parsed = parseAtlasCreateQuery(searchParams);
    if (parsed.shouldOpen) {
      stashAtlasCreatePrefill(parsed.prefill);
      const next = new URLSearchParams(searchParams.toString());
      next.delete("create");
      for (const key of ATLAS_CREATE_PREFILL_KEYS) {
        next.delete(key);
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }
    const prefill = peekAtlasCreatePrefill();
    if (!prefill) return;
    onOpenRef.current(prefill);
  }, [enabled, pathname, router, searchParams]);
}
