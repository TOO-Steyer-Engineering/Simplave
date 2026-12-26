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

  const { data, error } = await supabase
    .schema("finance")
    .from("vendors")
    .select(
      "id,vendor_number,name,legal_name,status,vat_id,tax_number,default_currency_code,bank_iban,bank_bic,bank_account_holder,payment_terms,created_at",
    )
    .order("name");

  if (error) return new Response(error.message, { status: 500 });

  const rows = (data ?? []) as Array<{
    id: string;
    vendor_number: string | null;
    name: string;
    legal_name: string | null;
    status: string;
    vat_id: string | null;
    tax_number: string | null;
    default_currency_code: string | null;
    bank_iban: string | null;
    bank_bic: string | null;
    bank_account_holder: string | null;
    payment_terms: string | null;
    created_at: string;
  }>;

  const out: string[][] = [
    [
      "id",
      "vendor_number",
      "name",
      "legal_name",
      "status",
      "vat_id",
      "tax_number",
      "default_currency_code",
      "bank_iban",
      "bank_bic",
      "bank_account_holder",
      "payment_terms",
      "created_at",
    ],
  ];

  for (const r of rows) {
    out.push([
      str(r.id),
      str(r.vendor_number),
      str(r.name),
      str(r.legal_name),
      str(r.status),
      str(r.vat_id),
      str(r.tax_number),
      str(r.default_currency_code),
      str(r.bank_iban),
      str(r.bank_bic),
      str(r.bank_account_holder),
      str(r.payment_terms),
      str(r.created_at),
    ]);
  }

  const csv = toCsv(out, ";");
  return new Response("\ufeff" + csv + "\n", {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="vendors_export_excel.csv"',
    },
  });
}
