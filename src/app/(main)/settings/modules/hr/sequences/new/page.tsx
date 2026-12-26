import { createClient } from "@/lib/database/server";
import { requireHrCoreManage } from "@/lib/permissions/requirePermission";
import { SequenceFormClient } from "@/components/settings/sequences/SequenceFormClient";
import { Routes } from "@/lib/routes";

export default async function NewHrSequencePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error: urlError } = await searchParams;
  const supabase = await createClient();
  await requireHrCoreManage(supabase, `${Routes.settings.modules.hr.sequences}?error=forbidden`);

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
      module="hr"
      mode="create"
      fixedSequenceType="employee"
      hideResetPolicy
      sites={sites}
      scopeMode={scopeMode}
      urlError={urlError ?? null}
    />
  );
}
