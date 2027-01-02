import "server-only";

import { createInvoiceFromModal } from "@/app/(main)/dashboard/finance/_actions/finance-document-create-modal";
import { markFinanceDocumentSent, prepareFinanceDocumentSend } from "@/app/(main)/dashboard/finance/_actions/finance-document-send";
import { updateDocumentText } from "@/app/(main)/dashboard/finance/_actions/finance-document-texts";
import { duplicateInvoice, updateInvoiceDraftDates } from "@/app/(main)/dashboard/finance/_actions/invoice-duplicate";
import { updateFinanceDocumentSubject } from "@/app/(main)/dashboard/finance/_actions/update-finance-document-subject";
import { addFinanceInvoiceLineItem, deleteFinanceInvoiceLineItem } from "@/lib/finance/finance-document-items.server";
import { financeDocumentMailFiles } from "@/lib/finance/document-mail-files.server";
import { requireMailAccountSend } from "@/lib/mail/account-access.server";
import { createAndQueueMail, type SendRecipient } from "@/lib/mail/send";
import { renderTemplateAttachment, type TemplateAttachmentRef } from "@/lib/templates/html-template-pdf.server";

import { optBool, optDate, optNumber, optString, optUuid, reqArray, reqString, reqUuid, requireConfirmed } from "../args";
import { McpToolError, type McpTool, type McpToolContext } from "../tool-types";

const ITEM_SCHEMA = {
  type: "object",
  properties: {
    description: { type: "string", description: "Line title, e.g. 'Engineering services March 2027'" },
    details: { type: "string", description: "Optional long text under the title" },
    quantity: { type: "number" },
    unit: { type: "string", description: "e.g. h, Std., pcs" },
    unit_price_net: { type: "number", description: "Net price per unit in the invoice currency (e.g. 95.00)" },
  },
  required: ["description", "quantity", "unit_price_net"],
  additionalProperties: false,
};

type ItemInput = { description: string; details: string | null; quantity: number; unit: string | null; unitPriceNet: number };

function parseItems(args: Record<string, unknown>): ItemInput[] {
  return reqArray(args, "items", 100).map((raw, i) => {
    if (!raw || typeof raw !== "object") throw new McpToolError(`items[${i}] must be an object`);
    const item = raw as Record<string, unknown>;
    const quantity = optNumber(item, "quantity");
    const price = optNumber(item, "unit_price_net");
    if (quantity === null || price === null) throw new McpToolError(`items[${i}] needs quantity and unit_price_net`);
    return {
      description: reqString(item, "description", 500),
      details: optString(item, "details", 4000),
      quantity,
      unit: optString(item, "unit", 30),
      unitPriceNet: price,
    };
  });
}

async function loadDraft(ctx: McpToolContext, invoiceId: string) {
  const { data } = await ctx.supabase
    .schema("finance")
    .from("invoices")
    .select("id, status, invoice_number, customer_id")
    .eq("id", invoiceId)
    .maybeSingle();
  if (!data) throw new McpToolError("Invoice not found.");
  return data as { id: string; status: string; invoice_number: string | null; customer_id: string | null };
}

async function replaceItems(ctx: McpToolContext, invoiceId: string, items: ItemInput[]) {
  const { data: existing } = await ctx.supabase
    .schema("finance")
    .from("invoice_items")
    .select("id")
    .eq("invoice_id", invoiceId);
  for (const row of existing ?? []) {
    const res = await deleteFinanceInvoiceLineItem(invoiceId, String(row.id));
    if (!res.ok) throw new McpToolError(`Existing line could not be removed (${res.error}).`);
  }
  for (const item of items) {
    const res = await addFinanceInvoiceLineItem(invoiceId, item);
    if (!res.ok) throw new McpToolError(`Line "${item.description}" could not be added (${res.error}).`);
  }
}

