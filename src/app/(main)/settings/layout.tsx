import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { Routes } from "@/lib/routes";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { SettingsRightPane } from "./SettingsRightPane";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(Routes.auth.login);

  await requireRequestAccessContext(Routes.auth.login);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <SettingsRightPane>{children}</SettingsRightPane>
    </div>
  );
}
