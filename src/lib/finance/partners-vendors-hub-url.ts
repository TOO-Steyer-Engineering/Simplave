import {
  PARTNERS_HUB_PATH,
  readSearchParam,
} from "@/lib/finance/partners-hub-selection";

export const VENDOR_DETAIL_TABS = [
  "core",
  "documents",
  "projects",
  "address",
  "bank",
  "contacts",
  "notes",
] as const;

export type VendorDetailTab = (typeof VENDOR_DETAIL_TABS)[number];
export const DEFAULT_VENDOR_DETAIL_TAB: VendorDetailTab = "core";

export function isVendorDetailTab(
  value: string | null | undefined,
): value is VendorDetailTab {
  return Boolean(
    value && (VENDOR_DETAIL_TABS as readonly string[]).includes(value),
  );
}

export type PartnersVendorsHubParams = {
  vendorId: string;
  detailTab: VendorDetailTab;
};

export const PARTNERS_VENDORS_HUB_DEFAULT: PartnersVendorsHubParams = {
  vendorId: "",
  detailTab: DEFAULT_VENDOR_DETAIL_TAB,
};

export function parsePartnersVendorsHubParams(
  input: URLSearchParams | Record<string, string | undefined>,
): PartnersVendorsHubParams {
  const detailRaw = readSearchParam(input, "detailTab");
  return {
    vendorId: readSearchParam(input, "vendorId"),
    detailTab: isVendorDetailTab(detailRaw)
      ? detailRaw
      : DEFAULT_VENDOR_DETAIL_TAB,
  };
}

export function mergePartnersVendorsHubParams(
  current: PartnersVendorsHubParams,
  patch: Partial<PartnersVendorsHubParams>,
): PartnersVendorsHubParams {
  return { ...current, ...patch };
}

/** Canonical vendors tab in Beteiligte-Hub (no foreign entity keys). */
export function partnersVendorsHubUrl(
  params: Partial<PartnersVendorsHubParams> = {},
): string {
  const value = { ...PARTNERS_VENDORS_HUB_DEFAULT, ...params };
  const sp = new URLSearchParams();
  sp.set("tab", "vendors");
  if (value.vendorId) sp.set("vendorId", value.vendorId);
  if (value.detailTab !== DEFAULT_VENDOR_DETAIL_TAB) {
    sp.set("detailTab", value.detailTab);
  }
  return `${PARTNERS_HUB_PATH}?${sp.toString()}`;
}