async function draftSummary(ctx: McpToolContext, invoiceId: string) {
  const { data: inv } = await ctx.supabase
    .schema("finance")
    .from("invoices")
    .select("id, invoice_number, status, invoice_date, due_date, subject, currency_code, total_net_minor, total_gross_minor")
    .eq("id", invoiceId)
    .maybeSingle();
  const r = (inv ?? {}) as Record<string, unknown>;
  const m = (v: unknown) => (typeof v === "number" ? v / 100 : null);
  return {
    invoice_id: invoiceId,
    invoice_number: r.invoice_number ?? null,
    status: r.status ?? null,
    invoice_date: r.invoice_date ?? null,
    due_date: r.due_date ?? null,
    subject: r.subject ?? null,
    currency: r.currency_code ?? null,
    total_net: m(r.total_net_minor),
    total_gross: m(r.total_gross_minor),
    open_in_simplave: `/dashboard/finance/finance-core-invoices/${invoiceId}`,
  };
}

async function applyHeader(ctx: McpToolContext, invoiceId: string, args: Record<string, unknown>) {
  const subject = optString(args, "subject", 300);
  if (subject !== null) {
    const res = await updateFinanceDocumentSubject({ kind: "invoice", id: invoiceId, subject });
    if (!res.ok) throw new McpToolError(`Subject could not be saved (${res.error}).`);
  }
  const invoiceDate = optDate(args, "invoice_date");
  const dueDate = optDate(args, "due_date");
  if (invoiceDate || dueDate) {
    const res = await updateInvoiceDraftDates({ invoiceId, invoiceDate: invoiceDate ?? undefined, dueDate: dueDate ?? undefined });
    if (!res.ok) throw new McpToolError(`Dates could not be saved (${res.error}).`);
  }
  for (const [key, part] of [
    ["intro_text", "intro"],
    ["closing_text", "closing"],
  ] as const) {
    const text = optString(args, key, 8000);
    if (text !== null) {
      const res = await updateDocumentText("invoice", invoiceId, part, text);
      if (!res.ok) throw new McpToolError(`${key} could not be saved.`);
    }
  }
}

export const createInvoiceDraft: McpTool = {
  name: "create_invoice_draft",
  title: "Create invoice draft",
  description: [
    "Creates an invoice DRAFT in Simplave. Nothing is sent or issued.",
    "For recurring invoices pass copy_from_invoice_id (e.g. last month's invoice of the customer): texts, currency, tax profile and payment term are copied, invoice date becomes today.",
    "If items are given they replace the copied lines; otherwise the copied lines stay.",
    "Take hours from get_timesheet and prices from the previous invoice; never guess prices.",
    "Note: the invoice number is reserved when the draft is created.",
  ].join(" "),
  inputSchema: {
    type: "object",
    properties: {
      customer_id: { type: "string", description: "Required unless copy_from_invoice_id is given" },
      copy_from_invoice_id: { type: "string", description: "Invoice to use as template" },
      subject: { type: "string" },
      invoice_date: { type: "string", description: "YYYY-MM-DD, default today" },
      due_date: { type: "string", description: "YYYY-MM-DD" },
      intro_text: { type: "string" },
      closing_text: { type: "string" },
      items: { type: "array", items: ITEM_SCHEMA },
    },
    additionalProperties: false,
  },
  annotations: { readOnlyHint: false, destructiveHint: false },
  audit: true,
  async run(args, ctx) {
    const copyFrom = optUuid(args, "copy_from_invoice_id");
    const customerId = optUuid(args, "customer_id");
    const items = Array.isArray(args.items) && args.items.length > 0 ? parseItems(args) : null;
    let invoiceId: string;
    if (copyFrom) {
      const src = await loadDraft(ctx, copyFrom);
      if (customerId && src.customer_id !== customerId) throw new McpToolError("The template invoice belongs to another customer.");
      const res = await duplicateInvoice(copyFrom);
      if (!res.ok) throw new McpToolError(`Draft could not be created (${res.error}).`);
      invoiceId = res.invoiceId;
    } else {
      if (!customerId) throw new McpToolError("customer_id or copy_from_invoice_id is required.");
      if (!items) throw new McpToolError("items are required when no template invoice is given.");
      const res = await createInvoiceFromModal({ customer_id: customerId, subject: optString(args, "subject", 300) });
      if (!res.ok) throw new McpToolError(`Draft could not be created (${res.error}).`);
      invoiceId = res.id;
    }
    if (items) await replaceItems(ctx, invoiceId, items);
    await applyHeader(ctx, invoiceId, args);
    return draftSummary(ctx, invoiceId);
  },
};

