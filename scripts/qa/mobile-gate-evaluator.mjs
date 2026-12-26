/**
 * Pure gate evaluator for mobile UAT — no browser, no Playwright.
 * Consumes route overflow rows + DOM probe payloads from mobile-audit.mjs.
 */

export const GATE_VIEWPORT = { width: 390, height: 844 };

export const GATE_ROUTES = [
  { name: "Dashboard", path: "/dashboard" },
  { name: "Tasks", path: "/dashboard/tasks" },
  { name: "Leads", path: "/dashboard/crm/leads" },
  { name: "Invoices", path: "/dashboard/finance/finance-core-invoices" },
  { name: "Pipeline", path: "/dashboard/crm/pipeline" },
  { name: "Notes", path: "/dashboard/notes" },
  { name: "Files", path: "/dashboard/files" },
  { name: "Employees", path: "/dashboard/hr/hr-core-employees" },
  { name: "Projects list", path: "/dashboard/projects/list" },
  { name: "Banking", path: "/company/banking" },
  { name: "Documents", path: "/dashboard/documents" },
];

export const GATE_CRITERIA = {
  overflowPxMax: 24,
  routes: GATE_ROUTES,
  twoFactorBanner: {
    doesNotCoverH1: true,
    doesNotCoverTableHead: true,
    bannerTopBelowHeader: true,
    notFixedOnMobile: true,
  },
  notesFolderListVisibleWithoutDesktopCopy: true,
  pipelineOneStageFullWidth: true,
  primaryActionsMinPx: 44,
  primaryActions: ["+ Neu", "sidebar-trigger"],
};

/**
 * Horizontal slack for pipeline stage full-width check.
 * Shell padding (p-4) + board padding (p-3) ≈ 56px at 390px viewport — not vw−48.
 */
export const PIPELINE_FULL_WIDTH_SLACK_PX = 80;

/** @param {number | null | undefined} stageWidthPx @param {number | null | undefined} viewportWidthPx */
export function isPipelineStageFullWidth(
  stageWidthPx,
  viewportWidthPx,
  slackPx = PIPELINE_FULL_WIDTH_SLACK_PX,
) {
  if (typeof stageWidthPx !== "number" || typeof viewportWidthPx !== "number") {
    return false;
  }
  return stageWidthPx >= viewportWidthPx - slackPx;
}

/** Desktop-only empty-state copy that must not appear on mobile notes. */
export const NOTES_EMPTY_FOLDER_HINTS = [
  "Select a folder on the left.",
  "Wählen Sie links einen Ordner aus.",
  "Seleccione una carpeta a la izquierda.",
  "Sélectionnez un dossier à gauche.",
  "Seleziona una cartella a sinistra.",
  "Selecteer links een map.",
  "Wybierz folder po lewej stronie.",
  "Выберите папку слева.",
];

export const DEFERRED_GATE = {
  status: "deferred_until_deploy",
  ranAt: null,
  viewport: GATE_VIEWPORT,
  notes:
    "Nach Deploy ausführen: node scripts/qa/mobile-audit.mjs — eingeloggt, Viewport 390×844. Nicht vor Deploy als Abnahme nutzen; Tasks 1–7 sind noch nicht live.",
  baseline: "tmp/uat-mobile-audit2.json",
  criteria: GATE_CRITERIA,
  results: {},
};

function findRouteRow(routeResults, path) {
  return routeResults.find((row) => row.url === path || row.url?.startsWith(`${path}?`));
}

/** @param {Array<{ url: string, overflowPx: number, status?: string }>} routeResults */
export function evaluateOverflow(routeResults, maxPx = GATE_CRITERIA.overflowPxMax) {
  const routes = GATE_ROUTES.map(({ name, path }) => {
    const row = findRouteRow(routeResults, path);
    const overflowPx = typeof row?.overflowPx === "number" ? row.overflowPx : null;
    const measured = row?.status === "ok" && overflowPx !== null;
    const pass = measured && overflowPx <= maxPx;
    return { name, path, overflowPx, max: maxPx, pass, measured };
  });

  return {
    pass: routes.every((route) => route.pass),
    routes,
  };
}

/**
 * @param {{
 *   present?: boolean,
 *   position?: string | null,
 *   notFixedOnMobile?: boolean,
 *   coversH1?: boolean,
 *   coversTableHead?: boolean,
 *   bannerTopBelowHeader?: boolean,
 * }} probe
 */
