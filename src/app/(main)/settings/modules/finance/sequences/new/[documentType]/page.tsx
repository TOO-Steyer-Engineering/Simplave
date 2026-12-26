import { notFound } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRoleForSequences } from "@/lib/permissions/requirePermission";
import { SequenceFormClient } from "@/components/settings/sequences/SequenceFormClient";
import { Routes } from "@/lib/routes";
import { isFinanceSequenceType } from "@/lib/sequences/constants";

export default async function NewFinanceSequenceForTypePage({
  params,
  searchParams,
}: {
  params: Promise<{ documentType: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { error: urlError } = await searchParams;
  const { documentType: raw } = await params;
  const documentType = decodeURIComponent(raw);
  if (!isFinanceSequenceType(documentType)) {
    notFound();
  }

  const supabase = await createClient();
  await requireFinanceRoleForSequences(
    supabase,
    `${Routes.settings.modules.finance.sequences}?error=forbidden`
  );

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

  return (
    <SequenceFormClient
      module="finance"
      mode="create"
      fixedSequenceType={documentType}
      hideResetPolicy={false}
      sites={sites}
      scopeMode={scopeMode}
      urlError={urlError ?? null}
    />
  );
}
