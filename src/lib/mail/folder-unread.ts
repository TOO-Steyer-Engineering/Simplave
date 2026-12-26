/** Vorzeichen fuer mail.email_folders.unread_count bei is_read-Wechsel. */
export function folderUnreadDelta(wasRead: boolean, nextRead: boolean): -1 | 0 | 1 {
  if (wasRead === nextRead) return 0;
  return nextRead ? -1 : 1;
}

export function nextFolderUnreadCount(current: number, delta: number): number {
  return Math.max(0, current + delta);
}

/** Graph-unreadItemCount mit lokal gespeicherten ungelesenen Mails ersetzen. */
export function applyLocalFolderUnreadCounts<T extends { id: string; unread_count: number }>(
  folders: T[],
  unreadByFolderId: ReadonlyMap<string, number>,
): T[] {
  if (unreadByFolderId.size === 0) return folders;
  return folders.map((folder) => {
    const local = unreadByFolderId.get(folder.id);
    return local === undefined ? folder : { ...folder, unread_count: local };
  });
}
