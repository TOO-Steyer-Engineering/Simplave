import {
  PARTNERS_HUB_PATH,
  readSearchParam,
} from "@/lib/finance/partners-hub-selection";

export const CUSTOMER_DETAIL_TABS = [
  "core",
  "address",
  "bank",
  "contacts",
  "notes",
] as const;

export type CustomerDetailTab = (typeof CUSTOMER_DETAIL_TABS)[number];

export const DEFAULT_CUSTOMER_DETAIL_TAB: CustomerDetailTab = "core";

export function isCustomerDetailTab(
  value: string | null | undefined,
): value is CustomerDetailTab {
  return Boolean(
    value && (CUSTOMER_DETAIL_TABS as readonly string[]).includes(value),
  );
}

export type PartnersCustomersHubParams = {
  customerId: string;
  detailTab: CustomerDetailTab;
};

export const PARTNERS_CUSTOMERS_HUB_DEFAULT: PartnersCustomersHubParams = {
  customerId: "",
  detailTab: DEFAULT_CUSTOMER_DETAIL_TAB,
};

export function parsePartnersCustomersHubParams(
  input: URLSearchParams | Record<string, string | undefined>,
): PartnersCustomersHubParams {
  const detailRaw = readSearchParam(input, "detailTab");
  return {
    customerId: readSearchParam(input, "customerId"),
    detailTab: isCustomerDetailTab(detailRaw)
      ? detailRaw
      : DEFAULT_CUSTOMER_DETAIL_TAB,
  };
}

export function mergePartnersCustomersHubParams(
  current: PartnersCustomersHubParams,
  patch: Partial<PartnersCustomersHubParams>,
): PartnersCustomersHubParams {
  return { ...current, ...patch };
}

/** Canonical customers tab in Beteiligte-Hub (no foreign entity keys). */
export function partnersCustomersHubUrl(
  params: Partial<PartnersCustomersHubParams> = {},
): string {
  const value = { ...PARTNERS_CUSTOMERS_HUB_DEFAULT, ...params };
  const sp = new URLSearchParams();
  sp.set("tab", "customers");
  if (value.customerId) sp.set("customerId", value.customerId);
  if (value.detailTab !== DEFAULT_CUSTOMER_DETAIL_TAB) {
    sp.set("detailTab", value.detailTab);
  }
  return `${PARTNERS_HUB_PATH}?${sp.toString()}`;
}
