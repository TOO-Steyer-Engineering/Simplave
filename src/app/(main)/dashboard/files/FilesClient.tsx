"use client";

/**
 * Der Explorer: Bereiche als Shell-Tabs (neben Erstellen, wie Finanzen/Unternehmen),
 * darunter Tabelle auf voller Breite und Resthoehe. Am Handy nacheinander -- erst die
 * Bereichswechsel nur ueber Shell-Tabs (auch am Handy); Start immer in Persoenlich.
 * Anlegen/Hochladen laeuft ueber Erstellen und Rechtsklick auf dem Tabellenfeld.
 *
 * Diese Datei haelt `driveId`, `path` und `entries` -- und sie ist fuer alles,
 * was sie selbst aufruft, die **eine** Stelle, an der eine Adresse unter
 * `/api/files/*` entsteht. Die einzige Ausnahme ist der Upload: sein Vertrag
 * umfasst drei Aufrufe und einen Versatz, der zwischen ihnen weitergegeben
 * wird, und er liegt vollstaendig in `src/lib/files/upload-client.ts`. Hier
 * kommen nur Bereich und Ordner dazu. Der Teilen-Dialog ist keine zweite
 * Ausnahme: er bekommt seine vier Aufrufe als Rueckrufe von hier und baut
 * selbst keine Adresse. Das ist keine
 * Aufraeumarbeit, sondern die Stelle, an der der Vertrag der Server-Schicht
 * eingehalten wird: `GET` und `DELETE` adressieren ueber die
 * Abfragezeichenkette, `POST` und `PATCH` ueber den JSON-Koerper. Zwei Formen
 * fuer dieselbe Angabe waeren eine Fehlerquelle, und der Koerper ist die
 * sicherere Form -- ein Pfad in der Abfragezeichenkette landet in Server- und
 * Proxy-Protokollen.
 *
 * Geholt wird ohne Zwischenspeicher. Die Routen antworten mit
 * `Cache-Control: no-store`, weil jede Antwort den Inhalt genau einer Person
 * und eines Mandanten traegt; ein clientseitiger Zwischenspeicher, der ueber
 * den Sitzungswechsel hinaus haelt, waere das Gegenteil dieser Zusage. Der
 * Ordnerinhalt wird deshalb bei jedem Wechsel von Bereich oder Pfad frisch
 * gelesen.
 *
 * Fehler kommen als Code und werden hier uebersetzt (`filesErrorMessage`). Ein
 * roher Code erreicht die Oberflaeche nie. Der eine Code mit eigener Behandlung
 * ist `ocis_unavailable`: dann steht ein Banner an der Stelle der Tabelle,
 * damit ein Ausfall nicht wie ein leerer Ordner aussieht.
 */

import { useCallback, useEffect, useRef, useState } from "react";

import { useAreaCreateActionBridge } from "@/components/shell/AreaCreateContext";
import { ContextTabs } from "@/components/nav/ContextTabs";

