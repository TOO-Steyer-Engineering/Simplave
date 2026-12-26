"use client";

import { useEffect, useRef } from "react";
import {
  hashKey,
  useQuery,
  useQueryClient,
  type QueryKey,
} from "@tanstack/react-query";

/**
 * RSC-First-Paint → Client-Cache.
 * Zeigt vorhandene Cache-Daten sofort (Zurück-Navigation / Persist-Hydration),
 * schreibt frische Server-Props in den Cache und hält die Query „warm“.
 *
 * `merge` (optional): Seed mit bestehendem Cache kombinieren. Default bleibt Überschreiben.
 */
export function useRscSeededQuery<TData>({
  queryKey,
  initialData,
  staleTime = 60_000,
  merge,
}: {
  queryKey: QueryKey;
  initialData: TData;
  staleTime?: number;
  merge?: (seed: TData, cached: TData | undefined) => TData;
}): TData {
  const queryClient = useQueryClient();
  const keyHash = hashKey(queryKey);
  const mergeRef = useRef(merge);
  mergeRef.current = merge;

  useEffect(() => {
    queryClient.setQueryData(queryKey, (cached: TData | undefined) =>
      mergeRef.current ? mergeRef.current(initialData, cached) : initialData,
    );
    // queryKey stabil über keyHash; initialData = frische RSC-Props
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key via keyHash
  }, [queryClient, keyHash, initialData]);

  const cached = queryClient.getQueryData<TData>(queryKey);

  const { data } = useQuery({
    queryKey,
    queryFn: async () => initialData,
    initialData: cached ?? initialData,
    staleTime,
  });

  return data ?? initialData;
}
