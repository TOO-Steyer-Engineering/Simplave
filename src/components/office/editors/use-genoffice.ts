"use client";

import { useEffect, useState } from "react";
import type { OfficeKind } from "@/lib/office/formats";
import {
  genofficeAppForKind,
  genofficeNeedsServer,
  genofficeSupport,
  loadGenOfficeManifest,
  loadGenOfficeServiceAvailable,
  type GenOfficeAppId,
} from "@/lib/office/genoffice";

export type GenOfficeChoice =
  | { state: "loading" }
  | { state: "unavailable" }
  | { state: "ready"; app: GenOfficeAppId; support: "edit" | "view" };

type SettledChoice = Extract<GenOfficeChoice, { state: "ready" | "unavailable" }>;

/**
 * Letzte bekannte Entscheidung je App. Ohne das startet jeder neue Editor
 * wieder bei „loading" — und OfficeDocumentSurface zeigte in genau diesem
 * Fenster den alten EasyERP-Editor (Excel/PowerPoint ohne Ribbon), bis die
 * Prüfung durch war. Die Prüfung selbst ist schon gecacht; das hier hält
 * das Ergebnis über Remounts, damit die erste Farbe schon die richtige ist.
 */
const lastKnown = new Map<GenOfficeAppId, SettledChoice>();

/**
 * Entscheidet, ob für diese Dateiart ein GenOffice-Editor genommen wird.
 *
 * Drei Bedingungen müssen halten: die App muss tragen (genofficeSupport), ihr
 * Bundle muss gebaut sein, und wenn sie den Serverteil braucht (Tabellen,
 * Folien), muss auch der erreichbar sein. Weder public/genoffice/ noch .genoffice/ sind
 * eingecheckt — beides entsteht mit `npm run office:build`. Fehlt etwas, bleibt
 * EasyERP bei seinen eigenen Editoren.
 */
export function useGenOfficeApp(kind: OfficeKind): GenOfficeChoice {
  const app = genofficeAppForKind(kind);
  const support = app ? genofficeSupport(app) : "none";
  const usable = app !== null && support !== "none";

  const [choice, setChoice] = useState<GenOfficeChoice>(() => {
    if (!usable || !app) return { state: "unavailable" };
    return lastKnown.get(app) ?? { state: "loading" };
  });

  useEffect(() => {
    if (!usable || !app) {
      setChoice({ state: "unavailable" });
      return;
    }
    let cancelled = false;
    // Schon entschieden: nicht auf „loading" zurücksetzen — sonst blitzt der
    // alte Editor wieder auf, obwohl wir die Antwort kennen.
    if (!lastKnown.has(app)) setChoice({ state: "loading" });
    void Promise.all([
      loadGenOfficeManifest(),
      genofficeNeedsServer(app) ? loadGenOfficeServiceAvailable(app) : Promise.resolve(true),
    ]).then(([manifest, serverReady]) => {
      if (cancelled) return;
      const built = manifest?.apps.some((entry) => entry.id === app) ?? false;
      const next: SettledChoice = built && serverReady
        ? { state: "ready", app, support: support as "edit" | "view" }
        : { state: "unavailable" };
      lastKnown.set(app, next);
      setChoice(next);
    });
    return () => {
      cancelled = true;
    };
  }, [app, support, usable]);

  return choice;
}
