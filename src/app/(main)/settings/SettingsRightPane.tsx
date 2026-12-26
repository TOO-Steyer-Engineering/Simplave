"use client";

import { SettingsClusterTabbar } from "@/components/settings/SettingsClusterTabbar";

type SettingsRightPaneProps = {
  children: React.ReactNode;
};

/**
 * Allgemein- und Nummernkreis-Cluster: Tab-Switcher wie Umsatz → Gewinn.
 * Übrige Settings-Seiten (Zugriff, E-Mail, Firmen verwalten, …) ohne Tabs.
 */
export function SettingsRightPane({ children }: SettingsRightPaneProps) {
  return <SettingsClusterTabbar>{children}</SettingsClusterTabbar>;
}
