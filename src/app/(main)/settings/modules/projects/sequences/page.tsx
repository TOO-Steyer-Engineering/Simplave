import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { hasPermission, requireProjectsRead } from "@/lib/permissions/requirePermission";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
import { buildFinanceSequencesViewById } from "@/lib/sequences/sequence-form-types";
import { ProjectsSequencesClient } from "@/components/settings/sequences/ProjectsSequencesClient";
import { PROJECT_SEQUENCE_TYPES } from "@/lib/sequences/constants";
import { ensureDefaultNumberSequences } from "@/lib/sequences/ensure-defaults.server";
import type { SequenceRow } from "@/lib/sequences/sequence-form-types";
import type { SiteOption } from "@/lib/sequences/sequence-form-types";

type ScopeRow = {
  id: string;
  mode: string;
};

const allowed = new Set<string>(PROJECT_SEQUENCE_TYPES);

export default async function ProjectsSequencesPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();

  await requireProjectsRead(supabase, "/dashboard?error=forbidden");
  const canAccess = true;
  if (shouldRedirectToDashboardForRoleDenial(canAccess, null)) redirect("/dashboard");

  await ensureDefaultNumberSequences(supabase);

  const canConfigure = await hasPermission(supabase, "projects.manage");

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
      "id, type, name, description, format_prefix, format_infix, padding, reset_policy, next_value, year, is_active, site_id, created_at"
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
      <ProjectsSequencesClient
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