import { FilesBreadcrumb } from "@/components/files/FilesBreadcrumb";
import { FilesCasesTable } from "@/components/files/FilesCasesTable";
import { FilesDropZone } from "@/components/files/FilesDropZone";
import { FilesFolderExplorer } from "@/components/files/FilesFolderExplorer";
import { FilesNamePromptDialog } from "@/components/files/FilesNamePromptDialog";
import { FilesPreviewDialog } from "@/components/files/FilesPreviewDialog";
import {
  FILES_OFFLINE_CODE,
  FILES_UNKNOWN_CODE,
  filesRequest,
  jsonInit,
  targetQuery,
  type FilesResult,
} from "@/components/files/files-api";
import {
  FilesShareDialog,
  type FilesShare,
  type FilesShareRecipient,
  type FilesShareRole,
  type FilesShareTarget,
} from "@/components/files/FilesShareDialog";
import { FilesSharesTable } from "@/components/files/FilesSharesTable";
import { type FilesSpace } from "@/components/files/FilesSpaceList";
import { FilesTable } from "@/components/files/FilesTable";
import { projectExternalVisibility } from "@/lib/files/project-external-visibility";
import { FilesUploadButton } from "@/components/files/FilesUploadButton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { useIsMobile } from "@/hooks/use-mobile";
import { useLockShellScroll } from "@/lib/ui/use-lock-shell-scroll";
import { useI18n } from "@/i18n/I18nProvider";
import { FILES_CASES_SPACE_ID, parseEntityKind, type FilesCase } from "@/lib/files/cases-space";
import {
  createOfficeFileInFolder,
  type FilesCreateOfficeKind,
} from "@/lib/files/create-office-in-folder";
import { filesErrorMessage } from "@/lib/files/error-messages";
import { triggerNativeFileDownload } from "@/lib/files/open-named-file";
import { joinRelativePath, parentPathOf, normalizeRelativePath } from "@/lib/files/ocis-paths";
import type { FilesOutgoingShare } from "@/lib/files/outgoing-space";
import type { FilesEntry } from "@/lib/files/ocis-webdav";
import { shouldOpenFilePreview } from "@/lib/files/preview-kind";
import { sharePersonLabel } from "@/lib/files/share-recipients";
import { useFilesUpload } from "@/lib/files/use-files-upload";
import type { FilesUploadTarget } from "@/lib/files/upload-client";

const OFFLINE_CODE = FILES_OFFLINE_CODE;
const UNKNOWN_CODE = FILES_UNKNOWN_CODE;

/** Kein Dialog offen, ein neuer Ordner, oder ein Eintrag, der umbenannt wird. */
type Prompt = { kind: "newFolder" } | { kind: "rename"; entry: FilesEntry } | null;

