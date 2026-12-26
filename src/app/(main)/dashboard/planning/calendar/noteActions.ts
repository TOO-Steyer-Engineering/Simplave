"use server";
import { createClient } from "@/lib/database/server";
export type FetchPlanningPersonNotesArgs = {
 projectId: string;
 noteScope: string;
};
export type UpsertPlanningPersonNoteArgs = {
 projectId: string;
 noteScope: string;
 personKind: "EMPLOYEE" | "EXTERNAL";
 personId: string;
 note: string;
};
export async function fetchPlanningPersonNotes(args: FetchPlanningPersonNotesArgs) {
 const supabase = await createClient();
 const res = await supabase
 .from("planning_person_notes")
 .select("person_kind, person_id, note")
 .eq("project_id", args.projectId)
 .eq("note_scope", args.noteScope);
 if (res.error) throw new Error(res.error.message);
 return res.data ?? [];
}
export async function upsertPlanningPersonNote(args: UpsertPlanningPersonNoteArgs) {
 const supabase = await createClient();
 const payload = {
 project_id: args.projectId,
 note_scope: args.noteScope,
 person_kind: args.personKind,
 person_id: args.personId,
 note: args.note,
 };
 const res = await supabase
 .from("planning_person_notes")
 .upsert(payload, {
 onConflict: "tenant_id,project_id,note_scope,person_kind,person_id",
 });
 if (res.error) throw new Error(res.error.message);
}
