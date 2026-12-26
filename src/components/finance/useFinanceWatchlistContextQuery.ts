"use client";

import { useMemo } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { parseFinanceSteeringQuery } from "@/lib/finance/finance-steering";
import { financeSteeringQueryToSingleViewQuery } from "@/lib/finance/finance-steering-single-view-defaulting";
import { parseFinanceSteeringSingleViewQuery } from "@/lib/finance/finance-steering-single-view-query";
import type { FinanceSteeringSingleViewQuery } from "@/lib/finance/finance-steering-single-view-query";
import { Routes } from "@/lib/routes";

/** Current steering single-view query from URL (overview handoff or steering page). */
export function useFinanceWatchlistContextQuery(): FinanceSteeringSingleViewQuery {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return useMemo(() => {
    const raw = Object.fromEntries(searchParams.entries());
    if (pathname === Routes.finance.steering || pathname?.startsWith(`${Routes.finance.steering}/`)) {
      return parseFinanceSteeringSingleViewQuery(raw);
    }
    return financeSteeringQueryToSingleViewQuery(parseFinanceSteeringQuery(raw));
  }, [pathname, searchParams]);
}
