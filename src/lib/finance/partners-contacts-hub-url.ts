import {
  PARTNERS_HUB_PATH,
  readSearchParam,
} from "@/lib/finance/partners-hub-selection";

export const CONTACT_DETAIL_TABS = ["core", "notes"] as const;

export type ContactDetailTab = (typeof CONTACT_DETAIL_TABS)[number];
export const DEFAULT_CONTACT_DETAIL_TAB: ContactDetailTab = "core";

export function isContactDetailTab(
  value: string | null | undefined,
): value is ContactDetailTab {
  return Boolean(
    value && (CONTACT_DETAIL_TABS as readonly string[]).includes(value),
  );
}

export type PartnersContactsHubParams = {
  contactId: string;
  partyType: string;
  detailTab: ContactDetailTab;
};

export const PARTNERS_CONTACTS_HUB_DEFAULT: PartnersContactsHubParams = {
  contactId: "",
  partyType: "",
  detailTab: DEFAULT_CONTACT_DETAIL_TAB,
};

export function parsePartnersContactsHubParams(
  input: URLSearchParams | Record<string, string | undefined>,
): PartnersContactsHubParams {
  const detailRaw = readSearchParam(input, "detailTab");
  return {
    contactId: readSearchParam(input, "contactId"),
    partyType: readSearchParam(input, "partyType"),
    detailTab: isContactDetailTab(detailRaw)
      ? detailRaw
      : DEFAULT_CONTACT_DETAIL_TAB,
  };
}

export function mergePartnersContactsHubParams(
  current: PartnersContactsHubParams,
  patch: Partial<PartnersContactsHubParams>,
): PartnersContactsHubParams {
  return { ...current, ...patch };
}

/** Canonical contacts tab in Beteiligte-Hub (no foreign entity keys). */
export function partnersContactsHubUrl(
  params: Partial<PartnersContactsHubParams> = {},
): string {
  const value = { ...PARTNERS_CONTACTS_HUB_DEFAULT, ...params };
  const sp = new URLSearchParams();
  sp.set("tab", "contacts");
  if (value.contactId) sp.set("contactId", value.contactId);
  if (value.partyType) sp.set("partyType", value.partyType);
  if (value.detailTab !== DEFAULT_CONTACT_DETAIL_TAB) {
    sp.set("detailTab", value.detailTab);
  }
  return `${PARTNERS_HUB_PATH}?${sp.toString()}`;
}
