import "server-only";

import { checkTemplateHtml, renderTemplate } from "@/lib/templates/html-template";

import { optString, optUuid, reqString, reqUuid, requireConfirmed } from "../args";
import { McpToolError, type McpTool } from "../tool-types";

/*
 * Dokumentvorlagen (public.document_templates): Claude legt HTML-Vorlagen mit Platzhaltern ab,
 * liest sie, prüft die Werte und hängt das ausgefüllte PDF an einen Mailentwurf
 * (create_mail_draft, template_attachments). Rechte: Rolle in der aktiven Firma (RLS).
 */

const SYNTAX =
  "Placeholders: {{name}} or {{customer.name}} (always HTML-escaped), lists {{#items}}…{{/items}} (inside: {{field}} or {{.}}), {{^items}}…{{/items}} when empty. Plain HTML with inline CSS; images only as data: URIs; no scripts, no external files or links to http resources.";

type TemplateRow = {
  id: string;
  name: string;
  description: string | null;
  html: string;
  placeholders: string[];
  updated_at: string;
};

function textPreview(html: string, max = 3000): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/giu, " ")
    .replace(/<[^>]+>/gu, " ")
    .replace(/&nbsp;/gu, " ")
    .replace(/\s+/gu, " ")
    .trim()
    .slice(0, max);
}

function reqValues(args: Record<string, unknown>): Record<string, unknown> {
  const v = args.values;
  if (v === undefined || v === null) return {};
  if (typeof v !== "object" || Array.isArray(v)) throw new McpToolError("values must be an object (placeholder name → value).");
  if (JSON.stringify(v).length > 500_000) throw new McpToolError("values are too large.");
  return v as Record<string, unknown>;
}

export const listDocumentTemplates: McpTool = {
  name: "list_document_templates",
  title: "List document templates",
  description: "Lists the company's document templates (HTML with placeholders), e.g. a service report or a price overview. Optional search by name.",
  inputSchema: {
    type: "object",
    properties: { query: { type: "string", description: "Part of the name" } },
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true },
  async run(args, ctx) {
    const q = optString(args, "query", 100);
    let query = ctx.supabase
      .from("document_templates")
      .select("id, name, description, placeholders, updated_at")
      .order("name")
      .limit(100);
    if (q) query = query.ilike("name", `%${q.replace(/[%_,()]/gu, " ").trim()}%`);
    const { data, error } = await query;
    if (error) throw new McpToolError(`Templates could not be read: ${error.message}`);
    return { templates: data ?? [], syntax: SYNTAX };
  },
};

export const getDocumentTemplate: McpTool = {
  name: "get_document_template",
  title: "Read a document template",
  description: "Returns a template's HTML and its placeholders.",
  inputSchema: {
    type: "object",
    properties: { template_id: { type: "string" } },
    required: ["template_id"],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true },
  async run(args, ctx) {
    const id = reqUuid(args, "template_id");
    const { data } = await ctx.supabase
      .from("document_templates")
      .select("id, name, description, html, placeholders, updated_at")
      .eq("id", id)
      .maybeSingle();
    if (!data) throw new McpToolError("Template not found in the active company.");
    return { ...(data as TemplateRow), syntax: SYNTAX };
  },
};

export const saveDocumentTemplate: McpTool = {
  name: "save_document_template",
  title: "Save a document template",
  description: [
    "Stores an HTML document template in Simplave so it can be reused (e.g. a service report, price overview, letter).",
    "Without template_id a new template is created; with template_id the existing one is replaced.",
    "Replace customer- or project-specific content with placeholders before saving, and tell the user the template name.",
    SYNTAX,
  ].join(" "),
  inputSchema: {
    type: "object",
    properties: {
      name: { type: "string", description: "Unique name within the company, e.g. 'Leistungsnachweis'" },
      html: { type: "string", description: "Complete HTML document" },
      description: { type: "string", description: "What the template is for and which values it needs" },
      template_id: { type: "string", description: "Replace this existing template" },
    },
    required: ["name", "html"],
    additionalProperties: false,
  },
  audit: true,
  async run(args, ctx) {
    if (!ctx.tenantId) throw new McpToolError("No active company.");
    const name = reqString(args, "name", 200);
    const html = reqString(args, "html", 2_100_000);
    const description = optString(args, "description", 2000);
    const templateId = optUuid(args, "template_id");
    const check = checkTemplateHtml(html);
    if (!check.ok) throw new McpToolError(check.error);

    const row = {
      name,
      html,
      description,
      placeholders: check.placeholders,
      updated_by: ctx.user.id,
      updated_at: new Date().toISOString(),
    };
    const result = templateId
      ? await ctx.supabase.from("document_templates").update(row).eq("id", templateId).select("id, name").maybeSingle()
      : await ctx.supabase
          .from("document_templates")
          .insert({ ...row, tenant_id: ctx.tenantId, created_by: ctx.user.id })
          .select("id, name")
          .maybeSingle();
    if (result.error) {
      if (result.error.code === "23505") {
        throw new McpToolError("A template with this name already exists. Use list_document_templates and pass its template_id to replace it, or choose another name.");
      }
      throw new McpToolError(`The template could not be saved: ${result.error.message}`);
    }
    if (!result.data) throw new McpToolError("Template not found, or the user may not change templates in this company.");
    return {
      status: templateId ? "updated" : "created",
      ...(result.data as { id: string; name: string }),
      placeholders: check.placeholders,
    };
  },
};

export const fillDocumentTemplate: McpTool = {
  name: "fill_document_template",
  title: "Check a filled template",
  description:
    "Fills a template with values without sending anything and returns the placeholders still missing plus a plain-text preview. Use it before attaching the PDF to a mail draft (create_mail_draft, template_attachments).",
  inputSchema: {
    type: "object",
    properties: {
      template_id: { type: "string" },
      values: { type: "object", description: "Placeholder name → value; lists as arrays of objects" },
    },
    required: ["template_id"],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true },
  async run(args, ctx) {
    const id = reqUuid(args, "template_id");
    const values = reqValues(args);
    const { data } = await ctx.supabase.from("document_templates").select("id, name, html").eq("id", id).maybeSingle();
    if (!data) throw new McpToolError("Template not found in the active company.");
    const tpl = data as { id: string; name: string; html: string };
    const filled = renderTemplate(tpl.html, values);
    return { template: tpl.name, missing: filled.missing, preview_text: textPreview(filled.html) };
  },
};

export const deleteDocumentTemplate: McpTool = {
  name: "delete_document_template",
  title: "Delete a document template",
  description: "Deletes a template. Show the user which template will be deleted and call with confirmed: true only after explicit approval.",
  inputSchema: {
    type: "object",
    properties: {
      template_id: { type: "string" },
      confirmed: { type: "boolean", description: "true only after the user explicitly approved deleting this template" },
    },
    required: ["template_id", "confirmed"],
    additionalProperties: false,
  },
  annotations: { destructiveHint: true },
  audit: true,
  async run(args, ctx) {
    const id = reqUuid(args, "template_id");
    requireConfirmed(args, "Deleting a template");
    const { data, error } = await ctx.supabase.from("document_templates").delete().eq("id", id).select("id, name");
    if (error) throw new McpToolError(`The template could not be deleted: ${error.message}`);
    if (!data?.length) throw new McpToolError("Template not found in the active company.");
    return { status: "deleted", ...(data[0] as { id: string; name: string }) };
  },
};

export const TEMPLATE_TOOLS: McpTool[] = [
  listDocumentTemplates,
  getDocumentTemplate,
  saveDocumentTemplate,
  fillDocumentTemplate,
  deleteDocumentTemplate,
];