export function evaluateTwoFactorBanner(probe = {}) {
  if (!probe.present) {
    return {
      pass: true,
      present: false,
      position: probe.position ?? null,
      notFixedOnMobile: true,
      coversH1: false,
      coversTableHead: false,
      bannerTopBelowHeader: true,
      skipped: "banner_not_visible",
    };
  }

  const notFixedOnMobile = probe.notFixedOnMobile === true;
  const coversH1 = probe.coversH1 === true;
  const coversTableHead = probe.coversTableHead === true;
  const bannerTopBelowHeader = probe.bannerTopBelowHeader === true;
  const pass = notFixedOnMobile && !coversH1 && !coversTableHead && bannerTopBelowHeader;

  return {
    pass,
    present: true,
    position: probe.position ?? null,
    notFixedOnMobile,
    coversH1,
    coversTableHead,
    bannerTopBelowHeader,
  };
}

/** @param {{ folderListVisible?: boolean, desktopCopyAbsent?: boolean }} probe */
export function evaluateNotes(probe = {}) {
  const folderListVisible = probe.folderListVisible === true;
  const desktopCopyAbsent = probe.desktopCopyAbsent === true;
  return {
    pass: folderListVisible && desktopCopyAbsent,
    folderListVisible,
    desktopCopyAbsent,
  };
}

/**
 * @param {{
 *   visibleStageCount?: number,
 *   stageWidthPx?: number | null,
 *   viewportWidthPx?: number | null,
 *   oneStageFullWidth?: boolean,
 * }} probe
 */
export function evaluatePipeline(probe = {}) {
  const visibleStageCount = probe.visibleStageCount ?? 0;
  const stageWidthPx = probe.stageWidthPx ?? null;
  const viewportWidthPx = probe.viewportWidthPx ?? null;
  const oneStageFullWidth =
    typeof probe.oneStageFullWidth === "boolean"
      ? probe.oneStageFullWidth
      : visibleStageCount === 1 &&
        isPipelineStageFullWidth(stageWidthPx, viewportWidthPx);
  const pass = visibleStageCount === 1 && oneStageFullWidth;

  return {
    pass,
    visibleStageCount,
    stageWidthPx: probe.stageWidthPx ?? null,
    viewportWidthPx: probe.viewportWidthPx ?? null,
    oneStageFullWidth,
  };
}

/**
 * @param {{
 *   minPx?: number,
 *   sidebarTrigger?: { width: number, height: number } | null,
 *   newButtons?: Array<{ label: string, width: number, height: number }>,
 * }} probe
 */
export function evaluatePrimaryActions(probe = {}) {
  const minPx = probe.minPx ?? GATE_CRITERIA.primaryActionsMinPx;
  const sidebar = probe.sidebarTrigger ?? null;
  const newButtons = probe.newButtons ?? [];

  const sidebarPass =
    sidebar !== null &&
    sidebar.width >= minPx &&
    sidebar.height >= minPx;
  const newButtonsPass =
    newButtons.length > 0 &&
    newButtons.every((button) => button.width >= minPx && button.height >= minPx);
  const pass = sidebarPass && newButtonsPass;

  return {
    pass,
    minPx,
    sidebarTrigger: sidebar
      ? { ...sidebar, pass: sidebarPass }
      : { width: null, height: null, pass: false },
    newButtons: newButtons.map((button) => ({
      ...button,
      pass: button.width >= minPx && button.height >= minPx,
    })),
  };
}

/**
 * @param {{
 *   routeResults: Array<{ url: string, overflowPx: number, status?: string }>,
 *   probes: {
 *     twoFactorBanner?: object,
 *     notes?: object,
 *     pipeline?: object,
 *     primaryActions?: object,
 *   },
 *   ranAt?: string,
 * }} input
 */
export function evaluateMobileGate({ routeResults, probes, ranAt = new Date().toISOString() }) {
  const overflow = evaluateOverflow(routeResults);
  const twoFactorBanner = evaluateTwoFactorBanner(probes.twoFactorBanner);
  const notes = evaluateNotes(probes.notes);
  const pipeline = evaluatePipeline(probes.pipeline);
  const primaryActions = evaluatePrimaryActions(probes.primaryActions);

  const dimensions = [overflow, twoFactorBanner, notes, pipeline, primaryActions];
  const status = dimensions.every((dimension) => dimension.pass) ? "pass" : "fail";

  return {
    status,
    ranAt,
    viewport: GATE_VIEWPORT,
    notes:
      "Gate ausgeführt via node scripts/qa/mobile-audit.mjs — Viewport 390×844, eingeloggt gegen Produktion.",
    baseline: "tmp/uat-mobile-audit2.json",
    criteria: GATE_CRITERIA,
    results: {
      overflow,
      twoFactorBanner,
      notes,
      pipeline,
      primaryActions,
    },
  };
}
