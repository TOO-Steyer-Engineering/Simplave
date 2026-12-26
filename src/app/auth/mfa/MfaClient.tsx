"use client";

import { useSearchParams } from "next/navigation";

import { AuthFlowShell } from "@/components/auth/AuthFlowShell";
import { MfaStepForm } from "@/components/auth/MfaStepForm";

export default function MfaClient() {
  const sp = useSearchParams();
  const error = sp.get("error");

  return (
    <AuthFlowShell>
      <MfaStepForm initialError={error} />
    </AuthFlowShell>
  );
}
