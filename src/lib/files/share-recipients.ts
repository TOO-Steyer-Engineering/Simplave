/**
 * Wer eine Freigabe empfangen darf -- die eine Regel, zwei Aufrufstellen.
 *
 * oCIS kennt keine Mandanten: es fuehrt eine flache Nutzerliste ueber alle
 * hinweg, und wer direkten Zugriff darauf haette, saehe sie ganz (Spec,
 * "Grenzen"). Die Mandantengrenze zieht allein EasyERP, und sie zieht sie hier.
 *
 * Deshalb liegt die Entscheidung in einem eigenen Modul und nicht in der
 * Route: die Auswahlliste des Dialogs filtert damit, und die Teilen-Route
 * prueft damit noch einmal, statt der Auswahl zu vertrauen. Zwei getrennte
 * Formulierungen derselben Regel waeren eine zu viel -- die Liste ist
 * Bequemlichkeit, der Server ist die Grenze, und beide muessen dasselbe meinen.
 *
 * Das Modul bleibt rein: kein `server-only`, keine Datenbank, kein Netz. Woher
 * der Mandant einer Kandidatin kommt, entscheidet die Aufrufstelle.
 */

/** Ein Profil, wie es aus der Datenbank kommt -- mit seinem Mandanten. */
export type FilesShareCandidate = { id: string; tenantId: string; displayName: string };

/**
 * Die sichtbare Personenbezeichnung einer bestehenden Freigabe.
 *
 * Die Auswahlliste fuer neue Freigaben bleibt mandantengebunden. Eine
 * bereits erteilte Freigabe -- etwa im persoenlichen Space nach einem
 * Firmenwechsel -- darf in der Liste nicht als leere Zeile stehen: sonst
 * weiss niemand, wem das Recht genommen wird.
 */
export function sharePersonLabel(displayName: string, unknownLabel: string): string {
  const trimmed = displayName.trim();
  return trimmed === "" ? unknownLabel : trimmed;
}

/** Was der Browser davon erfaehrt. Der Mandant gehoert nicht dazu. */
export type FilesShareRecipient = { id: string; displayName: string };

/** Der Zugriffskontext, soweit diese Entscheidung ihn braucht. */
export type FilesShareActor = { profileId: string; tenantId: string };

/**
 * Darf an dieses Profil freigegeben werden?
 *
 * Zwei Gruende sagen nein, und beide sind Absicht:
 *
 * - **Ein fremder Mandant.** Das ist die Grenze aus Sicherheitsauflage 1 des
 *   Abschnitts "Teilen" und der einzige Grund, aus dem diese Funktion
 *   ueberhaupt existiert.
 * - **Die eigene Person.** Sich selbst einzuladen ist keine Freigabe: den
 *   Zugriff hat sie schon, und die Einladung wuerde ihn nur um ein Recht
 *   ergaenzen, das niemand entzogen hat.
 *
 * Eine leere Kennung und ein leerer Mandant gelten nie als Uebereinstimmung.
 * Ohne diese Zeile genuegte eine Zeile ohne Mandant, um an einem
 * Zugriffskontext ohne Mandant vorbeizukommen -- der Vergleich waere fuer
 * genau den Fall wertlos, in dem er zaehlt.
 */
export function isShareRecipientAllowed(
  candidate: { id: string; tenantId: string },
  access: FilesShareActor,
): boolean {
  if (candidate.id === "" || candidate.tenantId === "") return false;
  if (candidate.id === access.profileId) return false;
  return candidate.tenantId === access.tenantId;
}

/**
 * Die Auswahlliste des Teilen-Dialogs.
 *
 * Sortiert wird nach Anzeigename mit deutschem Vergleich -- dasselbe wie bei
 * der Personenauswahl der Aufgaben (`listTenantTaskAssigneeOptions`), damit
 * Umlaute dort landen, wo eine Leserin sie sucht.
 */
export function filterShareRecipients(
  candidates: FilesShareCandidate[],
  access: FilesShareActor,
): FilesShareRecipient[] {
  return candidates
    .filter((candidate) => isShareRecipientAllowed(candidate, access))
    .map(({ id, displayName }) => ({ id, displayName }))
    .sort((left, right) => left.displayName.localeCompare(right.displayName, "de"));
}
