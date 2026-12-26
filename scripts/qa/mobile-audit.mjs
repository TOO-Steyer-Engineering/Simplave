#!/usr/bin/env node
/**
 * Mobile UAT crawler — Viewport 390×844, eingeloggt gegen Produktion.
 * Nach Deploy ausführen (Tasks 1–7 müssen live sein). Nicht vor Deploy als Abnahme nutzen.
 *
 * Credentials: tmp/atlas-qa.pass
 * Ausgabe: tmp/uat-mobile-audit2.json, tmp/uat-mobile-gate.json, Screenshots tmp/uat-mobile/
 *
 * Usage: node scripts/qa/mobile-audit.mjs
 */

import { chromium } from "playwright";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFERRED_GATE,
  NOTES_EMPTY_FOLDER_HINTS,
  evaluateMobileGate,
  isPipelineStageFullWidth,
} from "./mobile-gate-evaluator.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const tmpDir = join(root, "tmp");
const shots = join(tmpDir, "uat-mobile");
const gatePath = join(tmpDir, "uat-mobile-gate.json");
mkdirSync(shots, { recursive: true });

const ROUTES = [
  "/dashboard",
  "/dashboard/mail",
  "/dashboard/mail/signature",
  "/dashboard/tasks",
  "/dashboard/notes",
  "/dashboard/files",
  "/dashboard/office",
  "/dashboard/crm",
  "/dashboard/crm/leads",
  "/dashboard/crm/pipeline",
  "/dashboard/projects/list",
  "/dashboard/finance",
  "/dashboard/finance/finance-core-invoices",
  "/dashboard/finance/finance-core-offers",
  "/dashboard/finance/customers",
  "/dashboard/finance/steering",
  "/dashboard/inventory/articles",
  "/dashboard/hr/hr-core-employees",
  "/dashboard/planning/calendar",
  "/dashboard/planning/my",
  "/dashboard/documents",
  "/company/profile",
  "/company/banking",
  "/settings/app/locale",
  "/settings/app/security",
  "/support/tickets",
];

function writeDeferredGate(reason) {
  writeFileSync(
    gatePath,
    JSON.stringify(
      {
        ...DEFERRED_GATE,
        notes: `${DEFERRED_GATE.notes} (${reason})`,
      },
      null,
      2,
    ),
  );
}

if (!existsSync(join(tmpDir, "atlas-qa.pass"))) {
  writeDeferredGate("credentials_missing");
  console.error("Abbruch: tmp/atlas-qa.pass fehlt — Gate bleibt deferred_until_deploy.");
  process.exit(1);
}

const EMAIL = "atlas.qa@simplave.example.com";
const PASSWORD = readFileSync(join(tmpDir, "atlas-qa.pass"), "utf8").trim();

const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  locale: "de-DE",
});
const page = await context.newPage();
page.setDefaultTimeout(40000);

await page.goto("https://simplave.example.com/auth/login", { waitUntil: "domcontentloaded", timeout: 90000 });
await page.locator("#email").waitFor();
await page.waitForTimeout(1000);
await page.locator("#email").fill(EMAIL);
await page.locator("#password").fill(PASSWORD);
await page.getByRole("button", { name: /Anmelden|Sign in/i }).first().click();
await page.waitForURL(/\/dashboard/, { timeout: 45000 });
await page.waitForTimeout(2000);

async function probeRoute() {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    let maxRight = 0;
    let offender = "";
    const all = document.querySelectorAll("body *");
    for (const el of all) {
      const s = getComputedStyle(el);
      if (s.display === "none" || s.visibility === "hidden") continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      if (r.right > maxRight) {
        maxRight = r.right;
        offender = `${el.tagName.toLowerCase()}.${(el.className || "").toString().slice(0, 60)}`;
      }
    }
    const tables = document.querySelectorAll("table").length;
    const h1 = document.querySelector("h1")?.textContent?.trim().slice(0, 70) || "";
    const headerH =
      document.querySelector("[data-sidebar=trigger]")?.closest("div.sticky")?.getBoundingClientRect().height ?? 0;
    return {
      url: location.pathname + location.search,
      h1,
      overflowPx: Math.max(0, Math.round(maxRight - vw)),
      offender,
      tables,
      headerH: Math.round(headerH),
    };
  });
}

