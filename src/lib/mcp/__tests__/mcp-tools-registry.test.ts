import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/(main)/dashboard/self-service/timetracking/actions", () => ({ readTimesheetMonthAction: vi.fn() }));
vi.mock("@/app/(main)/dashboard/finance/_actions/finance-document-create-modal", () => ({ createInvoiceFromModal: vi.fn() }));
vi.mock("@/app/(main)/dashboard/finance/_actions/finance-document-send", () => ({
  markFinanceDocumentSent: vi.fn(),
  prepareFinanceDocumentSend: vi.fn(),
}));
vi.mock("@/app/(main)/dashboard/finance/_actions/finance-document-texts", () => ({ updateDocumentText: vi.fn() }));
vi.mock("@/app/(main)/dashboard/finance/_actions/invoice-duplicate", () => ({ duplicateInvoice: vi.fn(), updateInvoiceDraftDates: vi.fn() }));
vi.mock("@/app/(main)/dashboard/finance/_actions/update-finance-document-subject", () => ({ updateFinanceDocumentSubject: vi.fn() }));
vi.mock("@/lib/finance/finance-document-items.server", () => ({ addFinanceInvoiceLineItem: vi.fn(), deleteFinanceInvoiceLineItem: vi.fn() }));
vi.mock("@/lib/finance/document-mail-files.server", () => ({ financeDocumentMailFiles: vi.fn() }));
vi.mock("@/lib/mail/account-access.server", () => ({ requireMailAccountSend: vi.fn() }));
vi.mock("@/lib/mail/send", () => ({ createAndQueueMail: vi.fn() }));
vi.mock("@/lib/server/request-context", () => ({ getCurrentUserRoles: vi.fn() }));
vi.mock("@/lib/setup/tenant-membership.server", () => ({ listMyTenants: vi.fn(), switchActiveTenant: vi.fn() }));
vi.mock("@/lib/database/server", () => ({ createServiceRoleClient: vi.fn() }));

import { MCP_TOOLS } from "../tools";
import type { McpToolContext } from "../tool-types";

describe("MCP tool registry", () => {
  it("has unique snake_case names and object schemas", () => {
    const names = MCP_TOOLS.map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.name).toMatch(/^[a-z][a-z0-9_]{2,63}$/);
      expect(tool.inputSchema.type).toBe("object");
      for (const key of tool.inputSchema.required ?? []) expect(tool.inputSchema.properties).toHaveProperty(key);
    }
  });

  it("marks every write tool for the audit log and irreversible ones as destructive", () => {
    for (const tool of MCP_TOOLS) {
      if (!tool.annotations?.readOnlyHint) expect(tool.audit, tool.name).toBe(true);
    }
    for (const name of ["issue_invoice", "send_mail"]) {
      const tool = MCP_TOOLS.find((t) => t.name === name)!;
      expect(tool.annotations?.destructiveHint).toBe(true);
      expect(tool.inputSchema.required).toContain("confirmed");
    }
  });

  it("refuses to issue or send without confirmed: true", async () => {
    const ctx = {} as McpToolContext;
    const issue = MCP_TOOLS.find((t) => t.name === "issue_invoice")!;
    const send = MCP_TOOLS.find((t) => t.name === "send_mail")!;
    const id = "2b5f0c1e-3c4d-4e5f-8a9b-0c1d2e3f4a5b";
    await expect(issue.run({ invoice_id: id }, ctx)).rejects.toThrow(/confirmed: true/);
    await expect(send.run({ message_id: id, confirmed: false }, ctx)).rejects.toThrow(/confirmed: true/);
  });

  it("does not send a mail twice", async () => {
    const rpc = vi.fn();
    const chain = {
      select: () => chain,
      eq: () => chain,
      maybeSingle: async () => ({ data: { id: "m", account_id: "a", is_draft: false } }),
    };
    const ctx = { supabase: { schema: () => ({ from: () => chain, rpc }) } } as unknown as McpToolContext;
    const send = MCP_TOOLS.find((t) => t.name === "send_mail")!;
    await expect(
      send.run({ message_id: "2b5f0c1e-3c4d-4e5f-8a9b-0c1d2e3f4a5b", confirmed: true }, ctx),
    ).rejects.toThrow(/not a draft/);
    expect(rpc).not.toHaveBeenCalled();
  });
});
