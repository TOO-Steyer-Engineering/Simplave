import { notFound } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRoleForSequences } from "@/lib/permissions/requirePermission";
import { SequenceFormClient, type SequenceFormInitial } from "@/components/settings/sequences/SequenceFormClient";
import { Routes } from "@/lib/routes";
import { isTypeAllowedForModule } from "@/lib/sequences/constants";

export default async function EditFinanceSequencePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { error: urlError } = await searchParams;
  const { id } = await params;
  const supabase = await createClient();
  await requireFinanceRoleForSequences(
    supabase,
    `${Routes.settings.modules.finance.sequences}?error=forbidden`
  );

  const { data: row, error } = await supabase
    .schema("core")
    .from("number_sequences")
    .select(
      "id, type, name, description, format_prefix, format_infix, padding, reset_policy, next_value, year, is_active, site_id, counter_scope"
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !row || !isTypeAllowedForModule("finance", row.type as string)) {
    notFound();
  }

  const { data: scopeData } = await supabase
    .schema("core")
    .from("number_sequence_scopes")
    .select("mode")
    .maybeSingle();
  const scopeMode = (scopeData as { mode: string } | null)?.mode ?? null;

  let sites: { id: string; label: string }[] = [];
  if (scopeMode === "per_site") {
    const { data } = await supabase
      .schema("core")
      .from("sites")
      .select("id, name, code")
      .order("name");
    sites = (data ?? []).map((s) => ({
      id: s.id as string,
      label: [s.name, s.code].filter(Boolean).join(" · ") || (s.id as string),
    }));
  }

  const initial: SequenceFormInitial = {
    id: row.id as string,
    type: row.type as string,
    name: row.name as string,
    description: (row.description as string | null) ?? null,
    format_prefix: (row.format_prefix as string | null) ?? null,
    format_infix: (row.format_infix as string | null) ?? null,
    padding: row.padding as number,
    reset_policy: row.reset_policy as string,
    next_value: row.next_value as number,
    year: (row.year as number | null) ?? null,
    is_active: row.is_active as boolean,
    site_id: (row.site_id as string | null) ?? null,
  };

  const seqType = initial.type;

  return (
    <SequenceFormClient
      module="finance"
      mode="edit"
      fixedSequenceType={seqType}
      hideResetPolicy={false}
      initial={initial}
      sites={sites}
      scopeMode={scopeMode}
      urlError={urlError ?? null}
    />
  );
}
