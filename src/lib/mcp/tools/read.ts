import "server-only";

import { readTimesheetMonthAction } from "@/app/(main)/dashboard/self-service/timetracking/actions";
import { getCurrentUserRoles } from "@/lib/server/request-context";
import { listMyTenants, switchActiveTenant } from "@/lib/setup/tenant-membership.server";
import { createServiceRoleClient } from "@/lib/database/server";

import { clampLimit, optString, optUuid, reqInt, reqUuid } from "../args";
import { McpToolError, type McpTool, type McpToolContext } from "../tool-types";

const minor = (v: unknown) => (typeof v === "number" ? Math.round(v) / 100 : null);

async function ownEmployeeId(ctx: McpToolContext): Promise<string | null> {
  if (!ctx.tenantId) return null;
  const { data } = await ctx.supabase
    .from("hr_core_employees")
    .select("id")
    .eq("user_id", ctx.user.id)
    .eq("tenant_id", ctx.tenantId)
    .maybeSingle();
  return (data as { id: string } | null)?.id ?? null;
}

function ilikePattern(q: string): string {
  return `%${q.replace(/[%_,()]/gu, " ").trim()}%`;
}

export const whoami: McpTool = {
  name: "whoami",
  title: "Who am I",
  description:
    "Shows the signed-in Simplave user, the active company and all companies the user belongs to (with whether Claude is enabled there). Call this first.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  annotations: { readOnlyHint: true },
  allowWhenDisabled: true,
  async run(_args, ctx) {
    const tenants = await listMyTenants(ctx.supabase);
    const service = await createServiceRoleClient();
    const { data: settings } = await service
      .from("tenant_settings")
      .select("tenant_id, mcp_enabled")
      .in("tenant_id", tenants.map((t) => t.tenantId));
    const enabled = new Set(
      ((settings ?? []) as { tenant_id: string; mcp_enabled: boolean }[]).filter((s) => s.mcp_enabled).map((s) => s.tenant_id),
    );
    const employeeId = await ownEmployeeId(ctx);
    const { data: profile } = await ctx.supabase.from("profiles").select("display_name").eq("id", ctx.user.id).maybeSingle();
    return {
      user: { id: ctx.user.id, email: ctx.user.email ?? null, name: (profile as { display_name?: string } | null)?.display_name ?? null },
      employee_id: employeeId,
      roles: await getCurrentUserRoles(),
      active_company_id: ctx.tenantId,
      companies: tenants.map((t) => ({
        id: t.tenantId,
        name: t.tenantName,
        active: t.tenantId === ctx.tenantId,
        claude_enabled: enabled.has(t.tenantId),
      })),
      today: new Date().toISOString().slice(0, 10),
    };
  },
};

export const switchCompany: McpTool = {
  name: "switch_company",
  title: "Switch company",
  description:
    "Switches the user's active company (same as the company switcher in Simplave; it also changes the company shown in the user's browser). Use the id from whoami.",
  inputSchema: {
    type: "object",
    properties: { company_id: { type: "string", description: "Company id from whoami" } },
    required: ["company_id"],
    additionalProperties: false,
  },
  annotations: { idempotentHint: true },
  allowWhenDisabled: true,
  audit: true,
  async run(args, ctx) {
    const companyId = reqUuid(args, "company_id");
    try {
      await switchActiveTenant(companyId, ctx.supabase);
    } catch {
      throw new McpToolError("The user is not a member of this company.");
    }
    return { company: companyId, status: "switched" };
  },
};

export const searchCustomers: McpTool = {
  name: "search_customers",
  title: "Search customers",
  description: "Finds customers of the active company by name, number or e-mail. Without query: the most recent customers.",
  inputSchema: {
    type: "object",
    properties: {
      query: { type: "string", description: "Part of the name, customer number or e-mail" },
      limit: { type: "integer", minimum: 1, maximum: 100 },
    },
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true },
  async run(args, ctx) {
    const q = optString(args, "query", 100);
    let query = ctx.supabase
      .schema("finance")
      .from("customers")
      .select("id, customer_number, name, legal_name, email, invoice_email, status, default_language_code, default_currency_code")
      .eq("tenant_id", ctx.tenantId)
      .order("name")
      .limit(clampLimit(args));
    if (q) {
      const p = ilikePattern(q);
      query = query.or(`name.ilike.${p},legal_name.ilike.${p},customer_number.ilike.${p},email.ilike.${p}`);
    }
    const { data, error } = await query;
    if (error) throw new McpToolError("Customers could not be loaded (missing permission?).");
    return { customers: data ?? [] };
  },
};

