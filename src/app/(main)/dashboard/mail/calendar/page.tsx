import { createClient } from "@/lib/database/server";
import { requireCalendarRead } from "@/lib/permissions/requirePermission";
import { loadMailAccounts } from "@/lib/mail/queries";
import { MailCalendarClient } from "@/components/mail/MailCalendarClient";

export const dynamic = "force-dynamic";

export default async function MailCalendarPage() {
  const supabase = await createClient();
  await requireCalendarRead(supabase);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const accounts = await loadMailAccounts(supabase, { purpose: "use", userId: user?.id ?? "" });

  return <MailCalendarClient accounts={accounts} />;
}
