/** Lead scoring action keys and point values (spec). */
export const CRM_SCORE_ACTIONS: Record<string, number> = {
  website_inquiry: 10,
  phone_contact: 15,
  meeting_scheduled: 20,
  technical_spec_received: 25,
  offer_request: 30,
  offer_opened: 10,
  response_within_24h: 15,
};

export const CRM_ACTIVITY_SCORE_MAP: Partial<Record<string, string>> = {
  call: "phone_contact",
  meeting: "meeting_scheduled",
  email: "response_within_24h",
};

export function crmScoreBandFromPoints(score: number): "cold" | "interesting" | "hot" | "high_close" {
  if (score <= 30) return "cold";
  if (score <= 60) return "interesting";
  if (score <= 80) return "hot";
  return "high_close";
}

export function crmScoreBandLabelKey(band: string): string {
  switch (band) {
    case "interesting":
      return "crm.scoreBand.interesting";
    case "hot":
      return "crm.scoreBand.hot";
    case "high_close":
      return "crm.scoreBand.highClose";
    default:
      return "crm.scoreBand.cold";
  }
}
