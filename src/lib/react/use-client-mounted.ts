"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** True auf dem Client – ohne useEffect/setState (vermeidet Update-Schleifen). */
export function useClientMounted(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
