import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import {
  hasAnyPermission,
  requireInventoryRead,
} from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { lagerLegacySearchToHubHref } from "@/lib/nav/module-hub-tabs";
import { Suspense } from "react";
import { InventoryArticlesClient } from "./InventoryArticlesClient";
import { peekCoreSequenceNumber } from "@/lib/sequences/peek";
import { ensureDefaultNumberSequences } from "@/lib/sequences/ensure-defaults.server";

export default async function InventoryArticlesPage({
  searchParams,
  embeddedInHub = false,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
  embeddedInHub?: boolean;
}) {
  const params = searchParams ? await searchParams : {};
  if (!embeddedInHub) {
    redirect(lagerLegacySearchToHubHref("articles", params));
  }
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, tenantId } = ctx;
  if (!tenantId) redirect("/dashboard?error=no_tenant");
  await requireInventoryRead(supabase);
  await ensureDefaultNumberSequences(supabase);

  const [articlesRes, categoriesRes, locationsRes, canWrite, suggestedArticleNumber] = await Promise.all([
    supabase
      .schema("inventory")
      .from("articles")
      .select("*, article_categories(code, name)")
      .order("article_number"),
    supabase
      .schema("inventory")
      .from("article_categories")
      .select("id, code, name, is_active")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("locations")
      .select("id, name, street, house_no, postal_code, city")
      .eq("tenant_id", tenantId)
      .order("name"),
    hasAnyPermission(supabase, ["inventory.write", "inventory.manage"]),
    peekCoreSequenceNumber(supabase, "article").catch(() => null),
  ]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Suspense fallback={null}>
        <InventoryArticlesClient
          articles={articlesRes.data ?? []}
          categories={categoriesRes.data ?? []}
          locations={locationsRes.data ?? []}
          canWrite={canWrite}
          suggestedArticleNumber={suggestedArticleNumber}
        />
      </Suspense>
    </div>
  );
}
