"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function useListSearchQuery(): string {
  const sp = useSearchParams();
  return (sp.get("q") ?? "").trim();
}

export function useSetListSearchQuery(): (value: string) => void {
  const pathname = usePathname();
  const router = useRouter();
  const sp = useSearchParams();

  return useCallback((value: string) => {
    const next = new URLSearchParams(sp.toString());
    const queryValue = value.trim();
    if (queryValue) next.set("q", queryValue);
    else next.delete("q");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [pathname, router, sp]);
}

export function useClearListSearchQuery(): () => void {
  const setListSearchQuery = useSetListSearchQuery();
  return useCallback(() => setListSearchQuery(""), [setListSearchQuery]);
}