export const updateInvoiceDraft: McpTool = {
  name: "update_invoice_draft",
  title: "Change invoice draft",
  description:
    "Changes a DRAFT invoice: subject, dates, intro/closing text and, if items are given, replaces all lines. Issued invoices cannot be changed.",
  inputSchema: {
    type: "object",
    properties: {
      invoice_id: { type: "string" },
      subject: { type: "string" },
      invoice_date: { type: "string" },
      due_date: { type: "string" },
      intro_text: { type: "string" },
      closing_text: { type: "string" },
      items: { type: "array", items: ITEM_SCHEMA },
    },
    required: ["invoice_id"],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
  audit: true,
  async run(args, ctx) {
    const invoiceId = reqUuid(args, "invoice_id");
    const inv = await loadDraft(ctx, invoiceId);
    if (inv.status !== "draft") throw new McpToolError("Only draft invoices can be changed.");
    if (Array.isArray(args.items) && args.items.length > 0) await replaceItems(ctx, invoiceId, parseItems(args));
    await applyHeader(ctx, invoiceId, args);
    return draftSummary(ctx, invoiceId);
  },
};

export const prepareInvoiceMail: McpTool = {
  name: "prepare_invoice_mail",
  title: "Suggested invoice mail",
  description:
    "Returns the suggested recipient, subject and text for sending an invoice (from the company's mail templates, in the customer's language) and the mailboxes the user may send from. Read only.",
  inputSchema: {
    type: "object",
    properties: { invoice_id: { type: "string" } },
    required: ["invoice_id"],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true },
  async run(args) {
    const invoiceId = reqUuid(args, "invoice_id");
    const res = await prepareFinanceDocumentSend("invoice", invoiceId);
    if (!res.ok) throw new McpToolError("Mail suggestion not available for this invoice.");
    return {
      to: res.to,
      subject: res.subject,
      body_text: res.bodyText,
      attachment_name: res.fileName,
      language: res.locale,
      mailboxes: res.accounts,
    };
  },
};

function parseRecipients(args: Record<string, unknown>, key: string, required: boolean): SendRecipient[] {
  const raw = args[key];
  if (raw === undefined || raw === null) {
    if (required) throw new McpToolError(`${key} is required`);
    return [];
  }
  const list = Array.isArray(raw) ? raw : [raw];
  if (list.length > 20) throw new McpToolError(`${key} has too many recipients`);
  return list.map((v, i) => {
    if (typeof v !== "string" || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/u.test(v.trim())) {
      throw new McpToolError(`${key}[${i}] is not a valid e-mail address`);
    }
    return { address: v.trim() };
  });
}

function parseTemplateAttachments(args: Record<string, unknown>): TemplateAttachmentRef[] {
  const raw = args.template_attachments;
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw) || raw.length > 5) throw new McpToolError("template_attachments must be a list of at most 5 entries.");
  return raw.map((item, i) => {
    if (!item || typeof item !== "object") throw new McpToolError(`template_attachments[${i}] must be an object.`);
    const entry = item as Record<string, unknown>;
    const values = entry.values;
    if (values !== undefined && (typeof values !== "object" || values === null || Array.isArray(values))) {
      throw new McpToolError(`template_attachments[${i}].values must be an object.`);
    }
    return {
      template_id: reqUuid(entry, "template_id"),
      values: (values as Record<string, unknown> | undefined) ?? {},
      file_name: optString(entry, "file_name", 120) ?? undefined,
    };
  });
}

