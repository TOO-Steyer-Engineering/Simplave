import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LEGAL_ENTITIES_LIST_COL_WIDTHS } from "@/lib/company/use-legal-entities-browse-layout";

const tableSrc = readFileSync(
  new URL("../../../components/company/LegalEntitiesBrowseTable.tsx", import.meta.url),
  "utf8",
);
const clientSrc = readFileSync(
  new URL("../../../app/(main)/company/legal-entities/CompanyLegalEntitiesClient.tsx", import.meta.url),
  "utf8",
);

describe("legal entities browse layout", () => {
  it("gives the name column enough width for a firm name plus the primary badge", () => {
    expect(LEGAL_ENTITIES_LIST_COL_WIDTHS.name).toBeGreaterThanOrEqual(280);
  });

  it("truncates the entity name in a shrinking flex item so it stays on one line beside the badge", () => {
    expect(tableSrc).toContain("flex w-full min-w-0 items-center gap-1.5");
    expect(tableSrc).toContain("min-w-0 flex-1 truncate");
  });

  it("uses CompanyFormField stacks so labels and controls share the same radius and start", () => {
    expect(clientSrc).toContain("CompanyFormField");
    expect(clientSrc).not.toMatch(/<Label className="text-sm(?: md:col-span-2)?"/);
  });

  it("opens create in a Dialog instead of an inline CompanySection", () => {
    expect(clientSrc).toContain("{showForm ? (");
    expect(clientSrc).toMatch(/\{showForm \? \([\s\S]*?<Dialog /);
    expect(clientSrc).not.toMatch(/\{showForm \? \([\s\S]*?<CompanySection/);
  });
});
