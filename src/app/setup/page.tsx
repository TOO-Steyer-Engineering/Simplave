import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import {
  getDatabaseRuntimeSettings,
  requiresDatabaseSetup,
} from "@/lib/database/runtime.server";
import SetupForm from "./SetupForm";

export default async function SetupPage() {
  const settings = await getDatabaseRuntimeSettings();
  if (requiresDatabaseSetup(settings)) {
    redirect("/configure/database?next=%2Fsetup");
  }

  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();

  // Falls jemand irgendwie ohne Session hier landet
  if (!user) {
    redirect('/auth');
  }

  // Profil prüfen: existiert schon? -> ab ins Dashboard
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, tenant_id')
    .eq('id', user.id)
    .maybeSingle();

  if (profile) {
    redirect('/dashboard');
  }

  // Kein Profil -> Setup erlauben
  return <SetupForm />;
}
