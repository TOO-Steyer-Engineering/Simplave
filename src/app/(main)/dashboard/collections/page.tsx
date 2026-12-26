import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/database/server";
import {
  hasAnyPermission,
  hasPermission,
  PERMISSION_KEYS,
} from "@/lib/permissions/requirePermission";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { listWorkCollections } from "@/lib/work-collections/collection-service";
import { loadCollectionViewer } from "./actions";
import { CollectionsListClient } from "./CollectionsListClient";

export default async function CollectionsPage() {
  const supabase = await createClient();

  if (!(await hasPermission(supabase, PERMISSION_KEYS.COLLECTIONS_READ))) {
    redirect("/dashboard");
  }

  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) redirect("/dashboard?error=no_tenant");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const viewer = await loadCollectionViewer(supabase, tenantId, user.id);
  const collections = await listWorkCollections(supabase, tenantId, viewer, {
    includeArchived: true,
  });

  const [canWrite, canReadProjects, favoritesRes] = await Promise.all([
    hasAnyPermission(supabase, [
      PERMISSION_KEYS.COLLECTIONS_WRITE,
      PERMISSION_KEYS.COLLECTIONS_MANAGE,
    ]),
    hasPermission(supabase, "projects.read"),
    supabase
      .from("work_collection_favorites")
      .select("collection_id")
      .eq("tenant_id", tenantId)
      .eq("user_id", user.id),
  ]);

  const favoriteIds = favoritesRes.error
    ? []
    : (favoritesRes.data ?? [])
        .map((row) => row.collection_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0);

  let projectOptions: { id: string; name: string }[] = [];
  if (canReadProjects) {
    const { data: projects } = await supabase
      .from("projects")
      .select("id, name")
      .eq("tenant_id", tenantId)
      .order("name");
    projectOptions = (projects ?? [])
      .filter((row): row is { id: string; name: string } => typeof row.id === "string")
      .map((row) => ({
        id: row.id,
        name: typeof row.name === "string" ? row.name : row.id,
      }));
  }

  return (
    <Suspense fallback={null}>
      <CollectionsListClient
        collections={collections}
        favoriteIds={favoriteIds}
        canWrite={canWrite}
        projectOptions={projectOptions}
        projectNameById={Object.fromEntries(projectOptions.map((project) => [project.id, project.name]))}
        showProjectSelect={canReadProjects}
      />
    </Suspense>
  );
}
