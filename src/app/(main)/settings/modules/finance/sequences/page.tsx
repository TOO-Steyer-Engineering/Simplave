import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
import {
  buildFinanceSequencesViewById,
} from "@/lib/sequences/sequence-form-types";
import { FinanceSequencesClient } from "@/components/settings/sequences/FinanceSequencesClient";
import { FINANCE_SEQUENCE_TYPES } from "@/lib/sequences/constants";
import { ensureDefaultNumberSequences } from "@/lib/sequences/ensure-defaults.server";
import type { SequenceRow } from "@/lib/sequences/sequence-form-types";
import type { SiteOption } from "@/lib/sequences/sequence-form-types";

type ScopeRow = {
  id: string;
  mode: string;
};

const allowed = new Set<string>(FINANCE_SEQUENCE_TYPES);

export default async function FinanceSequencesPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();

  await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  const canAccess = true;
  if (shouldRedirectToDashboardForRoleDenial(canAccess, null)) redirect("/dashboard");

  await ensureDefaultNumberSequences(supabase);

  const { data: fr } = await supabase.rpc("has_finance_role");
  const canConfigure = fr === true;

  const { data: scopeData } = await supabase
    .schema("core")
    .from("number_sequence_scopes")
    .select("id, mode")
    .limit(1)
    .maybeSingle();
  const scope = scopeData as ScopeRow | null;

  const { data: seqData } = await supabase
    .schema("core")
    .from("number_sequences")
    .select(
      "id, type, name, description, format_prefix, format_infix, padding, reset_policy, next_value, year, is_active, site_id, counter_scope, created_at"
    )
    .order("type", { ascending: true })
    .order("name", { ascending: true });
  const all = (seqData ?? []) as unknown as SequenceRow[];
  const sequences = all.filter((s) => allowed.has(s.type));

  let sites: SiteOption[] = [];
  if (scope?.mode === "per_site") {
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

  const sequenceViewById = buildFinanceSequencesViewById(sequences);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <FinanceSequencesClient
        sequences={sequences}
        sequenceViewById={sequenceViewById}
        scope={scope}
        sites={sites}
        canConfigure={canConfigure}
        searchParams={params}
      />
    </div>
  );
}
