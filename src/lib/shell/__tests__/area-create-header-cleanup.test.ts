/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const files = [
  "src/app/(main)/dashboard/finance/finance-core-invoices/FinanceInvoicesCoreClient.tsx",
  "src/app/(main)/dashboard/finance/finance-core-offers/FinanceOffersClient.tsx",
  "src/app/(main)/dashboard/finance/customers/FinanceCustomersClient.tsx",
  "src/app/(main)/dashboard/crm/leads/LeadsListClient.tsx",
  "src/app/(main)/dashboard/crm/pipeline/PipelineBoardClient.tsx",
  "src/app/(main)/dashboard/projects/list/ProjectsListClient.tsx",
  "src/app/(main)/dashboard/hr/hr-core-employees/HrEmployeesListClient.tsx",
  "src/app/(main)/dashboard/inventory/articles/InventoryArticlesClient.tsx",
  "src/app/(main)/dashboard/tasks/TasksListClient.tsx",
  "src/app/(main)/company/locations/LocationsListClient.tsx",
  "src/app/(main)/dashboard/projects/members/ProjectsMembersClient.tsx",
  "src/components/settings/sequences/FinanceSequencesClient.tsx",
  "src/components/settings/sequences/HrSequencesClient.tsx",
  "src/components/settings/sequences/ProjectsSequencesClient.tsx",
  "src/app/(main)/settings/access/AccessClient.tsx",
  "src/app/(main)/dashboard/hr/hr-core-payroll/PayrollClient.tsx",
];

describe("Area-Create Header-Cleanup", () => {
  it("entfernt BrowseHeaderPrimaryButton aus Bereichs-Listenseiten", () => {
    for (const relative of files) {
      const src = readFileSync(join(process.cwd(), relative), "utf8");
      expect(src, relative).not.toContain("BrowseHeaderPrimaryButton");
    }
  });
});
