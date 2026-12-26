"use client";

import type { ReactNode } from "react";
import { useCallback, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Unlink } from "lucide-react";
import {
  linkCreatedTaskToCollection,
  removeCollectionLink,
} from "@/app/(main)/dashboard/collections/actions";
import { TasksListClient } from "@/app/(main)/dashboard/tasks/TasksListClient";
import { CollectionLinkPicker, CollectionProjectPicker } from "@/components/work-collections/CollectionLinkPicker";
import { CollectionMembersPanel } from "@/components/work-collections/CollectionMembersPanel";
import { CollectionNotePreviewDialog } from "@/components/work-collections/CollectionNotePreviewDialog";
import { FilesPreviewDialog } from "@/components/files/FilesPreviewDialog";
import { Button } from "@/components/ui/button";
import { useFilePreview } from "@/hooks/use-file-preview";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { useT } from "@/i18n/useT";
import { tasksKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { appToast } from "@/lib/ui/app-toast";
import type { CollectionHubProject, CollectionMemberDisplay } from "@/lib/work-collections/load-hub";
import type { WorkCollectionListRow } from "@/lib/work-collections/collection-service";
import { collectionsErrorMessage } from "@/lib/work-collections/error-messages";
import {
  canMutateHub,
  groupHubItems,
  type HubItem,
} from "@/lib/work-collections/hub-grouping";
import { hubFilePreviewTarget, hubItemOpensPreview } from "@/lib/work-collections/hub-preview";
import type { CollectionPermission } from "@/lib/work-collections/types";
import type { TaskFileCellSummary } from "@/lib/tasks/tenant-task-file-links";
import type { TenantTaskStatusCatalogRow } from "@/lib/tasks/tenant-task-status-catalog";
import type {
  TenantTask,
  TenantTaskAssigneeOption,
  TenantTaskFormInitial,
  TenantTaskLinkOption,
} from "@/lib/tasks/tenant-tasks-types";
import { Routes } from "@/lib/routes";

export type LinkedCollectionLink = {
  id: string;
  name: string;
  href: string;
};

type TasksListSlotProps = {
  tasks: TenantTask[];
  hasMore: boolean;
  taskViewById: Record<string, TenantTaskFormInitial>;
  assigneeOptions: TenantTaskAssigneeOption[];
  linkOptions: TenantTaskLinkOption[];
  tagSuggestions: string[];
  fileSummariesByTaskId: Record<string, TaskFileCellSummary>;
  currentUserId: string;
  canAssignToOthers: boolean;
  statuses: readonly TenantTaskStatusCatalogRow[];
  canManageStatuses: boolean;
};

type Props = {
  collection: WorkCollectionListRow;
  items: HubItem[];
  projects: CollectionHubProject[];
  members: CollectionMemberDisplay[];
  permission: CollectionPermission;
  canCreateTask: boolean;
  tasksList?: TasksListSlotProps;
  /** Projekt-Union: gebundene Sammlungen separat von items.projects */
  linkedCollections?: LinkedCollectionLink[];
};

const sectionClassName =
  "rounded-xl border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4";

const itemLinkClassName =
  "block min-w-0 flex-1 truncate rounded-lg px-2 py-1.5 text-sm text-[var(--shell-text-primary)] hover:bg-[color-mix(in_srgb,var(--shell-text-muted)_12%,transparent)]";

function HubSection({
  title,
  itemCount,
  emptyLabel,
  addButton,
  children,
}: {
  title: string;
  itemCount: number;
  emptyLabel: string;
  addButton?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={sectionClassName}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="min-w-0 truncate text-sm font-medium text-[var(--shell-text-primary)]">
          {title}
        </h2>
        {addButton}
      </div>
      {itemCount > 0 ? (
        <ul className="space-y-1">{children}</ul>
      ) : (
        <p className="text-sm text-[var(--shell-text-muted)]">{emptyLabel}</p>
      )}
    </section>
  );
}

function HubItemRow({
  item,
  canUnlink,
  pending,
  unlinkLabel,
  onUnlink,
  onPreview,
}: {
  item: HubItem;
  canUnlink: boolean;
  pending: boolean;
  unlinkLabel: string;
  onUnlink: (itemRowId: string) => void;
  onPreview: (item: HubItem) => void;
}) {
  const isSynthetic = item.id.startsWith("bound-doc-");
  const opensPreview = hubItemOpensPreview(item);

  return (
    <li className="flex items-center gap-1">
      {opensPreview ? (
        <button type="button" className={`${itemLinkClassName} text-left`} onClick={() => onPreview(item)}>
          {item.label}
        </button>
      ) : (
        <Link href={item.href} className={itemLinkClassName}>
          {item.label}
        </Link>
      )}
      {canUnlink && !isSynthetic ? (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          disabled={pending}
          aria-label={unlinkLabel}
          onClick={() => onUnlink(item.id)}
        >
          <Unlink className="size-4" />
        </Button>
      ) : null}
    </li>
  );
}

export function WorkCollectionHub({
  collection,
  items,
  projects,
  members,
  permission,
  canCreateTask,
  tasksList,
  linkedCollections,
}: Props) {
  const t = useT();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { tenantId } = useQueryScope();
  const grouped = useMemo(() => groupHubItems(items), [items]);
  const canMutate = canMutateHub(permission);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [previewNote, setPreviewNote] = useState<HubItem | null>(null);
  const { target: previewFile, openFile, close: closeFile } = useFilePreview();

  const emptySectionLabel = t("collections.hub.empty");
  const canCreateTasksInTable = Boolean(tasksList && canMutate && canCreateTask);

  const linkCreatedTask = useCallback(
    async (taskId: string) => {
      const result = await linkCreatedTaskToCollection({
        collectionId: collection.id,
        taskId,
      });
      if (!result.ok) {
        const message = collectionsErrorMessage(t, result.error);
        setError(message);
        appToast.error(message);
        throw new Error(result.error);
      }
      setError(null);
      await queryClient.invalidateQueries({
        queryKey: tasksKeys.list(tenantId, { collectionId: collection.id }),
        exact: true,
        refetchType: "none",
      });
      router.refresh();
    },
    [collection.id, queryClient, router, t, tenantId],
  );

  const unlinkItem = (itemRowId: string) => {
    startTransition(() => {
      void removeCollectionLink({ collectionId: collection.id, itemRowId }).then((result) => {
        if (!result.ok) {
          setError(collectionsErrorMessage(t, result.error));
          return;
        }
        setError(null);
        router.refresh();
      });
    });
  };

  const unlinkTask = useCallback(
    (taskId: string) => {
      const itemRowId = grouped.tasks.find((item) => item.itemId === taskId)?.id;
      if (!itemRowId) return;
      startTransition(() => {
        void removeCollectionLink({ collectionId: collection.id, itemRowId }).then((result) => {
          if (!result.ok) {
            setError(collectionsErrorMessage(t, result.error));
            return;
          }
          setError(null);
          const listKey = tasksKeys.list(tenantId, { collectionId: collection.id });
          queryClient.setQueryData<TenantTask[]>(listKey, (prev) =>
            prev?.filter((task) => task.id !== taskId),
          );
          void queryClient.invalidateQueries({
            queryKey: listKey,
            exact: true,
            refetchType: "none",
          });
          router.refresh();
        });
      });
    },
    [collection.id, grouped.tasks, queryClient, router, t, tenantId],
  );

  const sectionGridClass = "grid gap-4 grid-cols-1 sm:grid-cols-3";

  const openPreview = (item: HubItem) => {
    if (item.itemType === "note") {
      closeFile();
      setPreviewNote(item);
      return;
    }
    const file = hubFilePreviewTarget(item);
    if (file) {
      setPreviewNote(null);
      openFile(file);
    }
  };

  const renderItems = (sectionItems: HubItem[]) =>
    sectionItems.map((item) => (
      <HubItemRow
        key={item.id}
        item={item}
        canUnlink={canMutate}
        pending={pending}
        unlinkLabel={t("collections.unlink")}
        onUnlink={unlinkItem}
        onPreview={openPreview}
      />
    ));

  return (
    <div
      data-testid="collection-hub"
      className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto"
    >
      <ShellPageTitle title={t("collections.title")} />
      <header className="space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="text-xl font-semibold text-[var(--shell-text-primary)]">
              {collection.name}
            </p>
            {collection.description ? (
              <p className="text-sm text-[var(--shell-text-muted)]">{collection.description}</p>
            ) : null}
          </div>
          {canMutate ? (
            <div className="flex flex-wrap items-center gap-2">
              <CollectionLinkPicker collectionId={collection.id} disabled={pending} />
            </div>
          ) : null}
        </div>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </header>

      {canMutate ? (
        <CollectionMembersPanel
          collectionId={collection.id}
          members={members}
          canMutate={canMutate}
        />
      ) : null}

      <div className={sectionGridClass}>
        <HubSection
          title={t("collections.hub.notes")}
          itemCount={grouped.notes.length}
          emptyLabel={emptySectionLabel}
          addButton={
            canMutate ? (
              <CollectionLinkPicker
                collectionId={collection.id}
                disabled={pending}
                defaultKind="note"
                kinds={["note", "note_folder"]}
              />
            ) : undefined
          }
        >
          {renderItems(grouped.notes)}
        </HubSection>

        <HubSection
          title={t("collections.hub.files")}
          itemCount={grouped.files.length}
          emptyLabel={emptySectionLabel}
          addButton={
            canMutate ? (
              <CollectionLinkPicker
                collectionId={collection.id}
                disabled={pending}
                defaultKind="file"
                kinds={["file", "project_document"]}
              />
            ) : undefined
          }
        >
          {renderItems(grouped.files)}
        </HubSection>

        {linkedCollections !== undefined ? (
          <HubSection
            title={t("collections.title")}
            itemCount={linkedCollections.length}
            emptyLabel={emptySectionLabel}
          >
            {linkedCollections.map((entry) => (
              <li key={entry.id}>
                <Link href={entry.href} className={itemLinkClassName}>
                  {entry.name}
                </Link>
              </li>
            ))}
          </HubSection>
        ) : (
          <HubSection
            title={t("collections.hub.projects")}
            itemCount={projects.length}
            emptyLabel={emptySectionLabel}
            addButton={
              canMutate ? (
                <CollectionProjectPicker collectionId={collection.id} disabled={pending} />
              ) : undefined
            }
          >
            {projects.map((project) => (
              <li key={project.id}>
                <Link href={project.href} className={itemLinkClassName}>
                  {project.name}
                </Link>
              </li>
            ))}
          </HubSection>
        )}
      </div>

      <div className={tasksList ? "grid gap-4 grid-cols-1 sm:grid-cols-2" : sectionGridClass}>
        {!tasksList ? (
          <HubSection
            title={t("collections.hub.tasks")}
            itemCount={grouped.tasks.length}
            emptyLabel={emptySectionLabel}
          >
            {renderItems(grouped.tasks)}
          </HubSection>
        ) : null}
        <HubSection
          title={t("collections.hub.mail")}
          itemCount={grouped.mail.length}
          emptyLabel={emptySectionLabel}
          addButton={
            canMutate ? (
              <CollectionLinkPicker
                collectionId={collection.id}
                disabled={pending}
                defaultKind="mail_message"
                kinds={["mail_message"]}
                hideTypeSelect
              />
            ) : undefined
          }
        >
          {renderItems(grouped.mail)}
        </HubSection>
        <HubSection
          title={t("collections.hub.calendar")}
          itemCount={grouped.events.length}
          emptyLabel={emptySectionLabel}
          addButton={
            canMutate ? (
              <CollectionLinkPicker
                collectionId={collection.id}
                disabled={pending}
                defaultKind="calendar_event"
                kinds={["calendar_event"]}
                hideTypeSelect
              />
            ) : undefined
          }
        >
          {renderItems(grouped.events)}
        </HubSection>
      </div>

      <CollectionNotePreviewDialog
        noteId={previewNote?.itemId ?? null}
        href={previewNote?.href ?? ""}
        onClose={() => setPreviewNote(null)}
      />
      <FilesPreviewDialog
        fileName={previewFile?.fileName ?? null}
        sizeBytes={previewFile?.sizeBytes}
        downloadHref={previewFile?.downloadHref ?? ""}
        previewHref={previewFile?.previewHref ?? ""}
        openPageHref={previewFile?.openPageHref}
        onClose={closeFile}
      />

      {tasksList ? (
        <TasksListClient
          tasks={tasksList.tasks}
          hasMore={tasksList.hasMore}
          taskViewById={tasksList.taskViewById}
          assigneeOptions={tasksList.assigneeOptions}
          linkOptions={tasksList.linkOptions}
          tagSuggestions={tasksList.tagSuggestions}
          fileSummariesByTaskId={tasksList.fileSummariesByTaskId}
          currentUserId={tasksList.currentUserId}
          canAssignToOthers={tasksList.canAssignToOthers}
          statuses={tasksList.statuses}
          canManageStatuses={tasksList.canManageStatuses}
          canCreate={canCreateTasksInTable}
          onTaskCreated={canCreateTasksInTable ? linkCreatedTask : undefined}
          onUnlinkTask={canMutate ? unlinkTask : undefined}
          scope={{
            title: t("collections.hub.tasks"),
            collectionId: collection.id,
          }}
        />
      ) : null}
    </div>
  );
}
