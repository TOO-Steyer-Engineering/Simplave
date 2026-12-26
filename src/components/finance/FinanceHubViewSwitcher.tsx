"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useI18n } from "@/i18n/I18nProvider";
import {
  ShellHubMenubar,
  type ShellHubMenubarItem,
} from "@/components/navigation/ShellHubMenubar";
import { resolveFinanceHubMenubar } from "@/lib/finance/finance-core-nav";
import {
  isEmployeePaymentRunHubPath,
  resolveEmployeePaymentRunHubHref,
} from "@/lib/finance/employee-payment-run-list-filters";

/**
 * Kontextabhängiger In-Page-Umschalter für Finance-Hubs (Finanzkern, Plan/Budget,
 * Vertrieb, Zahlungen & Register). Sidebar führt Hauptpunkte; Detail-Tabs hier.
 */
export function FinanceHubViewSwitcher() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { t } = useI18n();

  if (!pathname) return null;

  const config = resolveFinanceHubMenubar(pathname);
  if (!config) return null;

  const items: ShellHubMenubarItem[] = config.order.map((href) => {
    let itemHref = href;
    if (isEmployeePaymentRunHubPath(pathname) && isEmployeePaymentRunHubPath(href)) {
      itemHref = resolveEmployeePaymentRunHubHref(href, searchParams);
    }
    return {
      href: itemHref,
      label: t(config.labelKey(href)),
    };
  });

  return (
    <ShellHubMenubar
      items={items}
      pathname={pathname}
      className="mb-4"
      stretchTabs
      mobileSelect
    />
  );
}
