import {
  PARTNERS_HUB_PATH,
  readSearchParam,
} from "@/lib/finance/partners-hub-selection";

export const MEMBER_DETAIL_TABS = ["core", "notes"] as const;

export type MemberDetailTab = (typeof MEMBER_DETAIL_TABS)[number];
export const DEFAULT_MEMBER_DETAIL_TAB: MemberDetailTab = "core";

export function isMemberDetailTab(
  value: string | null | undefined,
): value is MemberDetailTab {
  return Boolean(
    value && (MEMBER_DETAIL_TABS as readonly string[]).includes(value),
  );
}

export type PartnersMembersHubParams = {
  employeeId: string;
  detailTab: MemberDetailTab;
};

export const PARTNERS_MEMBERS_HUB_DEFAULT: PartnersMembersHubParams = {
  employeeId: "",
  detailTab: DEFAULT_MEMBER_DETAIL_TAB,
};

export function parsePartnersMembersHubParams(
  input: URLSearchParams | Record<string, string | undefined>,
): PartnersMembersHubParams {
  const detailRaw = readSearchParam(input, "detailTab");
  return {
    employeeId: readSearchParam(input, "employeeId"),
    detailTab: isMemberDetailTab(detailRaw)
      ? detailRaw
      : DEFAULT_MEMBER_DETAIL_TAB,
  };
}

export function mergePartnersMembersHubParams(
  current: PartnersMembersHubParams,
  patch: Partial<PartnersMembersHubParams>,
): PartnersMembersHubParams {
  return { ...current, ...patch };
}

/** Canonical members tab in Beteiligte-Hub (no foreign entity keys). */
export function partnersMembersHubUrl(
  params: Partial<PartnersMembersHubParams> = {},
): string {
  const value = { ...PARTNERS_MEMBERS_HUB_DEFAULT, ...params };
  const sp = new URLSearchParams();
  sp.set("tab", "members");
  if (value.employeeId) sp.set("employeeId", value.employeeId);
  if (value.detailTab !== DEFAULT_MEMBER_DETAIL_TAB) {
    sp.set("detailTab", value.detailTab);
  }
  return `${PARTNERS_HUB_PATH}?${sp.toString()}`;
}