export const getCustomer: McpTool = {
  name: "get_customer",
  title: "Customer details",
  description: "Customer master data with contacts (names, e-mails, roles) and the latest invoices.",
  inputSchema: {
    type: "object",
    properties: { customer_id: { type: "string" } },
    required: ["customer_id"],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true },
  async run(args, ctx) {
    const id = reqUuid(args, "customer_id");
    const fin = ctx.supabase.schema("finance");
    const { data: customer } = await fin
      .from("customers")
      .select("id, customer_number, name, legal_name, email, invoice_email, phone, payment_terms, vat_id, default_language_code, default_currency_code, notes")
      .eq("id", id)
      .maybeSingle();
    if (!customer) throw new McpToolError("Customer not found.");
    const [{ data: contacts }, { data: invoices }] = await Promise.all([
      fin.from("customer_contacts").select("id, name, first_name, last_name, email, phone, role, is_primary").eq("customer_id", id).order("is_primary", { ascending: false }),
      fin.from("invoices").select("id, invoice_number, status, invoice_date, subject, total_gross_minor, currency_code").eq("customer_id", id).order("invoice_date", { ascending: false }).limit(5),
    ]);
    return {
      customer,
      contacts: contacts ?? [],
      latest_invoices: (invoices ?? []).map((i) => ({ ...i, total_gross: minor(i.total_gross_minor), total_gross_minor: undefined })),
    };
  },
};

export const listEmployees: McpTool = {
  name: "list_employees",
  title: "Employees",
  description: "Employees of the active company (id, name, e-mail, job title). Use the id for get_timesheet.",
  inputSchema: {
    type: "object",
    properties: { query: { type: "string", description: "Part of first or last name" }, limit: { type: "integer", minimum: 1, maximum: 200 } },
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true },
  async run(args, ctx) {
    const q = optString(args, "query", 100);
    let query = ctx.supabase
      .from("hr_core_employees")
      .select("id, first_name, last_name, work_email, job_title, status, is_active")
      .eq("tenant_id", ctx.tenantId)
      .order("last_name")
      .limit(clampLimit(args, 50, 200));
    if (q) {
      const p = ilikePattern(q);
      query = query.or(`first_name.ilike.${p},last_name.ilike.${p},work_email.ilike.${p}`);
    }
    const { data, error } = await query;
    if (error) throw new McpToolError("Employees could not be loaded (missing permission?).");
    return { employees: data ?? [] };
  },
};