async function probeTwoFactorBanner() {
  return page.evaluate(() => {
    const overlaps = (a, b) => {
      if (!a || !b) return false;
      const ar = a.getBoundingClientRect();
      const br = b.getBoundingClientRect();
      if (ar.width < 2 || ar.height < 2 || br.width < 2 || br.height < 2) return false;
      return !(ar.bottom <= br.top || ar.top >= br.bottom || ar.right <= br.left || ar.left >= br.right);
    };

    const securityLink = [...document.querySelectorAll('a[href*="/settings/app/security"]')].find((anchor) => {
      const text = anchor.textContent?.trim() ?? "";
      return /einrichten|setup/i.test(text);
    });
    const wrapper = securityLink?.closest("div.relative, div.fixed") ?? null;

    if (!wrapper) {
      return {
        present: false,
        position: null,
        notFixedOnMobile: true,
        coversH1: false,
        coversTableHead: false,
        bannerTopBelowHeader: true,
      };
    }

    const position = getComputedStyle(wrapper).position;
    const h1 = document.querySelector("h1");
    const tableHead = document.querySelector("table thead") ?? document.querySelector("th");
    const headerEl = document.querySelector('[data-sidebar="trigger"]')?.closest("div.sticky, header");
    const headerBottom = headerEl?.getBoundingClientRect().bottom ?? 0;
    const bannerTop = wrapper.getBoundingClientRect().top;

    return {
      present: true,
      position,
      notFixedOnMobile: position !== "fixed",
      coversH1: overlaps(wrapper, h1),
      coversTableHead: overlaps(wrapper, tableHead),
      bannerTopBelowHeader: bannerTop >= headerBottom - 2,
    };
  });
}

async function probeNotes() {
  return page.evaluate((emptyFolderHints) => {
    const nav = document.querySelector("nav");
    const folderHeadings = nav
      ? [...nav.querySelectorAll("h2")].map((heading) => heading.textContent?.trim() ?? "")
      : [];
    const folderButtons = nav ? nav.querySelectorAll("button").length : 0;
    const bodyText = document.body.textContent ?? "";
    const desktopCopyPresent = emptyFolderHints.some((hint) => bodyText.includes(hint));

    return {
      folderListVisible: Boolean(nav && folderHeadings.length > 0 && folderButtons > 0),
      desktopCopyAbsent: !desktopCopyPresent,
    };
  }, NOTES_EMPTY_FOLDER_HINTS);
}

async function probePipeline() {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const columns = [...document.querySelectorAll(".pipeline-column")];
    const widths = columns.map((column) => Math.round(column.getBoundingClientRect().width));
    const stageWidthPx = widths[0] ?? null;
    const visibleStageCount = columns.length;
    const oneStageFullWidth =
      visibleStageCount === 1 &&
      stageWidthPx !== null &&
      isPipelineStageFullWidth(stageWidthPx, vw);

    return {
      visibleStageCount,
      stageWidthPx,
      viewportWidthPx: vw,
      oneStageFullWidth,
    };
  });
}

async function probePrimaryActions() {
  return page.evaluate(() => {
    const sidebar = document.querySelector('[data-sidebar="trigger"]');
    const sidebarRect = sidebar?.getBoundingClientRect();
    const newButtons = [...document.querySelectorAll("[data-keep-mobile-label]")].map((button) => {
      const rect = button.getBoundingClientRect();
      return {
        label: button.textContent?.trim() ?? "",
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      };
    });

    return {
      sidebarTrigger: sidebarRect
        ? { width: Math.round(sidebarRect.width), height: Math.round(sidebarRect.height) }
        : null,
      newButtons,
    };
  });
}

const gateProbes = {
  twoFactorBanner: null,
  notes: null,
  pipeline: null,
  primaryActions: {
    sidebarTrigger: null,
    newButtons: [],
  },
};

const results = [];
for (const path of ROUTES) {
  try {
    await page.goto(`https://simplave.example.com${path}`, { waitUntil: "load", timeout: 45000 });
    await page.waitForTimeout(2200);
    const m = await probeRoute();
    const name = path.replace(/\W+/g, "-").replace(/^-|-$/g, "");
    await page.screenshot({ path: join(shots, `${name}.png`) });
    results.push({ ...m, status: "ok" });

    if (path === "/dashboard") {
      gateProbes.twoFactorBanner = await probeTwoFactorBanner();
      const actions = await probePrimaryActions();
      gateProbes.primaryActions.sidebarTrigger = actions.sidebarTrigger;
    }
    if (path === "/dashboard/notes") {
      gateProbes.notes = await probeNotes();
    }
    if (path === "/dashboard/crm/pipeline") {
      gateProbes.pipeline = await probePipeline();
    }
    if (path === "/dashboard/crm/leads") {
      const actions = await probePrimaryActions();
      gateProbes.primaryActions.newButtons = actions.newButtons;
    }
  } catch (e) {
    results.push({
      url: path,
      h1: "",
      overflowPx: 0,
      offender: "",
      tables: 0,
      headerH: 0,
      status: String(e).slice(0, 160),
    });
  }
}

await page.goto("https://simplave.example.com/dashboard", { waitUntil: "load" });
await page.waitForTimeout(1500);
await page.locator("[data-sidebar=trigger]").first().tap();
await page.waitForTimeout(700);
await page.screenshot({ path: join(shots, "_nav-open.png") });

writeFileSync(join(tmpDir, "uat-mobile-audit2.json"), JSON.stringify(results, null, 2));

const gate = evaluateMobileGate({
  routeResults: results,
  probes: gateProbes,
});
writeFileSync(gatePath, JSON.stringify(gate, null, 2));

console.log(JSON.stringify({ auditRows: results.length, gate }, null, 2));
await browser.close();
