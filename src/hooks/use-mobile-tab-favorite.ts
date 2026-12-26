"use client";

import { useEffect, useState } from "react";

import {
  MOBILE_TAB_FAVORITE_CHANGE_EVENT,
  readMobileTabFavoriteHref,
} from "@/lib/nav/mobile-tab-favorite";

/** Kopfzeile (Desktop) und Fußleiste (Mobil) teilen denselben Kurzbefehl. */
export function useMobileTabFavoriteHref(): string {
  const [href, setHref] = useState(() => readMobileTabFavoriteHref());

  useEffect(() => {
    const sync = () => setHref(readMobileTabFavoriteHref());
    window.addEventListener(MOBILE_TAB_FAVORITE_CHANGE_EVENT, sync);
    return () => window.removeEventListener(MOBILE_TAB_FAVORITE_CHANGE_EVENT, sync);
  }, []);

  return href;
}
