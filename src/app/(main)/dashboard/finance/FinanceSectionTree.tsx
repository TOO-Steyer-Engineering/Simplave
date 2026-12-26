type FinanceSectionTreeProps = {
  children: React.ReactNode;
  financePlusEnabled?: boolean;
};

/** Finance-Seiteninhalt — Hub-Tabs nur in der Sidebar (`subItems`), keine doppelte Menüleiste. */
export function FinanceSectionTree({ children }: FinanceSectionTreeProps) {
  return <>{children}</>;
}
