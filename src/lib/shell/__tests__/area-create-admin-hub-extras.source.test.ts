/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SEQUENCE_CREATE_ACTION } from "@/components/settings/sequences/sequence-area-create";

const src = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), "utf8");

const SEQUENCE_CLIENTS = [
  "src/components/settings/sequences/FinanceSequencesClient.tsx",
  "src/components/settings/sequences/HrSequencesClient.tsx",
  "src/components/settings/sequences/ProjectsSequencesClient.tsx",
] as const;

describe("Admin-Hub Create: Nummernkreis + Benutzer", () => {
  it("Nummernkreis-Clients registrieren company.sequence ohne Header-Button", () => {
    expect(SEQUENCE_CREATE_ACTION.id).toBe("company.sequence");
    expect(SEQUENCE_CREATE_ACTION.labelKey).toBe("financeSequences.newSequence");

    for (const relative of SEQUENCE_CLIENTS) {
      const client = src(relative);
      expect(client, relative).toContain("useRegisterAreaCreateActions");
      expect(client, relative).toContain("useAreaCreateActionBridge");
      expect(client, relative).toContain("SEQUENCE_CREATE_ACTION");
      expect(client, relative).not.toContain("BrowseHeaderPrimaryButton");
    }
  });

  it("AccessClient registriert company.inviteUser ohne Header-Button", () => {
    const client = src("src/app/(main)/settings/access/AccessClient.tsx");
    expect(client).toContain('id: "company.inviteUser"');
    expect(client).toContain("useRegisterAreaCreateActions");
    expect(client).toContain("useAreaCreateActionBridge");
    expect(client).not.toContain("BrowseHeaderPrimaryButton");
  });
});
