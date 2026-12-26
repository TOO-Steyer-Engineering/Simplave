"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import { Button } from "@/components/ui/button";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { NotePromptDialog } from "@/components/notes/NotePromptDialog";
import { useI18n } from "@/i18n/I18nProvider";
import { formDialogFooterClass, formDialogFormClass } from "@/lib/ui/dialog-form-patterns";
import {
  emptyDesignboardDocument,
  type DesignboardDocument,
} from "@/lib/designbook/board-document";
import type { DesignboardSummary } from "@/app/(main)/dashboard/notes/board-actions";

const DesignbookBoard = dynamic(
  () => import("@/components/notes/DesignbookBoard").then((mod) => mod.DesignbookBoard),
  { ssr: false },
);

export function DesignbookPane({
  boards,
  canWrite,
  active,
}: {
  boards: DesignboardSummary[];
  canWrite: boolean;
  active: boolean;
}) {
  const { t } = useI18n();
  const cache = useRef(new Map<string, DesignboardDocument>());
  const [items, setItems] = useState(boards);
  const [selectedId, setSelectedId] = useState<string | null>(boards[0]?.id ?? null);
  const [scene, setScene] = useState<DesignboardDocument | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [linkId, setLinkId] = useState<string | null>(null);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [projectChoice, setProjectChoice] = useState("");

  useEffect(() => {
    if (!selectedId) {
      setScene(null);
      return;
    }
    const cached = cache.current.get(selectedId);
    if (cached) {
      setScene(cached);
      return;
    }
    let cancelled = false;
    setScene(null);
    void import("@/app/(main)/dashboard/notes/board-actions").then(({ getDesignboard }) => {
      void getDesignboard(selectedId).then((result) => {
        if (cancelled) return;
        if (!result.ok) {
          setError(t("notes.designbook.openFailed"));
          return;
        }
        cache.current.set(selectedId, result.document);
        setScene(result.document);
      });
    });
    return () => {
      cancelled = true;
    };
  }, [selectedId, t]);

  async function addBoard() {
    if (!canWrite || creating) return;
    setCreating(true);
    setError(null);
    const { createDesignboard } = await import("@/app/(main)/dashboard/notes/board-actions");
    const result = await createDesignboard("");
    setCreating(false);
    if (!result.ok) {
      setError(t("notes.designbook.saveFailed"));
      return;
    }
    cache.current.set(result.board.id, emptyDesignboardDocument());
    setItems((current) => [result.board, ...current]);
    setSelectedId(result.board.id);
  }

  async function openProjectLink(board: DesignboardSummary) {
    setLinkId(board.id);
    setProjectChoice(board.project_id ?? "");
    const { listDesignboardProjects } = await import("@/app/(main)/dashboard/notes/board-actions");
    const result = await listDesignboardProjects();
    if (result.ok) setProjects(result.projects);
  }

  async function saveProjectLink() {
    if (!linkId) return;
    const { assignDesignboardProject } = await import("@/app/(main)/dashboard/notes/board-actions");
    const projectId = projectChoice || null;
    const result = await assignDesignboardProject(linkId, projectId);
    if (!result.ok) {
      setError(t("notes.designbook.saveFailed"));
      return;
    }
    const name = projects.find((project) => project.id === projectId)?.name ?? null;
    setItems((current) =>
      current.map((board) =>
        board.id === linkId ? { ...board, project_id: projectId, project_name: name } : board,
      ),
    );
    setLinkId(null);
  }

  return (
    <div className="flex min-h-0 flex-1">
      <aside
        data-designbook-list
        className="hidden w-52 shrink-0 flex-col gap-2 border-r border-[var(--shell-border-subtle)] bg-[var(--shell-main-bg)] p-3 md:flex"
      >
        <p className="text-xs font-medium text-muted-foreground">{t("notes.designbook.listLabel")}</p>
        {canWrite ? (
          <button
            type="button"
            className="rounded-md border border-[var(--theme-brand-primary)] px-2 py-1.5 text-left text-sm text-[var(--shell-text-primary)] hover:bg-[var(--theme-selected-bg)]"
            onClick={() => void addBoard()}
            disabled={creating}
          >
            {t("notes.designbook.newBoard")}
          </button>
        ) : null}
        <ul className="flex min-h-0 flex-1 flex-col gap-1 overflow-auto">
          {items.map((board) => {
            const label = board.title.trim() || t("notes.untitled");
            return (
              <li key={board.id}>
                <AppContextMenuSurface
                  actions={
                    canWrite
                      ? [
                          {
                            id: "rename",
                            label: t("notes.designbook.rename"),
                            onSelect: () => setRenameId(board.id),
                          },
                          {
                            id: "project",
                            label: t("notes.designbook.assignProject"),
                            onSelect: () => void openProjectLink(board),
                          },
                        ]
                      : []
                  }
                  render={
                    <button
                      type="button"
                      className={
                        board.id === selectedId
                          ? "w-full rounded-md bg-[var(--theme-selected-bg)] px-2 py-1.5 text-left text-sm text-[var(--shell-text-primary)]"
                          : "w-full rounded-md px-2 py-1.5 text-left text-sm text-[var(--shell-text-primary)] hover:bg-[var(--theme-selected-bg)]"
                      }
                      onClick={() => setSelectedId(board.id)}
                    >
                      <span className="block truncate">{label}</span>
                      {board.project_name ? (
                        <span className="block truncate text-xs text-muted-foreground">{board.project_name}</span>
                      ) : null}
                    </button>
                  }
                />
              </li>
            );
          })}
        </ul>
      </aside>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-[var(--shell-main-bg)]">
        {error ? (
          <p role="alert" className="shrink-0 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        {selectedId && scene ? (
          <DesignbookBoard
            key={selectedId}
            document={scene}
            active={active}
            onSave={async (document) => {
              const { saveDesignboard } = await import("@/app/(main)/dashboard/notes/board-actions");
              const result = await saveDesignboard(selectedId, document);
              if (!result.ok) {
                setError(t("notes.designbook.saveFailed"));
                return false;
              }
              cache.current.set(selectedId, document);
              setError(null);
              return true;
            }}
          />
        ) : selectedId ? null : (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <p className="max-w-sm text-sm text-muted-foreground">{t("notes.designbook.empty")}</p>
            {canWrite ? (
              <button
                type="button"
                className="rounded-md bg-[var(--theme-button-primary-bg)] px-3 py-1.5 text-sm text-[var(--theme-button-primary-text)]"
                onClick={() => void addBoard()}
                disabled={creating}
              >
                {t("notes.designbook.newBoard")}
              </button>
            ) : null}
          </div>
        )}
      </div>
      <NotePromptDialog
        open={renameId !== null}
        title={t("notes.designbook.rename")}
        initialValue={items.find((board) => board.id === renameId)?.title ?? ""}
        onSubmit={(name) => {
          const id = renameId;
          if (!id) return;
          void import("@/app/(main)/dashboard/notes/board-actions").then(async ({ renameDesignboard }) => {
            const result = await renameDesignboard(id, name);
            if (!result.ok) {
              setError(t("notes.designbook.saveFailed"));
              return;
            }
            setItems((current) => current.map((board) => (board.id === id ? { ...board, title: name } : board)));
          });
        }}
        onClose={() => setRenameId(null)}
      />
      <CreateSideSheet open={linkId !== null} onOpenChange={(next) => (next ? undefined : setLinkId(null))}>
        <SheetHeader className="shrink-0">
          <SheetTitle>{t("notes.designbook.assignProject")}</SheetTitle>
        </SheetHeader>
        <div className={formDialogFormClass}>
          <ModalDialogBody variant="form" inset="sheet">
            <label className="flex flex-col gap-1 text-sm">
              {t("notes.designbook.project")}
              <select
                className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
                value={projectChoice}
                onChange={(event) => setProjectChoice(event.target.value)}
              >
                <option value="">{t("notes.designbook.noProject")}</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </label>
          </ModalDialogBody>
          <SheetFooter className={formDialogFooterClass}>
            <Button variant="outline" size="sm" onClick={() => setLinkId(null)}>
              {t("notes.cancel")}
            </Button>
            <Button size="sm" onClick={() => void saveProjectLink()}>
              {t("notes.confirm")}
            </Button>
          </SheetFooter>
        </div>
      </CreateSideSheet>
    </div>
  );
}
