import * as React from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { isDevMfaUserEmail } from "@/lib/auth/dev-mfa";
import { Routes } from "@/lib/routes";
import MfaClient from "./MfaClient";

export default async function MfaPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const devUser = isDevMfaUserEmail(user.email);

  // Bereits AAL2 (oder kein Faktor erforderlich) -> direkt weiter.
  // Ausnahme: Der Dev-/Test-Benutzer sieht die OTP-Maske immer.
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const needsMfa = aal?.currentLevel === "aal1" && aal?.nextLevel === "aal2";
  if (!needsMfa && !devUser) {
    redirect(Routes.heute);
  }

  return (
    <React.Suspense fallback={null}>
      <MfaClient />
    </React.Suspense>
  );
}
