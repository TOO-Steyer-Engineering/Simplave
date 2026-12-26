"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";

type ShellHubNavigationContextValue = {
  userId: string;
  tenantId: string;
};

const ShellHubNavigationContext = createContext<ShellHubNavigationContextValue | null>(null);

export function ShellHubNavigationProvider({
  userId,
  tenantId,
  children,
}: {
  userId: string;
  tenantId: string;
  children: ReactNode;
}) {
  const value = useMemo(() => ({ userId, tenantId }), [userId, tenantId]);
  return (
    <ShellHubNavigationContext.Provider value={value}>{children}</ShellHubNavigationContext.Provider>
  );
}

export function useShellHubNavigationScope(): ShellHubNavigationContextValue | null {
  return useContext(ShellHubNavigationContext);
}
