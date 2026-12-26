"use client";

import { ModuleHubL3Header } from "@/components/nav/ModuleHubL3Header";
import {
  DEFAULT_PERSONAL_L3_TAB,
  PERSONAL_L3_TABS,
  type PersonalL3Tab,
  PERSONAL_TAB_NAV_KEYS,
} from "@/lib/nav/module-hub-tabs";


export function PersonalHubHeader() {
  return (
    <ModuleHubL3Header
      tabs={PERSONAL_L3_TABS}
      defaultTab={DEFAULT_PERSONAL_L3_TAB}
      labelKeys={PERSONAL_TAB_NAV_KEYS}
    />
  );
}
