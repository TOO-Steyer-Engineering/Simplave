import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/database/server";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import {
  TreePageMain,
  TreePageHeader,
  TreePageSection,
  treePageSectionStackClass,
} from "@/components/layout/tree-page";
import type { NoteAttachmentRow, NoteFolderRow, NoteRow } from "@/lib/notes/types";
import type { DesignboardSummary } from "./board-actions";
import { NotesClient } from "./NotesClient";

export default async function NotesPage() {
  const supabase = await createClient();
  if (!(await hasPermission(supabase, PERMISSION_KEYS.NOTES_READ))) {
    redirect("/dashboard");
  }

  const { t } = await getServerTranslator();

  const { data: folders } = await supabase
    .schema("notes")
    .from("folders")
    .select("id, parent_id, scope, owner_id, name, ancestor_ids, sort_order, deleted_at");

  // ydoc_state wird mitgelesen, obwohl die Liste es nicht anzeigt: der
  // Editor (Task 12) braucht den rohen Yjs-Stand jeder Notiz, um beim Oeffnen
  // einen Y.Doc MIT DERSELBEN Historie wie der Server zu starten -- siehe
  // Kommentar an NoteRow.ydoc_state in @/lib/notes/types.
  const { data: notes } = await supabase
    .schema("notes")
    .from("notes")
    .select(
      "id, folder_id, owner_id, title, editor_kind, content_html, content_text, tags, inherit_shares, updated_at, updated_by, deleted_at, trashed_by_folder_cascade, ydoc_state",
    )
    .order("updated_at", { ascending: false });

  // Finding 3 (Ganzheits-Review): ohne diese Liste hatte ein hochgeladener
  // Anhang keine einzige Oberflaechen-Stelle, an der er je wieder auftauchte
  // -- Speicher und Zeile entstanden, aber nichts zeigte sie an, und
  // deleteNoteAttachment (actions.ts) hatte deshalb bislang keinen Aufrufer.
  // Geladen genau wie folders/notes oben: ueber den anfragegebundenen,
  // RLS-unterworfenen Client -- eine Person sieht nur Anhaenge von Notizen,
  // die sie ohnehin lesen darf (notes_note_attachments_select verlangt
  // effective_permission <> 'none', dieselbe Schwelle wie fuer die Notiz
  // selbst).
  const { data: attachments } = await supabase
    .schema("notes")
    .from("note_attachments")
    .select("id, note_id, file_name, mime_type, size_bytes, uploaded_at")
    .order("uploaded_at", { ascending: true });

  const canWrite = await hasPermission(supabase, PERMISSION_KEYS.NOTES_WRITE);

  const { data: boardRows } = await supabase
    .schema("notes")
    .from("boards")
    .select("id, title, updated_at, project_id")
    .order("updated_at", { ascending: false });
  const projectIds = Array.from(
    new Set(
      (boardRows ?? [])
        .map((row) => row.project_id as string | null)
        .filter((id): id is string => Boolean(id)),
    ),
  );
  const projectNames = new Map<string, string>();
  if (projectIds.length > 0) {
    const { data: projectRows } = await supabase.from("projects").select("id, name").in("id", projectIds);
    for (const row of projectRows ?? []) {
      projectNames.set(row.id as string, ((row.name as string | null) ?? "").trim());
    }
  }
  const boards: DesignboardSummary[] = (boardRows ?? []).map((row) => {
    const projectId = (row.project_id as string | null) ?? null;
    return {
      id: row.id as string,
      title: (row.title as string) ?? "",
      updated_at: row.updated_at as string,
      project_id: projectId,
      project_name: projectId ? projectNames.get(projectId) || null : null,
    };
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const currentUserId = user?.id ?? null;

  // Fuer den Eigentuemer-Hinweis im Editor (Design-Dokument, Abschnitt
  // "Grundmodell"): Anzeigenamen aller Ordner-Eigentuemer ausser der
  // aktuellen Person selbst (fuer sie braucht es keinen Hinweis, also auch
  // keinen Namen).
  const foreignOwnerIds = Array.from(
    new Set(
      (folders ?? [])
        .map((f) => f.owner_id)
        .filter((id): id is string => Boolean(id) && id !== currentUserId),
    ),
  );
  let folderOwnerNames: Record<string, string> = {};
  if (foreignOwnerIds.length > 0) {
    const { data: owners } = await supabase
      .from("profiles")
      .select("id, display_name, email")
      .in("id", foreignOwnerIds);
    folderOwnerNames = Object.fromEntries(
      (owners ?? []).map((o) => [
        o.id as string,
        ((o.display_name as string) || (o.email as string) || (o.id as string)) as string,
      ]),
    );
  }

  return (
    <TreePageMain className="flex min-h-0 flex-1 flex-col">
      <TreePageHeader title={t("notes.title")} description={t("notes.subtitle")} />
      <TreePageSection
        variant="structured"
        className={`${treePageSectionStackClass} flex min-h-0 flex-1 flex-col`}
      >
        <Suspense fallback={null}>
          <NotesClient
            folders={(folders ?? []) as NoteFolderRow[]}
            notes={(notes ?? []) as NoteRow[]}
            attachments={(attachments ?? []) as NoteAttachmentRow[]}
            canWrite={canWrite}
            currentUserId={currentUserId}
            folderOwnerNames={folderOwnerNames}
            boards={boards}
          />
        </Suspense>
      </TreePageSection>
    </TreePageMain>
  );
}
