"use client";

import { ModuleHubL3Header } from "@/components/nav/ModuleHubL3Header";
import {
  DEFAULT_EINSATZ_L3_TAB,
  EINSATZ_L3_TABS,
  type EinsatzL3Tab,
  EINSATZ_TAB_NAV_KEYS,
} from "@/lib/nav/module-hub-tabs";


export function EinsatzHubHeader() {
  return (
    <ModuleHubL3Header
      tabs={EINSATZ_L3_TABS}
      defaultTab={DEFAULT_EINSATZ_L3_TAB}
      labelKeys={EINSATZ_TAB_NAV_KEYS}
    />
  );
}
