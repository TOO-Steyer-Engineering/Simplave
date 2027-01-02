import { beforeEach, describe, expect, it, vi } from "vitest";

const printHtmlWithGotenberg = vi.fn();
vi.mock("@/lib/pdf/gotenberg.server", () => ({ printHtmlWithGotenberg: (...a: unknown[]) => printHtmlWithGotenberg(...a) }));

import { renderTemplateAttachment } from "../html-template-pdf.server";
import { saveDocumentTemplate, fillDocumentTemplate, deleteDocumentTemplate } from "@/lib/mcp/tools/templates";
import type { McpToolContext } from "@/lib/mcp/tool-types";

const TPL = { id: "11111111-1111-4111-8111-111111111111", name: "Leistungsnachweis", html: "<html><head></head><body><h1>{{projekt}}</h1></body></html>" };

function fakeSupabase(opts: { row?: unknown; insertError?: { code: string; message: string } } = {}) {
  const calls: { op: string; payload?: unknown }[] = [];
  const chain: Record<string, unknown> = {};
  const self = () => chain;
  for (const m of ["select", "eq", "order", "limit", "ilike"]) chain[m] = vi.fn(self);
  chain.insert = vi.fn((payload: unknown) => (calls.push({ op: "insert", payload }), chain));
  chain.update = vi.fn((payload: unknown) => (calls.push({ op: "update", payload }), chain));
  chain.delete = vi.fn(() => (calls.push({ op: "delete" }), chain));
  chain.maybeSingle = vi.fn(async () =>
    opts.insertError ? { data: null, error: opts.insertError } : { data: opts.row ?? null, error: null },
  );
  chain.then = (resolve: (v: unknown) => unknown) => resolve({ data: opts.row ? [opts.row] : [], error: null });
  return { client: { from: vi.fn(() => chain) } as unknown as McpToolContext["supabase"], calls };
}

const ctxWith = (supabase: McpToolContext["supabase"]): McpToolContext => ({
  supabase,
  user: { id: "u1" } as McpToolContext["user"],
  connectionId: "c1",
  tenantId: "t1",
});

describe("renderTemplateAttachment", () => {
  beforeEach(() => printHtmlWithGotenberg.mockReset());

  it("prints the filled template as PDF with loading blocked", async () => {
    printHtmlWithGotenberg.mockResolvedValue(new Uint8Array([37, 80, 68, 70]));
    const out = await renderTemplateAttachment(fakeSupabase({ row: TPL }).client, {
      template_id: TPL.id,
      values: { projekt: "Halle 3" },
      file_name: "LN Jänner.pdf",
    });
    expect(out).toMatchObject({ format: "pdf", missing: [], file: { filename: "LN_Janner.pdf", contentType: "application/pdf" } });
    const html = printHtmlWithGotenberg.mock.calls[0][0].html as string;
    expect(html).toContain("<h1>Halle 3</h1>");
    expect(html).toContain("Content-Security-Policy");
  });

  it("falls back to the HTML file when the PDF service is down", async () => {
    printHtmlWithGotenberg.mockResolvedValue(null);
    const out = await renderTemplateAttachment(fakeSupabase({ row: TPL }).client, { template_id: TPL.id, values: {} });
    expect(out).toMatchObject({ format: "html", missing: ["projekt"], file: { filename: "Leistungsnachweis.html", contentType: "text/html" } });
  });

  it("refuses unknown templates", async () => {
    await expect(renderTemplateAttachment(fakeSupabase().client, { template_id: TPL.id })).rejects.toThrow(/not found/);
  });
});

describe("template tools", () => {
  it("saves a new template with its placeholders", async () => {
    const { client, calls } = fakeSupabase({ row: { id: TPL.id, name: TPL.name } });
    const out = await saveDocumentTemplate.run({ name: TPL.name, html: TPL.html }, ctxWith(client));
    expect(out).toMatchObject({ status: "created", id: TPL.id, placeholders: ["projekt"] });
    expect(calls[0]).toMatchObject({ op: "insert", payload: { tenant_id: "t1", created_by: "u1", placeholders: ["projekt"] } });
  });

  it("explains a duplicate name and rejects unsafe HTML", async () => {
    const dup = fakeSupabase({ insertError: { code: "23505", message: "duplicate" } });
    await expect(saveDocumentTemplate.run({ name: TPL.name, html: TPL.html }, ctxWith(dup.client))).rejects.toThrow(/already exists/);
    await expect(
      saveDocumentTemplate.run({ name: "x", html: "<script>alert(1)</script>" }, ctxWith(fakeSupabase().client)),
    ).rejects.toThrow(/scripts/);
  });

  it("previews a filled template and reports missing values", async () => {
    const out = (await fillDocumentTemplate.run({ template_id: TPL.id, values: {} }, ctxWith(fakeSupabase({ row: TPL }).client))) as {
      missing: string[];
    };
    expect(out.missing).toEqual(["projekt"]);
  });

  it("deletes only after confirmation", async () => {
    await expect(deleteDocumentTemplate.run({ template_id: TPL.id }, ctxWith(fakeSupabase({ row: TPL }).client))).rejects.toThrow(/confirm/i);
    const out = await deleteDocumentTemplate.run({ template_id: TPL.id, confirmed: true }, ctxWith(fakeSupabase({ row: TPL }).client));
    expect(out).toMatchObject({ status: "deleted", name: TPL.name });
  });
});
