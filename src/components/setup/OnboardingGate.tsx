"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * Globales Ersteinrichtungs-Gate: solange die Einrichtung aussteht
 * (Admin + Abschluss-Flag nicht gesetzt), wird von jeder Seite direkt zum
 * Onboarding-Assistenten gefuehrt.
 *
 * Bewusst ein harter Seitenwechsel statt router.replace: Seiten wie /dashboard
 * leiten serverseitig selbst um. Zwei Router-Navigationen gleichzeitig
 * brachten den App-Router aus dem Tritt (React-Fehler #310, weiße Seite).
 */
export function OnboardingGate({ required }: { required: boolean }) {
  const pathname = usePathname();
  const started = useRef(false);

  useEffect(() => {
    if (!required || started.current) return;
    if (pathname?.startsWith("/onboarding")) return;
    started.current = true;
    window.location.replace("/onboarding");
  }, [required, pathname]);

  return null;
}
