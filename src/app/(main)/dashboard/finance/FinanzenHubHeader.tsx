"use client";

import { ModuleHubL3Header } from "@/components/nav/ModuleHubL3Header";
import {
  DEFAULT_FINANZEN_L3_TAB,
  FINANZEN_L3_TABS,
  type FinanzenL3Tab,
  FINANZEN_TAB_NAV_KEYS,
} from "@/lib/nav/module-hub-tabs";


export function FinanzenHubHeader() {
  return (
    <ModuleHubL3Header
      tabs={FINANZEN_L3_TABS}
      defaultTab={DEFAULT_FINANZEN_L3_TAB}
      labelKeys={FINANZEN_TAB_NAV_KEYS}
    />
  );
}
