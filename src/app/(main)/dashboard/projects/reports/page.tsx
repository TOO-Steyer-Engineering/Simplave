import { redirectShellHubLanding } from "@/lib/navigation/shell-hub-landing-redirect.server";

export default async function ReportsPage() {
  await redirectShellHubLanding("projects.reports");
}
