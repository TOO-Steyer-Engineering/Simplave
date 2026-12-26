/**
 * Absicherung der Space-Kennung.
 *
 * Eine driveId aus dem Browser ist eine Behauptung, kein Nachweis. Ohne diese
 * Pruefung waere jede Kennung ein Direktzugriff auf einen fremden Space --
 * oCIS wuerde zwar seinerseits ablehnen, aber wir wuerden Fremdkennungen
 * ungeprueft weiterreichen und die Antwort waere ein Existenz-Orakel
 * (Sicherheitsauflage 2).
 *
 * Deshalb gilt hier: fehlender Zugriff und fehlende Existenz ergeben denselben
 * Code. Dieselbe Haltung wie bei den Notiz-Anhaengen, die in beiden Faellen 404
 * melden.
 *
 * Das Modul bleibt rein: kein `server-only`, keine Datenbank, kein Netz. Der
 * Fehlertyp wohnt deshalb hier und nicht in `access.server.ts` -- so kann ihn
 * auch eine Aufrufstelle abfangen, die den Zugriffskontext nicht laden darf.
 */
import { FILES_CASES_SPACE_ID } from "./cases-space";
import { FILES_OUTGOING_SPACE_ID } from "./outgoing-space";

export class FilesAccessError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.name = "FilesAccessError";
    this.code = code;
  }
}

/** Ein Space der Erlaubnisliste, soweit die Pruefungen hier ihn brauchen. */
export type FilesAllowedDrive = { id: string; driveType: string };

/**
 * Space-Arten, die **keinem** Mandanten gehoeren.
 *
 * Der persoenliche Space gehoert der Person und wandert mit ihr durch jeden
 * Mandanten; ein Einhaengepunkt gehoert zu einer eingehenden Freigabe, deren
 * Grenze die freigebende Seite gezogen hat. Alles andere ist ein Projekt-Space,
 * und der gehoert in diesem Entwurf genau einem Mandanten.
 *
 * Die Liste nennt das Unverdaechtige und nicht das Verdaechtige: eine Antwort
 * ohne `driveType` faellt damit auf die strengere Seite, statt an der Klammer
 * vorbeizulaufen.
 */
const TENANT_FREE_DRIVE_TYPES = new Set(["personal", "mountpoint"]);

/**
 * Prueft eine Kennung gegen die Spaces, die der Person offenstehen.
 *
 * `allowed` ist die **Vereinigung** aus den eigenen Spaces (`listMyDrives`) und
 * den eingehenden Freigaben (`listSharedWithMe`). Beide Haelften sind noetig:
 * `listMyDrives` filtert den virtuellen Shares-Eintrag als Listenhygiene heraus,
 * und genau dessen Kennung tragen die eingehenden Freigaben. Wer die Liste auf
 * `listMyDrives` verkuerzt, sperrt jede Freigabe aus, die an die Person geht.
 *
 * Diese Pruefung bindet an die **Person**, nicht an den Mandanten -- dafuer gibt
 * es `isTenantBoundDrive`.
 *
 * Die synthetischen Kennungen „Meine Freigaben" und „Vorgänge" sind keine
 * oCIS-Spaces und duerfen niemals als Drive durchgehen -- auch dann nicht,
 * wenn sie versehentlich in der Erlaubnisliste stuenden.
 */
export function assertDriveAllowed(driveId: string, allowed: { id: string }[]): void {
  if (driveId === FILES_OUTGOING_SPACE_ID || driveId === FILES_CASES_SPACE_ID) {
    throw new FilesAccessError("not_found");
  }
  if (!allowed.some((drive) => drive.id === driveId)) {
    throw new FilesAccessError("not_found");
  }
}

/**
 * Haengt dieser Space an einem Mandanten?
 *
 * oCIS kennt keine Mandanten, und eine Mitgliedschaft endet nicht beim
 * Mandantenwechsel: wer im Mandanten A einmal in dessen Unternehmens-Space
 * eingetragen wurde, traegt ihn danach in **jedem** Mandanten in ihrer
 * `me/drives`. `assertDriveAllowed` sagt dazu weiter richtig "erlaubt" -- die
 * Person hat den Zugriff ja. Wer sie fragt und die Antwort fuer eine Aussage
 * ueber den wirksamen Mandanten haelt, liegt falsch; die Aussage ueber den
 * Mandanten trifft die Zeile in `files.tenant_spaces`, und dieser Aufruf sagt,
 * wann sie zu lesen ist.
 */
export function isTenantBoundDrive(driveId: string, allowed: FilesAllowedDrive[]): boolean {
  return allowed.some(
    (drive) => drive.id === driveId && !TENANT_FREE_DRIVE_TYPES.has(drive.driveType),
  );
}
