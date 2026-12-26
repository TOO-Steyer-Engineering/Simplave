import { redirect } from "next/navigation";
import { InternalAnnouncementComposePageOpener } from "@/components/notifications/InternalAnnouncementComposePageOpener";
import {
  requireInternalAnnouncementSender,
} from "@/lib/notifications/internal-announcement.server";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { Routes } from "@/lib/routes";

export default async function InternalAnnouncementsPage() {
  await requireRequestAccessContext(Routes.auth.login);
  const sender = await requireInternalAnnouncementSender();
  if (!sender.ok) redirect("/dashboard?error=forbidden");
  return <InternalAnnouncementComposePageOpener />;
}