export const createMailDraft: McpTool = {
  name: "create_mail_draft",
  title: "Create mail draft",
  description: [
    "Creates a mail DRAFT in Simplave (not sent). Optionally attaches an invoice as PDF (invoice_id) and filled document templates as PDF (template_attachments; check values with fill_document_template first), and also places the draft in the real mailbox's Drafts folder (save_to_mailbox, default true) so the user can review it in Outlook or on the phone.",
    "Create it after the invoice is final; the PDF is rendered now.",
    "Use prepare_invoice_mail for the usual text and the mailbox id.",
  ].join(" "),
  inputSchema: {
    type: "object",
    properties: {
      mailbox_id: { type: "string", description: "Mailbox id from prepare_invoice_mail" },
      to: { type: "array", items: { type: "string" } },
      cc: { type: "array", items: { type: "string" } },
      subject: { type: "string" },
      body_text: { type: "string" },
      invoice_id: { type: "string", description: "Attach this invoice as PDF" },
      template_attachments: {
        type: "array",
        maxItems: 5,
        description: "Document templates to fill and attach as PDF",
        items: {
          type: "object",
          properties: {
            template_id: { type: "string" },
            values: { type: "object", description: "Placeholder name → value; lists as arrays of objects" },
            file_name: { type: "string", description: "e.g. Leistungsnachweis_2027-01.pdf" },
          },
          required: ["template_id"],
          additionalProperties: false,
        },
      },
      save_to_mailbox: { type: "boolean" },
    },
    required: ["mailbox_id", "to", "subject", "body_text"],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: false, destructiveHint: false },
  audit: true,
  async run(args, ctx) {
    const accountId = reqUuid(args, "mailbox_id");
    const to = parseRecipients(args, "to", true);
    const cc = parseRecipients(args, "cc", false);
    const subject = reqString(args, "subject", 500);
    const bodyText = reqString(args, "body_text", 50_000);
    const invoiceId = optUuid(args, "invoice_id");
    const saveToMailbox = optBool(args, "save_to_mailbox") ?? true;

    const role = await requireMailAccountSend(ctx.supabase, accountId);
    if (role instanceof Response) throw new McpToolError("The user may not send from this mailbox.");

    const templateRefs = parseTemplateAttachments(args);

    const files = invoiceId ? await financeDocumentMailFiles(ctx.supabase, [{ kind: "invoice", id: invoiceId }]) : [];
    if (files instanceof Response) throw new McpToolError("The invoice PDF could not be attached.");
    const templateFiles: { file_name: string; format: "pdf" | "html"; missing: string[] }[] = [];
    for (const ref of templateRefs) {
      let rendered;
      try {
        rendered = await renderTemplateAttachment(ctx.supabase, ref);
      } catch (e) {
        throw new McpToolError(`Template ${ref.template_id}: ${e instanceof Error ? e.message : "could not be rendered"}`);
      }
      files.push(rendered.file);
      templateFiles.push({ file_name: rendered.file.filename, format: rendered.format, missing: rendered.missing });
    }

    let messageId: string;
    try {
      ({ messageId } = await createAndQueueMail(ctx.supabase, { accountId, to, cc, subject, bodyText, draftOnly: true }, files));
    } catch {
      throw new McpToolError("The draft could not be created.");
    }

    let mailbox: "queued" | "skipped" | "failed" = "skipped";
    if (saveToMailbox) {
      const { error } = await ctx.supabase.schema("mail").rpc("queue_save_draft", { p_message_id: messageId });
      mailbox = error ? "failed" : "queued";
    }
    return {
      message_id: messageId,
      status: "draft",
      attached_invoice_id: invoiceId,
      ...(templateFiles.length
        ? {
            attached_templates: templateFiles,
            ...(templateFiles.some((f) => f.format === "html")
              ? { note: "The PDF service is not available; the filled template was attached as an HTML file." }
              : {}),
          }
        : {}),
      saved_to_mailbox: mailbox,
      open_in_simplave: "/dashboard/mail",
    };
  },
};