export const getTimesheet: McpTool = {
  name: "get_timesheet",
  title: "Timesheet of a month",
  description:
    "Time entries of one employee for one month, grouped by customer and project with hour totals, plus which timesheets were signed (per customer scope). Without employee_id: the signed-in user's own timesheet; other employees need HR rights. Each entry has a session_id for update_time_entry/delete_time_entry.",
  inputSchema: {
    type: "object",
    properties: {
      employee_id: { type: "string", description: "Default: the signed-in user" },
      year: { type: "integer", minimum: 2000, maximum: 2100 },
      month: { type: "integer", minimum: 1, maximum: 12 },
      customer_id: { type: "string", description: "Only entries for this customer" },
      time_zone: {
        type: "string",
        description:
          "IANA time zone for start/end (e.g. Europe/Berlin). Use the user's own time zone if you know it; times are entered in the user's local time. Without it start/end are UTC.",
      },
    },
    required: ["year", "month"],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true },
  async run(args, ctx) {
    const employeeId = optUuid(args, "employee_id") ?? (await ownEmployeeId(ctx));
    if (!employeeId) throw new McpToolError("The user has no employee profile in the active company; pass employee_id.");
    const year = reqInt(args, "year", 2000, 2100);
    const month = reqInt(args, "month", 1, 12);
    const customerFilter = optUuid(args, "customer_id");
    const requestedZone = optString(args, "time_zone", 64);
    const res = await readTimesheetMonthAction({ employeeId, periodYear: year, periodMonth: month });
    if (!res.ok) throw new McpToolError(`Timesheet not available (${res.code}).`);

    const totals = new Map<string, { customer_id: string; customer: string; projects: Map<string, { project: string; hours: number; days: Set<string> }> }>();
    const entries: unknown[] = [];
    // Uhrzeiten werden in der Ortszeit des Nutzers eingetragen (Browser). Ohne bekannte Zone
    // liefern wir UTC und sagen das dazu, statt eine falsche Zone zu raten.
    let zone = "UTC";
    if (requestedZone) {
      try {
        new Intl.DateTimeFormat("en", { timeZone: requestedZone });
        zone = requestedZone;
      } catch {
        throw new McpToolError(`Unknown time zone: ${requestedZone}`);
      }
    }
    const clock = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zone });
    const localTime = (iso: string | null | undefined) => (iso ? clock.format(new Date(iso)) : null);
    for (const day of res.groups) {
      for (const c of day.customers) {
        if (customerFilter && c.customerId !== customerFilter) continue;
        const key = c.customerId;
        if (!totals.has(key)) totals.set(key, { customer_id: c.customerId, customer: c.isInternal ? "Internal" : c.customerName, projects: new Map() });
        const t = totals.get(key)!;
        for (const p of c.projects) {
          const pk = p.projectId ?? "-";
          if (!t.projects.has(pk)) t.projects.set(pk, { project: p.projectLabel, hours: 0, days: new Set() });
          const pt = t.projects.get(pk)!;
          for (const l of p.lines) {
            if (!l.running) pt.hours += l.netHours;
            pt.days.add(day.workDate);
            entries.push({
              session_id: l.sessionId,
              recorded: l.origin === "manual" ? "manual" : "punch clock",
              date: day.workDate,
              customer: t.customer,
              project: p.projectLabel,
              start: localTime(l.startedAt),
              end: localTime(l.endedAt),
              break_minutes: l.breakMinutes,
              hours: l.running ? null : l.netHours,
              note: l.note,
            });
          }
        }
      }
    }
    const round = (n: number) => Math.round(n * 100) / 100;
    const summary = [...totals.values()].map((t) => {
      const projects = [...t.projects.entries()].map(([id, p]) => ({ project_id: id === "-" ? null : id, project: p.project, hours: round(p.hours), days: p.days.size }));
      return { customer_id: t.customer_id, customer: t.customer, hours: round(projects.reduce((s, p) => s + p.hours, 0)), projects };
    });
    return {
      employee: res.employeeName,
      time_zone: zone,
      company_time_zone: res.timeZone,
      period: `${year}-${String(month).padStart(2, "0")}`,
      total_hours: round(summary.reduce((s, c) => s + c.hours, 0)),
      by_customer: summary,
      signed_timesheets: res.signed.map((s) => ({
        scope: s.scopeKey === "__month__" ? "whole_month" : s.scopeKey,
        version: s.version,
        signed_at: s.createdAt,
        method: s.signingMethod,
      })),
      entries,
    };
  },
};

