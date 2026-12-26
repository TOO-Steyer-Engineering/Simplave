"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

/**
 * Globales Ersteinrichtungs-Gate: solange die Einrichtung aussteht
 * (Admin + Abschluss-Flag nicht gesetzt), wird von jeder Seite direkt zum
 * Onboarding-Assistenten gefuehrt.
 */
export function OnboardingGate({ required }: { required: boolean }) {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!required) return;
    if (pathname?.startsWith("/onboarding")) return;
    router.replace("/onboarding");
  }, [required, pathname, router]);

  return null;
}