export const issueInvoice: McpTool = {
  name: "issue_invoice",
  title: "Issue invoice (irreversible)",
  description: [
    "Issues a draft invoice: it becomes open/sent and can no longer be changed (corrections only by credit note).",
    "Use this when the invoice is sent outside Simplave or before mailing it. send_mail with invoice_id issues it automatically.",
    "IRREVERSIBLE: show the user invoice number, customer and total, get explicit approval, then call with confirmed: true.",
  ].join(" "),
  inputSchema: {
    type: "object",
    properties: {
      invoice_id: { type: "string" },
      confirmed: { type: "boolean", description: "true only after the user explicitly approved in the chat" },
    },
    required: ["invoice_id", "confirmed"],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true },
  audit: true,
  async run(args, ctx) {
    const invoiceId = reqUuid(args, "invoice_id");
    requireConfirmed(args, "Issuing an invoice");
    const inv = await loadDraft(ctx, invoiceId);
    if (inv.status !== "draft") return { ...(await draftSummary(ctx, invoiceId)), note: "Invoice was already issued." };
    const res = await markFinanceDocumentSent("invoice", invoiceId);
    if (!res.ok) {
      throw new McpToolError(
        res.error === "financeMail.send.invoiceEmpty" ? "The invoice has no lines." : "The invoice could not be issued.",
      );
    }
    return draftSummary(ctx, invoiceId);
  },
};

export const sendMail: McpTool = {
  name: "send_mail",
  title: "Send mail draft (irreversible)",
  description: [
    "Sends a mail draft created with create_mail_draft.",
    "If invoice_id is given, that invoice is issued after the mail is queued (as when sending from Simplave).",
    "IRREVERSIBLE: show the user recipients, subject and attachment, get explicit approval, then call with confirmed: true.",
  ].join(" "),
  inputSchema: {
    type: "object",
    properties: {
      message_id: { type: "string" },
      invoice_id: { type: "string", description: "Invoice attached to this mail; it is issued after sending" },
      confirmed: { type: "boolean", description: "true only after the user explicitly approved in the chat" },
    },
    required: ["message_id", "confirmed"],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: false, destructiveHint: true },
  audit: true,
  async run(args, ctx) {
    const messageId = reqUuid(args, "message_id");
    const invoiceId = optUuid(args, "invoice_id");
    requireConfirmed(args, "Sending a mail");
    const { data: message } = await ctx.supabase
      .schema("mail")
      .from("email_messages")
      .select("id, account_id, is_draft")
      .eq("id", messageId)
      .maybeSingle();
    if (!message) throw new McpToolError("Draft not found.");
    if ((message as { is_draft: boolean }).is_draft !== true) throw new McpToolError("This mail is not a draft (already sent?).");
    const role = await requireMailAccountSend(ctx.supabase, String((message as { account_id: string }).account_id));
    if (role instanceof Response) throw new McpToolError("The user may not send from this mailbox.");

    const { error } = await ctx.supabase.schema("mail").rpc("queue_send", { p_message_id: messageId });
    if (error) throw new McpToolError(`The mail could not be queued (${error.message}).`);

    let invoice: unknown = null;
    if (invoiceId) {
      const res = await markFinanceDocumentSent("invoice", invoiceId);
      invoice = res.ok ? await draftSummary(ctx, invoiceId) : { invoice_id: invoiceId, error: "could not be issued" };
    }
    return { message_id: messageId, status: "queued", invoice };
  },
};

export const WRITE_TOOLS: McpTool[] = [
  createInvoiceDraft,
  updateInvoiceDraft,
  prepareInvoiceMail,
  createMailDraft,
  issueInvoice,
  sendMail,
];
