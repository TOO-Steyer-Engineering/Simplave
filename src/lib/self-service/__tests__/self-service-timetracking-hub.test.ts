import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";

const hubSrc = readFileSync(
  new URL("../../../app/(main)/dashboard/self-service/SelfServiceHubClient.tsx", import.meta.url),
  "utf8",
);
const dialogsSrc = readFileSync(
  new URL("../../../app/(main)/dashboard/self-service/SelfServiceHubQuickActionDialogs.tsx", import.meta.url),
  "utf8",
);
const layoutSrc = readFileSync(
  new URL("../../../app/(main)/layout.tsx", import.meta.url),
  "utf8",
);
const punchSrc = readFileSync(
  new URL("../../../app/(main)/dashboard/self-service/timetracking/PunchClockClient.tsx", import.meta.url),
  "utf8",
);
const monthSrc = readFileSync(
  new URL("../../../app/(main)/dashboard/self-service/timetracking/TimeTrackingMonthClient.tsx", import.meta.url),
  "utf8",
);
const assetsPageSrc = readFileSync(
  new URL("../../../app/(main)/dashboard/self-service/assets/page.tsx", import.meta.url),
  "utf8",
);

describe("self-service hub chrome", () => {
  it("öffnet Zeiterfassung-Liste als Modal, ohne Stempeluhr auf der Kachel", () => {
    expect(hubSrc).toContain('t("selfService.hub.listAction")');
    expect(hubSrc).toContain('setQuickActionModal("timetracking")');
    expect(hubSrc).not.toContain('t("selfService.hub.punchAction")');
    expect(hubSrc).not.toContain("TimeTrackingPunchDialog");
    expect(dialogsSrc).toContain('open === "timetracking"');
    expect(dialogsSrc).toContain("TimeTrackingMonthClient");
  });

  it("öffnet Meine Ausstattung als Tabellen-Modal statt Seitenlink", () => {
    expect(hubSrc).toMatch(/key:\s*"assets"[\s\S]*mode:\s*"modal"/);
    expect(hubSrc).not.toMatch(/key:\s*"assets"[\s\S]*mode:\s*"link"/);
    expect(dialogsSrc).toContain('open === "assets"');
    expect(dialogsSrc).toContain("SelfServiceAssetsClient");
  });

  it("entfernt Meine Ausstattung aus der Einsatz-Sidebar", () => {
    expect(layoutSrc).not.toMatch(/href:\s*Routes\.selfService\.assets/);
  });

  it("zeigt die Ausstattungsseite ohne Shell-H1", () => {
    expect(assetsPageSrc).not.toContain("ShellPageTitle");
  });

  it("hält die Zeitenliste ohne eingebettete Stempeluhr", () => {
    expect(monthSrc).not.toContain("PunchClockClient");
  });

  it("meldet Stempel-Erfolg als Toast statt Banner", () => {
    expect(punchSrc).toContain("appToast.success");
    expect(punchSrc).toContain("appToast.error");
    expect(punchSrc).not.toContain("setBanner");
  });
});
