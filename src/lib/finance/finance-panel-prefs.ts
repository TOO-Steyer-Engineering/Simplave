export const FINANCE_PANEL_IDS = {
  overviewProactive: "finance_overview_proactive",
  overviewAttention: "finance_overview_attention",
  steeringProactive: "finance_steering_proactive",
  steeringAttention: "finance_steering_attention",
} as const;

export type FinancePanelId = (typeof FINANCE_PANEL_IDS)[keyof typeof FINANCE_PANEL_IDS];

export type FinancePanelPrefsEnvelope = {
  v: 1;
  panels: Partial<Record<FinancePanelId, { open: boolean }>>;
};

export function parseFinancePanelPrefs(raw: unknown): FinancePanelPrefsEnvelope {
  if (!raw || typeof raw !== "object") {
    return { v: 1, panels: {} };
  }
  const o = raw as Record<string, unknown>;
  if (o.v !== 1 || !o.panels || typeof o.panels !== "object") {
    return { v: 1, panels: {} };
  }
  const panels: FinancePanelPrefsEnvelope["panels"] = {};
  for (const id of Object.values(FINANCE_PANEL_IDS)) {
    const entry = (o.panels as Record<string, unknown>)[id];
    if (entry && typeof entry === "object" && typeof (entry as { open?: unknown }).open === "boolean") {
      panels[id] = { open: (entry as { open: boolean }).open };
    }
  }
  return { v: 1, panels };
}

export function getFinancePanelOpen(
  prefs: FinancePanelPrefsEnvelope,
  panelId: FinancePanelId
): boolean | undefined {
  return prefs.panels[panelId]?.open;
}

export function setFinancePanelOpen(
  prefs: FinancePanelPrefsEnvelope,
  panelId: FinancePanelId,
  open: boolean
): FinancePanelPrefsEnvelope {
  return {
    v: 1,
    panels: {
      ...prefs.panels,
      [panelId]: { open },
    },
  };
}
