"use client";

import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import Link from "next/link";

import { FilesBreadcrumb } from "@/components/files/FilesBreadcrumb";
import { FilesDropZone } from "@/components/files/FilesDropZone";
import { FilesNamePromptDialog } from "@/components/files/FilesNamePromptDialog";
import { FilesPreviewDialog } from "@/components/files/FilesPreviewDialog";
import {
  FilesShareDialog,
  type FilesShare,
  type FilesShareRecipient,
  type FilesShareRole,
  type FilesShareTarget,
} from "@/components/files/FilesShareDialog";
import { projectExternalVisibility } from "@/lib/files/project-external-visibility";
import { FilesTable } from "@/components/files/FilesTable";
import { FilesUploadButton } from "@/components/files/FilesUploadButton";
import {
  FILES_OFFLINE_CODE,
  FILES_UNKNOWN_CODE,
  filesRequest,
  jsonInit,
  targetQuery,
  type FilesResult,
} from "@/components/files/files-api";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { useI18n } from "@/i18n/I18nProvider";
import {
  createOfficeFileInFolder,
  type FilesCreateOfficeKind,
} from "@/lib/files/create-office-in-folder";
import { filesErrorMessage } from "@/lib/files/error-messages";
import { triggerNativeFileDownload } from "@/lib/files/open-named-file";
import { normalizeRelativePath } from "@/lib/files/ocis-paths";
import type { FilesEntry } from "@/lib/files/ocis-webdav";
import { shouldOpenFilePreview } from "@/lib/files/preview-kind";
import {
  explorerAbsolutePath,
  relativizeExplorerEntries,
} from "@/lib/files/project-files-path";
import { sharePersonLabel } from "@/lib/files/share-recipients";
import { filterFilesEntriesByQuery } from "@/lib/files/filter-files-entries-by-query";
import { useFilesUpload } from "@/lib/files/use-files-upload";

type Prompt = { kind: "newFolder" } | { kind: "rename"; entry: FilesEntry } | null;

function safeRelative(path: string | undefined): string {
  try {
    return normalizeRelativePath(path ?? "");
  } catch {
    return "";
  }
}

export type FilesFolderExplorerProps = {
  driveId: string;
  rootPath: string;
  rootLabel: string;
  canWrite: boolean;
  canShare: boolean;
  filesOpenHref?: string | null;
  initialPath?: string;
  initialPreviewName?: string | null;
  nameQuery?: string;
  hideUploadTrigger?: boolean;
  uploadOpenRef?: MutableRefObject<(() => void) | null>;
  newFolderOpenRef?: MutableRefObject<(() => void) | null>;
  createOfficeRef?: MutableRefObject<
    ((kind: FilesCreateOfficeKind, folder: FilesEntry | null) => void) | null
  >;
  hideRootCrumb?: boolean;
  /** Baustelle: Angebote, Rechnungen und verwandte Namen nicht anzeigen. */
  concealCommercial?: boolean;
};

