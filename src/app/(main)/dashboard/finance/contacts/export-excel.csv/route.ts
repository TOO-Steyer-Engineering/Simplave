import { createClient } from "@/lib/database/server";
import { requireAnyPermissionOr403 } from "@/lib/permissions/requirePermission";
import { toCsv } from "@/lib/hr/employeeRegistry";

function str(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v);
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const forbidden = await requireAnyPermissionOr403(supabase, [
    "finance.read",
    "finance.write",
    "finance.manage",
  ]);
  if (forbidden) return forbidden;

  const [
    { data: customerContacts, error: customerErr },
    { data: vendorContacts, error: vendorErr },
    { data: freeContacts, error: freeErr },
    { data: customers },
    { data: vendors },
  ] = await Promise.all([
    supabase
      .schema("finance")
      .from("customer_contacts")
      .select("id, contact_number, customer_id, name, email, phone, website, role, is_primary")
      .order("name"),
    supabase
      .schema("finance")
      .from("vendor_contacts")
      .select("id, contact_number, vendor_id, name, email, phone, website, role, is_primary")
      .order("name"),
    supabase
      .schema("finance")
      .from("free_contacts")
      .select("id, contact_number, name, email, phone, website, role, organization, notes")
      .order("name"),
    supabase.schema("finance").from("customers").select("id, name"),
    supabase.schema("finance").from("vendors").select("id, name"),
  ]);

  const error = customerErr ?? vendorErr ?? freeErr;
  if (error) return new Response(error.message, { status: 500 });

  const customerNames = new Map(
    (customers ?? []).map((c) => [c.id as string, c.name as string]),
  );
  const vendorNames = new Map((vendors ?? []).map((v) => [v.id as string, v.name as string]));

  const out: string[][] = [
    [
      "id",
      "contact_number",
      "party_type",
      "party_id",
      "party_name",
      "name",
      "email",
      "phone",
      "website",
      "role",
      "is_primary",
      "organization",
      "notes",
    ],
  ];

  for (const c of customerContacts ?? []) {
    const customerId = c.customer_id as string;
    out.push([
      str(c.id),
      str(c.contact_number),
      "customer",
      customerId,
      str(customerNames.get(customerId) ?? ""),
      str(c.name),
      str(c.email),
      str(c.phone),
      str(c.website),
      str(c.role),
      str(c.is_primary),
      "",
      "",
    ]);
  }

  for (const c of vendorContacts ?? []) {
    const vendorId = c.vendor_id as string;
    out.push([
      str(c.id),
      str(c.contact_number),
      "vendor",
      vendorId,
      str(vendorNames.get(vendorId) ?? ""),
      str(c.name),
      str(c.email),
      str(c.phone),
      str(c.website),
      str(c.role),
      str(c.is_primary),
      "",
      "",
    ]);
  }

  for (const c of freeContacts ?? []) {
    out.push([
      str(c.id),
      str(c.contact_number),
      "free",
      "",
      "",
      str(c.name),
      str(c.email),
      str(c.phone),
      str(c.website),
      str(c.role),
      "false",
      str(c.organization),
      str(c.notes),
    ]);
  }

  const csv = toCsv(out, ";");
  return new Response("\ufeff" + csv + "\n", {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="contacts_export_excel.csv"',
    },
  });
}
