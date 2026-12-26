"use client";

/**
 * Teilen: an wen, mit welchem Recht -- und was schon geteilt ist.
 *
 * Das ist die Stelle der Oberflaeche, an der eine Fehlbedienung Inhalte an
 * Unbefugte gibt. Fuenf Entscheidungen tragen sie, und keine ist Feinschliff:
 *
 * - **Die Auswahlliste kommt vom Server und wird nie erweitert.** oCIS kennt
 *   keine Mandanten; die Grenze zieht allein Simplave, und sie zieht sie in
 *   `/api/files/share/recipients` (Spec, "Teilen", Regel 1). Dieser Dialog
 *   zeigt genau die Personen, die von dort kommen -- er sucht nicht selbst, er
 *   ergaenzt nichts, und er hat keinen Weg, eine Kennung zu senden, die nicht
 *   in der Liste stand.
 * - **Die Rolle ist sichtbar, bevor sie vergeben wird**, und sie steht auf dem
 *   geringeren Recht, solange niemand sie aendert. Wer nur bestaetigt, teilt
 *   zum Ansehen.
 * - **Was schon geteilt ist, steht daneben.** Ohne diese Liste gibt eine Person
 *   dieselbe Datei ein zweites Mal frei, ohne es zu merken -- und sie hat
 *   keinen Weg, eine Freigabe wieder loszuwerden. Ein Dialog, der nur
 *   hinzufuegt, ist unvollstaendig.
 * - **Die Beschriftung der Rollen ist unsere eigene.** oCIS fuehrt mehrere
 *   Rollen mit demselben Anzeigenamen -- "Can edit" fuer eine Datei ist eine
 *   andere Rolle als fuer einen Ordner -- und die Namen sind englisch. Gezeigt
 *   werden deshalb `files.share.roleViewer` und `files.share.roleEditor`; die
 *   Art des Elements loest der Server am Elternordner auf, statt sie dem
 *   Browser abzunehmen.
 * - **Fehler kommen als Code und werden hier uebersetzt** (`filesErrorMessage`).
 *   Weder ein roher Code noch ein Wortlaut des Dienstes erreicht die Person.
 *
 * Die Adressen unter `/api/files/*` baut dieser Dialog nicht: er bekommt die
 * vier Aufrufe als Rueckrufe. Damit bleibt `FilesClient` die eine Stelle, an
 * der eine solche Adresse entsteht -- und dieser Dialog ist reine Oberflaeche,
 * die sich ohne Netz pruefen laesst.
 */

import { useCallback, useEffect, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useI18n } from "@/i18n/I18nProvider";
import { filesErrorMessage } from "@/lib/files/error-messages";
import type { FilesEntry } from "@/lib/files/ocis-webdav";
import { sharePersonLabel } from "@/lib/files/share-recipients";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  formDialogContentClass,
  formDialogFieldStackClass,
  formDialogFooterClass,
} from "@/lib/ui/dialog-form-patterns";

/**
 * Die beiden Rollen, die diese Oberflaeche vergibt (Spec, "Teilen-Dialog").
 *
 * Die Reihenfolge ist die Anzeigereihenfolge, und `viewer` steht vorn: der
 * erste Eintrag ist der vorgewaehlte, und das soll das geringere Recht sein.
 */
const SHARE_ROLES = ["viewer", "editor"] as const;

export type FilesShareRole = (typeof SHARE_ROLES)[number];

/** Eine bestehende Freigabe, wie `GET /api/files/share` sie beschreibt. */
export type FilesShare = {
  permissionId: string;
  displayName: string;
  /**
   * `null`, wenn die Rolle keine der beiden oben ist -- etwa eine, die ein
   * anderer Client erteilt hat. Verschwiegen wird so eine Freigabe nicht: sie
   * besteht, und dieser Dialog ist die Stelle, an der man sie entzieht.
   */
  role: FilesShareRole | null;
};

/** Eine waehlbare Person, wie `GET /api/files/share/recipients` sie liefert. */
export type FilesShareRecipient = { id: string; displayName: string };

