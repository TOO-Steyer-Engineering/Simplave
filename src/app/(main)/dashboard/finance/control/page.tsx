import { redirectShellHubLanding } from "@/lib/navigation/shell-hub-landing-redirect.server";

export default async function FinanceControlPage() {
  await redirectShellHubLanding("finance.control");
}
