/** @vitest-environment node */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const srcRoot = join(process.cwd(), "src");
const delegatedSearchConsumers = new Set([
  "app/(main)/dashboard/finance/finance-core-delivery-notes/FinanceDeliveryNotesClient.tsx",
  "app/(main)/dashboard/finance/finance-core-expense-receipts/FinanceExpenseReceiptsClient.tsx",
  "app/(main)/dashboard/finance/finance-core-payment-confirmations/FinancePaymentConfirmationsClient.tsx",
  "app/(main)/dashboard/finance/finance-core-proforma-invoices/FinanceProformaInvoicesClient.tsx",
  "app/(main)/dashboard/finance/finance-core-receipts/FinanceReceiptsClient.tsx",
  "components/finance/FinanceDocumentBrowseListShell.tsx",
  "components/projects/ProjectsBrowseSearch.tsx",
  "components/ui/list-browse-page-header.tsx",
  "components/ui/list-browse-search.tsx",
]);

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    return statSync(path).isDirectory()
      ? sourceFiles(path)
      : /\.(?:ts|tsx)$/.test(name)
        ? [path]
        : [];
  });
}

describe("List clients use the URL q search source", () => {
  it("migrates direct searchId consumers to useListSearchQuery", () => {
    const missing = sourceFiles(srcRoot)
      .filter((path) => !path.includes("/__tests__/"))
      .filter((path) => readFileSync(path, "utf8").includes("searchId="))
      .map((path) => relative(srcRoot, path))
      .filter((path) => !delegatedSearchConsumers.has(path))
      .filter((path) => !readFileSync(join(srcRoot, path), "utf8").includes("useListSearchQuery"));

    expect(missing).toEqual([]);
  });

  it("does not opt list pages back into a local search input", () => {
    const offenders = sourceFiles(join(srcRoot, "app"))
      .filter((path) => /\.tsx$/.test(path))
      .filter((path) => /\bshowSearch(?:=\{true\}|\s)/.test(readFileSync(path, "utf8")));

    expect(offenders).toEqual([]);
  });
});
