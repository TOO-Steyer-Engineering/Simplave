import { redirect } from "next/navigation";
import { legacyProjectPathToCanonical } from "@/lib/projects/project-legacy-redirect";

export default async function LegacyRedirect({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  redirect(
    legacyProjectPathToCanonical(`/dashboard/projects/${projectId}/commercials/rechnungsvorschlaege`, projectId),
  );
}