export function FilesClient({
  canWrite,
  canShare,
}: {
  canWrite: boolean;
  /**
   * `files.share`, nicht `files.write`: Schreiben aendert Inhalt, Freigeben
   * aendert, wer den Inhalt ueberhaupt sieht (Spec, "Rechte"). Keines der
   * beiden Rechte schliesst das andere ein.
   */
  canShare: boolean;
}) {
  const { t } = useI18n();
  const isMobile = useIsMobile();
  const filesShellRef = useRef<HTMLDivElement>(null);
  useLockShellScroll(isMobile, filesShellRef);

  const [spaces, setSpaces] = useState<FilesSpace[]>([]);
  const [space, setSpace] = useState<FilesSpace | null>(null);
  const [path, setPath] = useState("");
  const [entries, setEntries] = useState<FilesEntry[]>([]);
  const [outgoingShares, setOutgoingShares] = useState<FilesOutgoingShare[]>([]);
  const [cases, setCases] = useState<FilesCase[]>([]);
  const [selectedCase, setSelectedCase] = useState<FilesCase | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [prompt, setPrompt] = useState<Prompt>(null);
  const [shareTarget, setShareTarget] = useState<FilesShareTarget | null>(null);
  const [previewEntry, setPreviewEntry] = useState<FilesEntry | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const shareHintCache = useRef(new Map<string, string>());
  const uploadOpenRef = useRef<(() => void) | null>(null);
  const explorerUploadOpenRef = useRef<(() => void) | null>(null);
  const explorerNewFolderOpenRef = useRef<(() => void) | null>(null);
  const explorerCreateOfficeRef = useRef<
    ((kind: FilesCreateOfficeKind, folder: FilesEntry | null) => void) | null
  >(null);
  const [deepLink, setDeepLink] = useState<{ driveId: string; path: string } | null>(null);

  /**
   * Zaehlt die Leseauftraege. Wer schnell durch Ordner klickt, hat mehrere
   * offene Antworten; ohne diese Marke koennte die langsamere die schnellere
   * ueberschreiben und der Explorer zeigte den Inhalt eines Ordners, den die
   * Person schon verlassen hat.
   */
  const listRequestRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await filesRequest<{ spaces: FilesSpace[] }>("/api/files/spaces");
      if (cancelled) return;
      if (!result.ok) {
        setSpaces([]);
        setSpace(null);
        setErrorCode(result.code);
        setLoading(false);
        return;
      }
      setSpaces(result.data.spaces);
      const query = new URLSearchParams(window.location.search);
      if (query.get("space") === FILES_CASES_SPACE_ID) {
        const kind = parseEntityKind(query.get("kind"));
        const entityId = (query.get("id") ?? "").trim();
        const casesSpace = result.data.spaces.find((item) => item.kind === "cases") ?? null;
        if (casesSpace) setSpace(casesSpace);
        if (kind !== null && entityId !== "") {
          setSelectedCase({ kind, entityId, number: entityId, title: "" });
        }
      } else {
        const queryDriveId = (query.get("driveId") ?? "").trim();
        const wanted = result.data.spaces.find((item) => item.id === queryDriveId) ?? null;
        if (wanted) {
          setSpace(wanted);
          try {
            setDeepLink({
              driveId: wanted.id,
              path: normalizeRelativePath(query.get("path") ?? ""),
            });
          } catch {
            setDeepLink({ driveId: wanted.id, path: "" });
          }
        }
      }
      if (result.data.spaces.length === 0) {
        setSpace(null);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!space) {
      // Sonst kann eine Antwort, die noch unterwegs war, nach dem Zurueck
      // Eintraege oder einen Fehler in die Bereichsliste schreiben.
      listRequestRef.current += 1;
      return;
    }
    const requestId = listRequestRef.current + 1;
    listRequestRef.current = requestId;
    setLoading(true);

    void (async () => {
      if (space.kind === "outgoing") {
        const result = await filesRequest<{ shares: FilesOutgoingShare[] }>("/api/files/shares");
        if (listRequestRef.current !== requestId) return;
        setLoading(false);
        setEntries([]);
        setCases([]);
        if (!result.ok) {
          setOutgoingShares([]);
          setErrorCode(result.code);
          return;
        }
        setErrorCode(null);
        setOutgoingShares(result.data.shares);
        return;
      }

      if (space.kind === "cases" && selectedCase === null) {
        const result = await filesRequest<{ cases: FilesCase[] }>("/api/files/cases");
        if (listRequestRef.current !== requestId) return;
        setLoading(false);
        setEntries([]);
        setOutgoingShares([]);
        if (!result.ok) {
          setCases([]);
          setErrorCode(result.code);
          return;
        }
        setErrorCode(null);
        setCases(result.data.cases);
        return;
      }

      if (space.kind === "cases" && selectedCase !== null) {
        const query =
          `entityKind=${encodeURIComponent(selectedCase.kind)}` +
          `&entityId=${encodeURIComponent(selectedCase.entityId)}` +
          `&path=${encodeURIComponent(path)}`;
        const result = await filesRequest<{ entries: FilesEntry[]; case: FilesCase }>(
          `/api/files/cases/entries?${query}`,
        );
        if (listRequestRef.current !== requestId) return;
        setLoading(false);
        setOutgoingShares([]);
        setCases([]);
        if (!result.ok) {
          setEntries([]);
          setErrorCode(result.code);
          return;
        }
        setErrorCode(null);
        setSelectedCase((current) => {
          const next = result.data.case;
          if (
            current !== null &&
            current.kind === next.kind &&
            current.entityId === next.entityId &&
            current.number === next.number &&
            current.title === next.title
          ) {
            return current;
          }
          return next;
        });
        setEntries(result.data.entries);
        return;
      }

      setLoading(false);
      setOutgoingShares([]);
      setCases([]);
      setEntries([]);
    })();
  }, [space, path, reloadToken, selectedCase]);

  /** Ohne Deep-Link startet der Explorer im persoenlichen Bereich. */
  useEffect(() => {
    if (space !== null) return;
    if (spaces.length === 0) {
      setLoading(false);
      return;
    }
    const defaultSpace =
      spaces.find((item) => item.kind === "personal") ?? spaces[0] ?? null;
    setSpace(defaultSpace);
  }, [space, spaces]);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  const uploadTarget =
    space?.kind === "cases" && selectedCase !== null
      ? { entityKind: selectedCase.kind, entityId: selectedCase.entityId, path }
      : space !== null
        ? { driveId: space.id, path }
        : null;

  const upload = useFilesUpload({
    target: uploadTarget,
    onUploaded: reload,
    onErrorCode: setErrorCode,
  });

  /** Nach jedem Schreiben: Ergebnis melden und den offenen Ordner neu lesen. */
  const applyWrite = useCallback(
    (result: FilesResult<unknown>) => {
      setErrorCode(result.ok ? null : result.code);
      if (result.ok) reload();
    },
    [reload],
  );

  const selectSpace = useCallback((next: FilesSpace) => {
    setSpace(next);
    // Ein Bereichswechsel fuehrt in dessen Wurzel: ein Pfad aus dem vorherigen
    // Bereich waere dort im besten Fall nicht vorhanden.
    setPath("");
    setSelectedCase(null);
    setCases([]);
    setDeepLink(null);
  }, []);

  const downloadHref = useCallback(
    (entry: FilesEntry, inline = false) => {
      if (space === null) return "";
      if (space.kind === "cases" && selectedCase !== null) {
        const query =
          `entityKind=${encodeURIComponent(selectedCase.kind)}` +
          `&entityId=${encodeURIComponent(selectedCase.entityId)}` +
          `&path=${encodeURIComponent(entry.path)}`;
        return inline
          ? `/api/files/cases/download?${query}&inline=1`
          : `/api/files/cases/download?${query}`;
      }
      const query = targetQuery(space.id, entry.path);
      return inline
        ? `/api/files/download?${query}&inline=1`
        : `/api/files/download?${query}`;
    },
    [selectedCase, space],
  );

  useEffect(() => {
    shareHintCache.current.clear();
  }, [entries, space]);

  const createFolder = useCallback(
    async (name: string) => {
      if (!space) return;
      if (space.kind === "cases" && selectedCase !== null) {
        applyWrite(
          await filesRequest(
            "/api/files/cases/folder",
            jsonInit("POST", {
              entityKind: selectedCase.kind,
              entityId: selectedCase.entityId,
              path,
              name,
            }),
          ),
        );
        return;
      }
      applyWrite(
        await filesRequest("/api/files/folder", jsonInit("POST", { driveId: space.id, path, name })),
      );
    },
    [applyWrite, path, selectedCase, space],
  );

  const entryRelativeToCase = useCallback(
    (segment: string) => (path === "" ? segment : joinRelativePath(path, segment)),
    [path],
  );

  const toggleExternal = useCallback(
    async (entry: FilesEntry) => {
      if (!space || space.kind !== "company") return;
      applyWrite(
        await filesRequest(
          "/api/files/project-external",
          jsonInit("POST", { driveId: space.id, path: entry.path }),
        ),
      );
    },
    [applyWrite, space],
  );

  const renameEntry = useCallback(
    async (entry: FilesEntry, newName: string) => {
      if (!space) return;
      if (space.kind === "cases" && selectedCase !== null) {
        applyWrite(
          await filesRequest(
            "/api/files/cases/entry",
            jsonInit("PATCH", {
              entityKind: selectedCase.kind,
              entityId: selectedCase.entityId,
              path: entryRelativeToCase(entry.path),
              newName,
            }),
          ),
        );
        return;
      }
      applyWrite(
        await filesRequest(
          "/api/files/entry",
          jsonInit("PATCH", { driveId: space.id, path: entry.path, newName }),
        ),
      );
    },
    [applyWrite, entryRelativeToCase, selectedCase, space],
  );

  const moveCaseEntryPaths = useCallback(
    async (fromRelative: string, targetFolderRelative: string) => {
      if (!space || space.kind !== "cases" || selectedCase === null) return;
      const sourceRel =
        fromRelative.includes("/") || path === ""
          ? fromRelative
          : joinRelativePath(path, fromRelative);
      applyWrite(
        await filesRequest(
          "/api/files/cases/entry",
          jsonInit("PATCH", {
            entityKind: selectedCase.kind,
            entityId: selectedCase.entityId,
            path: sourceRel,
            targetFolder: targetFolderRelative,
          }),
        ),
      );
    },
    [applyWrite, path, selectedCase, space],
  );

  const moveEntry = useCallback(
    async (entry: FilesEntry, destFolderRelative: string) => {
      await moveCaseEntryPaths(
        entryRelativeToCase(entry.path),
        entryRelativeToCase(destFolderRelative),
      );
    },
    [entryRelativeToCase, moveCaseEntryPaths],
  );

  const deleteEntry = useCallback(
    async (entry: FilesEntry) => {
      if (!space) return;
      if (!window.confirm(t("common.confirmDelete"))) return;
      if (space.kind === "cases" && selectedCase !== null) {
        const query =
          `entityKind=${encodeURIComponent(selectedCase.kind)}` +
          `&entityId=${encodeURIComponent(selectedCase.entityId)}` +
          `&path=${encodeURIComponent(entry.path)}`;
        applyWrite(await filesRequest(`/api/files/cases/entry?${query}`, { method: "DELETE" }));
        return;
      }
      applyWrite(
        await filesRequest(`/api/files/entry?${targetQuery(space.id, entry.path)}`, {
          method: "DELETE",
        }),
      );
    },
    [applyWrite, selectedCase, space, t],
  );

  const createOffice = useCallback(
    async (kind: FilesCreateOfficeKind, folder: FilesEntry | null) => {
      if (!space || space.kind === "outgoing") return;
      const targetPath = folder?.path ?? path;
      const target: FilesUploadTarget =
        space.kind === "cases" && selectedCase !== null
          ? {
              entityKind: selectedCase.kind,
              entityId: selectedCase.entityId,
              path: targetPath,
            }
          : { driveId: space.id, path: targetPath };
      // Offener Ordner: bekannte Namen. Unterordner: leer — Kollision meldet der Upload.
      const existingNames = folder === null ? entries.map((entry) => entry.name) : [];
      try {
        await createOfficeFileInFolder(kind, target, { existingNames });
        setErrorCode(null);
        if (folder === null) reload();
      } catch (error) {
        const code =
          error && typeof error === "object" && "code" in error && typeof error.code === "string"
            ? error.code
            : UNKNOWN_CODE;
        setErrorCode(code);
      }
    },
    [entries, path, reload, selectedCase, space],
  );

  // Die vier Adressen des Teilens. Sie stehen hier und nicht im Dialog, damit
  // es fuer `/api/files/*` eine Stelle bleibt -- und sie nehmen ihr Ziel als
  // Argument statt aus dem Zustand, damit kein Rueckruf auf einen Bereich
  // zeigt, den die Person waehrend des Abrufs verlassen hat.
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
      if (!space) return t("files.shareHint.none");
      const cached = shareHintCache.current.get(entry.path);
      if (cached) return cached;
      const result = await loadShares({ driveId: space.id, entry });
      const text = !result.ok
        ? t("files.shareHint.none")
        : result.data.shares.length === 0
          ? t("files.shareHint.none")
          : t("files.shareHint.with", {
              names: result.data.shares
                .map((share) => sharePersonLabel(share.displayName, t("files.share.unknownPerson")))
                .join(", "),
            });
      shareHintCache.current.set(entry.path, text);
      return text;
    },
    [loadShares, space, t],
  );

  const grantShare = useCallback(
    (target: FilesShareTarget, profileId: string, role: FilesShareRole) =>
      filesRequest(
        "/api/files/share",
        // Die Art des Elements steht bewusst nicht dabei: oCIS fuehrt fuer
        // Dateien und Ordner getrennte Rollen mit gleichem Namen, und welche
        // Art vorliegt, sieht der Server am Elternordner nach, statt es dem
        // Browser abzunehmen.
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

  const openOutgoingLocation = useCallback(
    (share: FilesOutgoingShare) => {
      const target = spaces.find((candidate) => candidate.id === share.driveId);
      if (!target) return;
      let nextPath = "";
      try {
        nextPath = share.isFolder ? normalizeRelativePath(share.path) : parentPathOf(share.path);
      } catch {
        nextPath = "";
      }
      setSpace(target);
      setPath(nextPath);
      setSelectedCase(null);
      // Explorer liest nur `initialPath` (Deep-Link), nicht den Client-Pfad.
      setDeepLink({ driveId: target.id, path: nextPath });
    },
    [spaces],
  );

  const shareOutgoing = useCallback((share: FilesOutgoingShare) => {
    setShareTarget({
      driveId: share.driveId,
      entry: {
        name: share.name,
        path: share.path,
        isFolder: share.isFolder,
        sizeBytes: 0,
        modifiedAt: null,
        itemId: null,
        shared: true,
      },
    });
  }, []);

  const offline = errorCode === OFFLINE_CODE;
  const message = errorCode !== null && !offline ? filesErrorMessage(t, errorCode) : null;
  const outgoingView = space?.kind === "outgoing";
  const casesListView = space?.kind === "cases" && selectedCase === null;
  const caseFolderView = space?.kind === "cases" && selectedCase !== null;
  const canMutate = canWrite && space !== null && !outgoingView && !casesListView;
  const canShareHere = canShare && !outgoingView && !casesListView && !caseFolderView;

  useAreaCreateActionBridge("dateien.upload", () => {
    if (!canMutate) return;
    if (caseFolderView) uploadOpenRef.current?.();
    else explorerUploadOpenRef.current?.();
  });
  useAreaCreateActionBridge("dateien.folder", () => {
    if (!canMutate) return;
    if (caseFolderView) setPrompt({ kind: "newFolder" });
    else explorerNewFolderOpenRef.current?.();
  });
  useAreaCreateActionBridge("dateien.word", () => {
    if (!canMutate) return;
    if (caseFolderView) void createOffice("word", null);
    else explorerCreateOfficeRef.current?.("word", null);
  });
  useAreaCreateActionBridge("dateien.sheet", () => {
    if (!canMutate) return;
    if (caseFolderView) void createOffice("sheet", null);
    else explorerCreateOfficeRef.current?.("sheet", null);
  });
  useAreaCreateActionBridge("dateien.slides", () => {
    if (!canMutate) return;
    if (caseFolderView) void createOffice("slides", null);
    else explorerCreateOfficeRef.current?.("slides", null);
  });
  useAreaCreateActionBridge("dateien.markdown", () => {
    if (!canMutate) return;
    if (caseFolderView) void createOffice("markdown", null);
    else explorerCreateOfficeRef.current?.("markdown", null);
  });

  const spaceTabs =
    spaces.length > 0 ? (
      <ContextTabs
        placement="shell"
        ariaLabel={t("files.title")}
        tabs={spaces.map((item) => ({ id: item.id, label: item.name }))}
        activeTab={space?.id ?? spaces[0]?.id ?? ""}
        onTabChange={(id) => {
          const next = spaces.find((candidate) => candidate.id === id);
          if (next) selectSpace(next);
        }}
      />
    ) : null;

  const openUpload = useCallback(() => {
    uploadOpenRef.current?.();
  }, []);

  const openNewFolder = useCallback(() => {
    setPrompt({ kind: "newFolder" });
  }, []);

  const folderExplorerView =
    space !== null && !outgoingView && !casesListView && !caseFolderView;

  const contentPane =
    folderExplorerView && space !== null ? (
      <FilesFolderExplorer
        key={`${space.id}:${deepLink?.driveId === space.id ? deepLink.path : ""}`}
        driveId={space.id}
        rootPath=""
        rootLabel={space.name}
        canWrite={canWrite}
        canShare={canShare}
        initialPath={deepLink?.driveId === space.id ? deepLink.path : ""}
        hideRootCrumb
        hideUploadTrigger
        uploadOpenRef={explorerUploadOpenRef}
        newFolderOpenRef={explorerNewFolderOpenRef}
        createOfficeRef={explorerCreateOfficeRef}
      />
    ) : (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
          {isMobile || path !== "" || caseFolderView ? (
            <FilesBreadcrumb
              rootLabel={
                caseFolderView
                  ? (selectedCase?.number ?? t("files.spaces.cases"))
                  : (space?.name ?? t("files.title"))
              }
              path={path}
              onNavigate={setPath}
              canDrop={caseFolderView && canMutate}
              onInternalDrop={
                caseFolderView
                  ? (fromPath, targetFolder) => void moveCaseEntryPaths(fromPath, targetFolder)
                  : undefined
              }
              onDropOsFiles={
                caseFolderView
                  ? (files, folderRelative) =>
                      void upload.startMany(files, entryRelativeToCase(folderRelative))
                  : undefined
              }
            />
          ) : null}
        </div>
        {canMutate ? (
          <div className="flex min-w-0 items-center gap-2">
            <FilesUploadButton upload={upload} hideTrigger openRef={uploadOpenRef} />
          </div>
        ) : null}
      </div>

      {message !== null ? (
        <Alert variant="destructive">
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      ) : null}

      {offline ? (
        <Alert>
          <AlertDescription>
            {t("files.offline")} {t("files.offlineHint")}
          </AlertDescription>
        </Alert>
      ) : (
        <FilesDropZone
          enabled={canMutate}
          onFiles={(files) => void upload.startMany(files)}
        >
          <ListBrowseTableSlot fillAvailable>
            {outgoingView ? (
              <FilesSharesTable
                shares={outgoingShares}
                canShare={canShare}
                emptyMessage={loading ? t("common.loading") : t("files.sharesList.empty")}
                onOpen={openOutgoingLocation}
                onShare={shareOutgoing}
              />
            ) : casesListView ? (
              <FilesCasesTable
                cases={cases}
                emptyMessage={loading ? t("common.loading") : t("files.cases.empty")}
                onOpen={(item) => {
                  setSelectedCase(item);
                  setPath("");
                }}
              />
            ) : (
              <FilesTable
                entries={entries}
                canWrite={canMutate}
                canShare={canShareHere}
                enableContextMenu={!caseFolderView}
                emptyMessage={loading ? t("common.loading") : t("files.empty")}
                downloadHref={downloadHref}
                loadShareHint={canShareHere ? loadShareHint : undefined}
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
                  space?.kind === "company" && canMutate
                    ? {
                        visibilityOf: (entry) => projectExternalVisibility(entry.path),
                        onToggle: (entry) => void toggleExternal(entry),
                      }
                    : undefined
                }
                onShare={(entry) =>
                  space === null || !canShareHere
                    ? undefined
                    : setShareTarget({ driveId: space.id, entry })
                }
                onCreateOffice={canMutate ? (kind, folder) => void createOffice(kind, folder) : undefined}
                onUpload={canMutate ? openUpload : undefined}
                onNewFolder={canMutate ? openNewFolder : undefined}
                onMove={caseFolderView && canMutate ? (entry, targetFolder) => void moveEntry(entry, targetFolder) : undefined}
                onDropOsFiles={
                  caseFolderView && canMutate
                    ? (files, folderRelative) =>
                        void upload.startMany(files, entryRelativeToCase(folderRelative))
                    : undefined
                }
              />
            )}
          </ListBrowseTableSlot>
        </FilesDropZone>
      )}
    </div>
    );

  return (
    <div
      ref={filesShellRef}
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden"
    >
      {spaceTabs}

      {space === null && message !== null ? (
        <Alert variant="destructive">
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      ) : null}

      {contentPane}

      <FilesNamePromptDialog
        open={prompt !== null}
        title={
          prompt?.kind === "rename" ? t("files.actions.rename") : t("files.actions.newFolder")
        }
        confirmLabel={prompt?.kind === "rename" ? t("common.save") : t("common.create")}
        initialValue={prompt?.kind === "rename" ? prompt.entry.name : ""}
        onSubmit={(name) => {
          if (prompt?.kind === "rename") void renameEntry(prompt.entry, name);
          else void createFolder(name);
        }}
        onClose={() => setPrompt(null)}
      />

      {/* Ohne `files.share` gibt es den Dialog nicht -- nicht bloss keinen Weg
          dorthin. Die Routen weisen dieselbe Person noch einmal ab; beides
          gilt, keines ersetzt das andere. */}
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