/** Die Antwortform der Routen: ein Code statt eines Wortlauts. */
export type FilesShareResult<T> = { ok: true; data: T } | { ok: false; code: string };

/**
 * Das Element, um das es geht.
 *
 * Der Dialog liest daraus nur den Namen fuer die Ueberschrift; alles andere
 * gibt er unveraendert an die Rueckrufe zurueck, die daraus eine Adresse bauen.
 */
export type FilesShareTarget = { driveId: string; entry: FilesEntry };

export function FilesShareDialog({
  target,
  onClose,
  loadRecipients,
  loadShares,
  grant,
  revoke,
}: {
  /** `null` heisst zu -- der Dialog fragt dann nichts ab. */
  target: FilesShareTarget | null;
  onClose: () => void;
  /**
   * Die vier Rueckrufe muessen ueber Rendervorgaenge hinweg stabil sein
   * (`useCallback` mit leerer Abhaengigkeitsliste). Das Lesen beim Oeffnen
   * haengt an ihnen; eine bei jedem Rendern neu gebildete Funktion loeste es
   * endlos wieder aus.
   */
  loadRecipients: () => Promise<FilesShareResult<{ recipients: FilesShareRecipient[] }>>;
  loadShares: (target: FilesShareTarget) => Promise<FilesShareResult<{ shares: FilesShare[] }>>;
  grant: (
    target: FilesShareTarget,
    profileId: string,
    role: FilesShareRole,
  ) => Promise<FilesShareResult<unknown>>;
  revoke: (target: FilesShareTarget, permissionId: string) => Promise<FilesShareResult<unknown>>;
}) {
  const { t } = useI18n();
  const personFieldId = useId();
  const roleFieldId = useId();

  const [recipients, setRecipients] = useState<FilesShareRecipient[]>([]);
  const [shares, setShares] = useState<FilesShare[]>([]);
  const [profileId, setProfileId] = useState("");
  const [role, setRole] = useState<FilesShareRole>("viewer");
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  /**
   * Beim Oeffnen: erst alles vom vorigen Element wegraeumen, dann lesen.
   *
   * Ohne das Wegraeumen stuenden fuer die Dauer des Abrufs die Freigaben der
   * zuletzt geteilten Datei unter dem Namen der jetzt gewaehlten -- und die
   * Entziehen-Schaltflaechen daneben gehoerten zu einem anderen Element.
   *
   * Beim Schliessen wird nichts geraeumt: der Dialog blendet aus und zeigte
   * dabei sonst kurz einen leeren Stand.
   */
  useEffect(() => {
    if (target === null) return;

    setErrorCode(null);
    setProfileId("");
    setRole("viewer");
    setRecipients([]);
    setShares([]);
    setLoading(true);
    let cancelled = false;
    void (async () => {
      const [recipientsResult, sharesResult] = await Promise.all([
        loadRecipients(),
        loadShares(target),
      ]);
      if (cancelled) return;
      setLoading(false);
      if (recipientsResult.ok) setRecipients(recipientsResult.data.recipients);
      if (sharesResult.ok) setShares(sharesResult.data.shares);
      // Zwei Abrufe, eine Meldung. Zwei uebereinander sagten nicht mehr als
      // dass der Dialog nicht geht; genannt wird der Stand der Freigaben, denn
      // er ist der Inhalt, um den es hier geht.
      setErrorCode(
        !sharesResult.ok
          ? sharesResult.code
          : !recipientsResult.ok
            ? recipientsResult.code
            : null,
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [target, loadRecipients, loadShares]);

  /** Nach jedem Erteilen und Entziehen: der Stand kommt vom Server, nicht von hier. */
  const refreshShares = useCallback(
    async (current: FilesShareTarget) => {
      const result = await loadShares(current);
      if (!result.ok) {
        setErrorCode(result.code);
        return;
      }
      setErrorCode(null);
      setShares(result.data.shares);
    },
    [loadShares],
  );

  const submitGrant = useCallback(async () => {
    // Ohne gewaehlte Person geht kein Aufruf raus. Die Schaltflaeche ist dann
    // ohnehin gesperrt -- beides gilt, keines ersetzt das andere.
    if (target === null || profileId === "") return;
    setBusy(true);
    const result = await grant(target, profileId, role);
    if (result.ok) {
      setErrorCode(null);
      // Die naechste Freigabe ist eine eigene Entscheidung und soll nicht die
      // vorige wiederholen, wenn jemand ein zweites Mal bestaetigt.
      setProfileId("");
      await refreshShares(target);
    } else {
      setErrorCode(result.code);
    }
    setBusy(false);
  }, [grant, profileId, refreshShares, role, target]);

  const submitRevoke = useCallback(
    async (permissionId: string) => {
      if (target === null) return;
      setBusy(true);
      const result = await revoke(target, permissionId);
      if (result.ok) await refreshShares(target);
      else setErrorCode(result.code);
      setBusy(false);
    },
    [refreshShares, revoke, target],
  );

  const roleLabel = (value: FilesShareRole) =>
    value === "viewer" ? t("files.share.roleViewer") : t("files.share.roleEditor");

  const message = errorCode === null ? null : filesErrorMessage(t, errorCode);

  return (
    <Dialog open={target !== null} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent showFullscreenButton={false} className={formDialogContentClass}>
        <DialogHeader className="shrink-0">
          <DialogTitle>{t("files.share.title")}</DialogTitle>
          <DialogDescription className="truncate">{target?.entry.name ?? ""}</DialogDescription>
        </DialogHeader>

        <ModalDialogBody variant="form">
        <div className="flex flex-col gap-4">
          {message !== null ? (
            <p role="alert" className="text-xs text-destructive">
              {message}
            </p>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
            <div className={formDialogFieldStackClass}>
              <Label htmlFor={personFieldId}>{t("files.share.person")}</Label>
              <NativeSelect
                id={personFieldId}
                size="sm"
                value={profileId}
                disabled={busy}
                onChange={(event) => setProfileId(event.target.value)}
              >
                {/* Der leere Wert ist die Aufforderung zu waehlen, kein Ziel. */}
                <NativeSelectOption value="">{t("common.selectPlaceholder")}</NativeSelectOption>
                {recipients.map((recipient) => (
                  <NativeSelectOption key={recipient.id} value={recipient.id}>
                    {recipient.displayName}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>

            <div className={formDialogFieldStackClass}>
              <Label htmlFor={roleFieldId}>{t("files.share.role")}</Label>
              <NativeSelect
                id={roleFieldId}
                size="sm"
                value={role}
                disabled={busy}
                onChange={(event) => setRole(event.target.value as FilesShareRole)}
              >
                {SHARE_ROLES.map((candidate) => (
                  <NativeSelectOption key={candidate} value={candidate}>
                    {roleLabel(candidate)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>

            <Button
              size="sm"
              disabled={busy || profileId === ""}
              onClick={() => void submitGrant()}
            >
              {t("files.actions.share")}
            </Button>
          </div>

          {loading ? (
            <p className="text-xs text-muted-foreground">{t("common.loading")}</p>
          ) : shares.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t("files.share.none")}</p>
          ) : (
            <ul className="divide-y rounded-lg border border-[var(--shell-border-subtle)]">
              {shares.map((share) => (
                <li
                  key={share.permissionId}
                  className="flex items-center gap-3 px-3 py-2 text-sm"
                >
                  <span className="min-w-0 flex-1 truncate">
                    {sharePersonLabel(share.displayName, t("files.share.unknownPerson"))}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {share.role === null ? "—" : roleLabel(share.role)}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => void submitRevoke(share.permissionId)}
                  >
                    {t("files.share.revoke")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
        </ModalDialogBody>

        <DialogFooter className={formDialogFooterClass}>
          <Button variant="outline" size="sm" onClick={onClose}>
            {t("common.close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
