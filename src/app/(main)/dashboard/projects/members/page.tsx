import { redirect } from "next/navigation";
import { projectMembersHubRedirectHref } from "@/lib/projects/project-members-hub-redirect";

export default async function ProjectsMembersLegacyRedirectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const flat: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(raw)) {
    flat[key] = Array.isArray(value) ? value[0] : value;
  }
  redirect(projectMembersHubRedirectHref(flat));
}
