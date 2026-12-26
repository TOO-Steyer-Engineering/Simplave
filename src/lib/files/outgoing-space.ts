/**
 * Der synthetische Bereich „Meine Freigaben".
 *
 * Das ist kein oCIS-Space: die Kennung darf nie an WebDAV oder die
 * Space-Pruefung gehen. Client und Bereichsliste verwenden dieselbe Konstante,
 * damit ein Tippfehler nicht stillschweigend als Drive-Id durchliefe.
 */
export const FILES_OUTGOING_SPACE_ID = "outgoing";

export type FilesOutgoingShareRole = "viewer" | "editor";

export type FilesOutgoingShareRecipient = {
  permissionId: string;
  displayName: string;
  role: FilesOutgoingShareRole | null;
};

export type FilesOutgoingShare = {
  driveId: string;
  path: string;
  name: string;
  isFolder: boolean;
  spaceKind: "personal" | "company" | "shared";
  recipients: FilesOutgoingShareRecipient[];
};
