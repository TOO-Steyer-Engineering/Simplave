"use client";

import { SettingsClusterTabbar } from "@/components/settings/SettingsClusterTabbar";

type CompanySectionTreeProps = {
  children: React.ReactNode;
};

/**
 * Unternehmens-Cluster (Profil bis Branding): Tab-Switcher wie Umsatz → Gewinn.
 * Taxes, Kostenstellen und Overview ohne Tabs.
 */
export function CompanySectionTree({ children }: CompanySectionTreeProps) {
  return <SettingsClusterTabbar>{children}</SettingsClusterTabbar>;
}
