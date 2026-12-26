import { notFound, redirect } from "next/navigation";
import { getDocBySlug } from "@/content/docs";
import { Routes } from "@/lib/routes";

const RETIRED_HANDBOOK_SLUGS = new Set([
  "plus-marketplace-and-licenses",
  "grace-policy-and-suspension",
  "downgrade-export-guide",
]);

export default async function SupportDocsSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (RETIRED_HANDBOOK_SLUGS.has(slug)) redirect(Routes.support.docs);
  if (!getDocBySlug(slug)) notFound();
  return null;
}
