"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { FinanceSteeringSingleViewQuery } from "@/lib/finance/finance-steering-single-view-query";

type LiveQuerySnapshot = {
  draft: FinanceSteeringSingleViewQuery | null;
  hasUnsavedEdits: boolean;
};

type LiveQueryRegistry = {
  publishDraft: (draft: FinanceSteeringSingleViewQuery, hasUnsavedEdits: boolean) => void;
};

const LiveQueryRegistryContext = createContext<LiveQueryRegistry | null>(null);
const LiveQuerySnapshotContext = createContext<LiveQuerySnapshot>({
  draft: null,
  hasUnsavedEdits: false,
});

/** Shares filter draft state between FiltersSection and WatchlistActiveBar on steering. */
export function FinanceSteeringLiveQueryProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<LiveQuerySnapshot>({ draft: null, hasUnsavedEdits: false });

  const publishDraft = useCallback((draft: FinanceSteeringSingleViewQuery, hasUnsavedEdits: boolean) => {
    setSnapshot({ draft, hasUnsavedEdits });
  }, []);

  const registry = useMemo(() => ({ publishDraft }), [publishDraft]);

  return (
    <LiveQueryRegistryContext.Provider value={registry}>
      <LiveQuerySnapshotContext.Provider value={snapshot}>{children}</LiveQuerySnapshotContext.Provider>
    </LiveQueryRegistryContext.Provider>
  );
}

export function useFinanceSteeringLiveQueryRegistry(): LiveQueryRegistry | null {
  return useContext(LiveQueryRegistryContext);
}

/** URL query, or live form draft when the user has unapplied filter edits. */
export function useFinanceSteeringEffectiveQuery(
  urlQuery: FinanceSteeringSingleViewQuery
): FinanceSteeringSingleViewQuery {
  const snapshot = useContext(LiveQuerySnapshotContext);
  if (snapshot.hasUnsavedEdits && snapshot.draft) {
    return snapshot.draft;
  }
  return urlQuery;
}
