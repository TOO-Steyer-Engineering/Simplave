"use client";

import { createContext, useContext } from "react";

export type QueryScope = {
  userId: string;
  tenantId: string;
};

const QueryScopeContext = createContext<QueryScope>({ userId: "", tenantId: "" });

export function QueryScopeProvider({
  value,
  children,
}: {
  value: QueryScope;
  children: React.ReactNode;
}) {
  return <QueryScopeContext.Provider value={value}>{children}</QueryScopeContext.Provider>;
}

export function useQueryScope(): QueryScope {
  return useContext(QueryScopeContext);
}