export function FilesFolderExplorer({
  driveId,
  rootPath,
  rootLabel,
  canWrite,
  canShare,
  filesOpenHref = null,
  initialPath,
  initialPreviewName = null,
  nameQuery = "",
  hideUploadTrigger = false,
  uploadOpenRef,
  newFolderOpenRef,
  createOfficeRef,
  hideRootCrumb = false,
  concealCommercial = false,
}: FilesFolderExplorerProps) {
  const { t } = useI18n();
  const [path, setPath] = useState(() => safeRelative(initialPath));
  const [entries, setEntries] = useState<FilesEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [previewEntry, setPreviewEntry] = useState<FilesEntry | null>(null);
  const [prompt, setPrompt] = useState<Prompt>(null);
  const [shareTarget, setShareTarget] = useState<FilesShareTarget | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const listRequestRef = useRef(0);
  const innerUploadOpenRef = useRef<(() => void) | null>(null);
  const shareHintCache = useRef(new Map<string, string>());

  const absolutePath = useCallback(
    (relative: string) => explorerAbsolutePath(rootPath, relative),
    [rootPath],
  );

  const withFullPath = useCallback(
    (entry: FilesEntry): FilesEntry => ({
      ...entry,
      path: explorerAbsolutePath(rootPath, entry.path),
    }),
    [rootPath],
  );

  useEffect(() => {
    const requestId = listRequestRef.current + 1;
    listRequestRef.current = requestId;
    setLoading(true);

    void (async () => {
      let listed: string;
      try {
        listed = absolutePath(path);
      } catch {
        if (listRequestRef.current !== requestId) return;
        setLoading(false);
        setEntries([]);
        setErrorCode("invalid_path");
        return;
      }
      const scope = concealCommercial ? "&concealCommercial=1" : "";
      const result = await filesRequest<{ entries: FilesEntry[] }>(
        `/api/files/list?${targetQuery(driveId, listed)}${scope}`,
      );
      if (listRequestRef.current !== requestId) return;
      setLoading(false);
      if (!result.ok) {
        setEntries([]);
        setErrorCode(result.code);
        return;
      }
      setErrorCode(null);
      setEntries(relativizeExplorerEntries(rootPath, result.data.entries));
    })();
  }, [absolutePath, concealCommercial, driveId, path, reloadToken, rootPath]);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  const visibleEntries = filterFilesEntriesByQuery(entries, nameQuery);

  useEffect(() => {
    if (!initialPreviewName) return;
    const hit = entries.find((entry) => !entry.isFolder && entry.name === initialPreviewName);
    if (hit) setPreviewEntry(hit);
  }, [entries, initialPreviewName]);

  const upload = useFilesUpload({
    target: { driveId, path: absolutePath(path) },
    onUploaded: reload,
    onErrorCode: setErrorCode,
  });

  const applyWrite = useCallback(
    (result: FilesResult<unknown>) => {
      setErrorCode(result.ok ? null : result.code);
      if (result.ok) reload();
    },
    [reload],
  );

  const downloadHref = useCallback(
    (entry: FilesEntry, inline = false) => {
      const query = targetQuery(driveId, withFullPath(entry).path);
      return inline
        ? `/api/files/download?${query}&inline=1`
        : `/api/files/download?${query}`;
    },
    [driveId, withFullPath],
  );

  useEffect(() => {
    shareHintCache.current.clear();
  }, [entries, driveId, rootPath]);

  const createFolder = useCallback(
    async (name: string) => {
      applyWrite(
        await filesRequest(
          "/api/files/folder",
          jsonInit("POST", { driveId, path: absolutePath(path), name }),
        ),
      );
    },
    [applyWrite, absolutePath, driveId, path],
  );

  const renameEntry = useCallback(
    async (entry: FilesEntry, newName: string) => {
      applyWrite(
        await filesRequest(
          "/api/files/entry",
          jsonInit("PATCH", { driveId, path: withFullPath(entry).path, newName }),
        ),
      );
    },
    [applyWrite, driveId, withFullPath],
  );

  const moveEntryPaths = useCallback(
    async (fromRelative: string, targetFolderRelative: string) => {
      applyWrite(
        await filesRequest(
          "/api/files/entry",
          jsonInit("PATCH", {
            driveId,
            path: absolutePath(fromRelative),
            targetFolder: absolutePath(targetFolderRelative),
          }),
        ),
      );
    },
    [absolutePath, applyWrite, driveId],
  );

  const moveEntry = useCallback(
    async (entry: FilesEntry, destFolderRelative: string) => {
      await moveEntryPaths(entry.path, destFolderRelative);
    },
    [moveEntryPaths],
  );

  const toggleExternal = useCallback(
    async (entry: FilesEntry) => {
      applyWrite(
        await filesRequest(
          "/api/files/project-external",
          jsonInit("POST", { driveId, path: withFullPath(entry).path }),
        ),
      );
    },
    [applyWrite, driveId, withFullPath],
  );

  const deleteEntry = useCallback(
    async (entry: FilesEntry) => {
      if (!window.confirm(t("common.confirmDelete"))) return;
      applyWrite(
        await filesRequest(`/api/files/entry?${targetQuery(driveId, withFullPath(entry).path)}`, {
          method: "DELETE",
        }),
      );
    },
    [applyWrite, driveId, t, withFullPath],
  );

  const createOffice = useCallback(
    async (kind: FilesCreateOfficeKind, folder: FilesEntry | null) => {
      const targetPath = folder === null ? absolutePath(path) : withFullPath(folder).path;
      const existingNames = folder === null ? entries.map((entry) => entry.name) : [];
      try {
        await createOfficeFileInFolder(kind, { driveId, path: targetPath }, { existingNames });
        setErrorCode(null);
        if (folder === null) reload();
      } catch (error) {
        const code =
          error && typeof error === "object" && "code" in error && typeof error.code === "string"
            ? error.code
            : FILES_UNKNOWN_CODE;
        setErrorCode(code);
      }
    },
    [absolutePath, driveId, entries, path, reload, withFullPath],
  );

  const loadShareRecipients = useCallback(
    () => filesRequest<{ recipients: FilesShareRecipient[] }>("/api/files/share/recipients"),
    [],
  );

  const loadShares = useCallback(
    (target: FilesShareTarget) =>
      filesRequest<{ shares: FilesShare[] }>(
        `/api/files/share?${targetQuery(target.driveId, target.entry.path)}`,
      ),
    [],
  );

  const loadShareHint = useCallback(
    async (entry: FilesEntry) => {
      const full = withFullPath(entry);
      const cached = shareHintCache.current.get(full.path);
      if (cached) return cached;
      const result = await loadShares({ driveId, entry: full });
      const text = !result.ok
        ? t("files.shareHint.none")
        : result.data.shares.length === 0
          ? t("files.shareHint.none")
          : t("files.shareHint.with", {
              names: result.data.shares
                .map((share) => sharePersonLabel(share.displayName, t("files.share.unknownPerson")))
                .join(", "),
            });
      shareHintCache.current.set(full.path, text);
      return text;
    },
    [driveId, loadShares, t, withFullPath],
  );

  const grantShare = useCallback(
    (target: FilesShareTarget, profileId: string, role: FilesShareRole) =>
      filesRequest(
        "/api/files/share",
        jsonInit("POST", { driveId: target.driveId, path: target.entry.path, profileId, role }),
      ),
    [],
  );

  const revokeShare = useCallback(
    (target: FilesShareTarget, permissionId: string) =>
      filesRequest(
        `/api/files/share?${targetQuery(target.driveId, target.entry.path)}` +
          `&permissionId=${encodeURIComponent(permissionId)}`,
        { method: "DELETE" },
      ),
    [],
  );

  const openUpload = useCallback(() => {
    innerUploadOpenRef.current?.();
  }, []);

  const openNewFolder = useCallback(() => {
    setPrompt({ kind: "newFolder" });
  }, []);

  useEffect(() => {
    if (!uploadOpenRef) return;
    uploadOpenRef.current = () => innerUploadOpenRef.current?.();
    return () => {
      if (uploadOpenRef.current) uploadOpenRef.current = null;
    };
  }, [uploadOpenRef]);

  useEffect(() => {
    if (!newFolderOpenRef) return;
    newFolderOpenRef.current = openNewFolder;
    return () => {
      if (newFolderOpenRef.current === openNewFolder) newFolderOpenRef.current = null;
    };
  }, [newFolderOpenRef, openNewFolder]);

  useEffect(() => {
    if (!createOfficeRef) return;
    const run = (kind: FilesCreateOfficeKind, folder: FilesEntry | null) => {
      void createOffice(kind, folder);
    };
    createOfficeRef.current = run;
    return () => {
      if (createOfficeRef.current === run) createOfficeRef.current = null;
    };
  }, [createOffice, createOfficeRef]);

  const offline = errorCode === FILES_OFFLINE_CODE;
  const message = errorCode !== null && !offline ? filesErrorMessage(t, errorCode) : null;
  const rootCrumbHidden = hideRootCrumb && path === "";
  const showToolbar = !rootCrumbHidden || filesOpenHref !== null || (canWrite && !hideUploadTrigger);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-hidden">
      {showToolbar ? (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
            <FilesBreadcrumb
              rootLabel={rootLabel}
              path={path}
              onNavigate={setPath}
              hideRoot={hideRootCrumb}
              canDrop={canWrite}
              onInternalDrop={(fromPath, targetFolder) => void moveEntryPaths(fromPath, targetFolder)}
              onDropOsFiles={(files, folderRelative) =>
                void upload.startMany(files, absolutePath(folderRelative))
              }
            />
            {filesOpenHref ? (
              <Link href={filesOpenHref} className="ui-link text-sm whitespace-nowrap">
                {t("files.openInFiles")}
              </Link>
            ) : null}
          </div>
          {canWrite ? (
            <div className="flex min-w-0 items-center gap-2">
              <FilesUploadButton
                upload={upload}
                hideTrigger={hideUploadTrigger}
                openRef={innerUploadOpenRef}
              />
            </div>
          ) : null}
        </div>
      ) : canWrite ? (
        <FilesUploadButton upload={upload} hideTrigger openRef={innerUploadOpenRef} />
      ) : null}

      {message !== null ? (
        <Alert variant="destructive">
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      ) : null}

      {offline ? (
        <Alert>
          <AlertDescription>{t("files.offline")}</AlertDescription>
        </Alert>
      ) : (
        <FilesDropZone enabled={canWrite} onFiles={(files) => void upload.startMany(files)}>
          <ListBrowseTableSlot fillAvailable>
            <FilesTable
              entries={visibleEntries}
              canWrite={canWrite}
              canShare={canShare}
              emptyMessage={loading ? t("common.loading") : t("files.empty")}
              downloadHref={downloadHref}
              loadShareHint={canShare ? loadShareHint : undefined}
              onOpenFolder={(entry) => setPath(entry.path)}
              onOpenFile={(entry) => {
                if (shouldOpenFilePreview(entry.name)) setPreviewEntry(entry);
                else {
                  setPreviewEntry(null);
                  triggerNativeFileDownload(downloadHref(entry));
                }
              }}
              onRename={(entry) => setPrompt({ kind: "rename", entry })}
              onDelete={(entry) => void deleteEntry(entry)}
              externalToggle={
                canWrite
                  ? {
                      visibilityOf: (entry) => projectExternalVisibility(withFullPath(entry).path),
                      onToggle: (entry) => void toggleExternal(entry),
                    }
                  : undefined
              }
              onShare={(entry) =>
                canShare ? setShareTarget({ driveId, entry: withFullPath(entry) }) : undefined
              }
              onCreateOffice={canWrite ? (kind, folder) => void createOffice(kind, folder) : undefined}
              onUpload={canWrite ? openUpload : undefined}
              onNewFolder={canWrite ? openNewFolder : undefined}
              onMove={canWrite ? (entry, targetFolder) => void moveEntry(entry, targetFolder) : undefined}
              onDropOsFiles={
                canWrite
                  ? (files, folderRelative) =>
                      void upload.startMany(files, absolutePath(folderRelative))
                  : undefined
              }
            />
          </ListBrowseTableSlot>
        </FilesDropZone>
      )}

      <FilesNamePromptDialog
        open={prompt !== null}
        title={prompt?.kind === "rename" ? t("files.actions.rename") : t("files.actions.newFolder")}
        confirmLabel={prompt?.kind === "rename" ? t("common.save") : t("common.create")}
        initialValue={prompt?.kind === "rename" ? prompt.entry.name : ""}
        onSubmit={(name) => {
          if (prompt?.kind === "rename") void renameEntry(prompt.entry, name);
          else void createFolder(name);
        }}
        onClose={() => setPrompt(null)}
      />

      <FilesPreviewDialog
        fileName={previewEntry?.name ?? null}
        sizeBytes={previewEntry?.sizeBytes}
        downloadHref={previewEntry ? downloadHref(previewEntry) : ""}
        previewHref={previewEntry ? downloadHref(previewEntry, true) : ""}
        onClose={() => setPreviewEntry(null)}
      />

      {canShare ? (
        <FilesShareDialog
          target={shareTarget}
          onClose={() => {
            shareHintCache.current.clear();
            setShareTarget(null);
            reload();
          }}
          loadRecipients={loadShareRecipients}
          loadShares={loadShares}
          grant={grantShare}
          revoke={revokeShare}
        />
      ) : null}
    </div>
  );
}
