"use client";

import React, { createContext, useContext, useMemo } from "react";
import type { EffectiveRegionalSettings } from "./types";
import { regionalFormatters, type RegionalFormatters } from "./format";
import { FALLBACK_EFFECTIVE_REGIONAL } from "./types";

const RegionalFormattersContext = createContext<RegionalFormatters | null>(null);

const fallbackFormatters = regionalFormatters(FALLBACK_EFFECTIVE_REGIONAL);

export function RegionalFormattersProvider({
  settings,
  children,
}: {
  settings: EffectiveRegionalSettings;
  children: React.ReactNode;
}) {
  const value = useMemo(() => regionalFormatters(settings), [settings]);
  return (
    <RegionalFormattersContext.Provider value={value}>
      {children}
    </RegionalFormattersContext.Provider>
  );
}

export function useRegionalFormatters(): RegionalFormatters {
  const ctx = useContext(RegionalFormattersContext);
  return ctx ?? fallbackFormatters;
}