export const listInvoices: McpTool = {
  name: "list_invoices",
  title: "Invoices",
  description: "Invoices of the active company, newest first. Filter by customer and status (draft, sent, paid, cancelled, ...).",
  inputSchema: {
    type: "object",
    properties: {
      customer_id: { type: "string" },
      status: { type: "string" },
      limit: { type: "integer", minimum: 1, maximum: 100 },
    },
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true },
  async run(args, ctx) {
    const customerId = optUuid(args, "customer_id");
    const status = optString(args, "status", 30);
    let query = ctx.supabase
      .schema("finance")
      .from("invoices")
      .select("id, invoice_number, customer_id, status, invoice_date, due_date, subject, currency_code, total_net_minor, total_gross_minor, sent_at")
      .eq("tenant_id", ctx.tenantId)
      .order("invoice_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(clampLimit(args));
    if (customerId) query = query.eq("customer_id", customerId);
    if (status) query = query.eq("status", status);
    const { data, error } = await query;
    if (error) throw new McpToolError("Invoices could not be loaded (missing permission?).");
    const rows = data ?? [];
    const ids = [...new Set(rows.map((r) => r.customer_id).filter(Boolean))] as string[];
    const { data: customers } = ids.length
      ? await ctx.supabase.schema("finance").from("customers").select("id, name").in("id", ids)
      : { data: [] };
    const names = new Map((customers ?? []).map((c) => [c.id as string, c.name as string]));
    return {
      invoices: rows.map((r) => ({
        id: r.id,
        invoice_number: r.invoice_number,
        customer_id: r.customer_id,
        customer: names.get(r.customer_id as string) ?? null,
        status: r.status,
        invoice_date: r.invoice_date,
        due_date: r.due_date,
        subject: r.subject,
        currency: r.currency_code,
        total_net: minor(r.total_net_minor),
        total_gross: minor(r.total_gross_minor),
        sent_at: r.sent_at,
      })),
    };
  },
};

export const getInvoice: McpTool = {
  name: "get_invoice",
  title: "Invoice details",
  description: "One invoice with all line items (description, quantity, unit, net unit price, tax rate) and totals.",
  inputSchema: {
    type: "object",
    properties: { invoice_id: { type: "string" } },
    required: ["invoice_id"],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true },
  async run(args, ctx) {
    const id = reqUuid(args, "invoice_id");
    const fin = ctx.supabase.schema("finance");
    const { data: inv } = await fin.from("invoices").select("*").eq("id", id).maybeSingle();
    if (!inv) throw new McpToolError("Invoice not found.");
    const { data: items } = await fin
      .from("invoice_items")
      .select("id, position, line_type, title, description, details, quantity, unit, unit_price_minor, total_net_minor, tax_rate_bps")
      .eq("invoice_id", id)
      .order("position");
    const i = inv as Record<string, unknown>;
    return {
      id: i.id,
      invoice_number: i.invoice_number,
      status: i.status,
      customer_id: i.customer_id,
      invoice_date: i.invoice_date,
      due_date: i.due_date,
      subject: i.subject,
      intro_text: i.intro_text ?? null,
      closing_text: i.closing_text ?? null,
      currency: i.currency_code,
      total_net: minor(i.total_net_minor),
      total_tax: minor(i.total_tax_minor),
      total_gross: minor(i.total_gross_minor),
      sent_at: i.sent_at,
      items: (items ?? []).map((it) => ({
        id: it.id,
        position: it.position,
        type: it.line_type ?? "item",
        description: it.description ?? it.title,
        details: it.details ?? null,
        quantity: it.quantity,
        unit: it.unit,
        unit_price_net: minor(it.unit_price_minor),
        total_net: minor(it.total_net_minor),
        tax_rate_percent: typeof it.tax_rate_bps === "number" ? it.tax_rate_bps / 100 : null,
      })),
    };
  },
};

export const listProjects: McpTool = {
  name: "list_projects",
  title: "Projects",
  description: "Projects of the active company, optionally for one customer or matching a name.",
  inputSchema: {
    type: "object",
    properties: {
      customer_id: { type: "string" },
      query: { type: "string" },
      include_inactive: { type: "boolean" },
      limit: { type: "integer", minimum: 1, maximum: 100 },
    },
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true },
  async run(args, ctx) {
    const customerId = optUuid(args, "customer_id");
    const q = optString(args, "query", 100);
    let query = ctx.supabase
      .from("projects")
      .select("id, code, name, status, is_active, customer_name, finance_customer_id, budget_hours, start_date, end_date")
      .eq("tenant_id", ctx.tenantId)
      .eq("is_system", false)
      .order("name")
      .limit(clampLimit(args));
    if (customerId) query = query.eq("finance_customer_id", customerId);
    if (args.include_inactive !== true) query = query.eq("is_active", true);
    if (q) {
      const p = ilikePattern(q);
      query = query.or(`name.ilike.${p},code.ilike.${p}`);
    }
    const { data, error } = await query;
    if (error) throw new McpToolError("Projects could not be loaded (missing permission?).");
    return { projects: data ?? [] };
  },
};

export const READ_TOOLS: McpTool[] = [
  whoami,
  switchCompany,
  searchCustomers,
  getCustomer,
  listEmployees,
  getTimesheet,
  listInvoices,
  getInvoice,
  listProjects,
];
