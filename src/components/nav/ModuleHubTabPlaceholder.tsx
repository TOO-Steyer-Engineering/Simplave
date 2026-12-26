import Link from "next/link";

/**
 * Früher: dünnes L3-Panel mit Link zur Legacy-Liste.
 * Modul-Hubs embedden die Listen jetzt direkt — Komponente nur noch
 * für Tests / Notfall-Fallback.
 */
export function ModuleHubTabPlaceholder({
  legacyHref,
  label,
}: {
  legacyHref: string;
  label?: string;
}) {
  return (
    <section className="rounded-md border border-dashed border-border/80 bg-muted/20 px-4 py-6">
      <p className="text-sm font-medium text-foreground">
        {label ?? "Listenansicht folgt im Modul-Hub"}
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        Der Inhalt dieser L3-Fläche liegt weiterhin unter der bisherigen Listenroute. Entity-Detailseiten
        bleiben unter ihren Pfaden erreichbar.
      </p>
      <p className="mt-4">
        <Link
          href={legacyHref}
          className="text-sm font-medium text-[var(--theme-link)] underline-offset-4 hover:underline"
        >
          Zur Listenroute öffnen
        </Link>
      </p>
    </section>
  );
}
