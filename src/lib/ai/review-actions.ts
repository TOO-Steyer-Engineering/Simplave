"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import { updateAiDraftStatus } from "./ai-drafts-service";

export type ReviewDraftResult = { ok: true } | { ok: false; error: string };

/**
 * Mensch-im-Prozess: Entwurf freigeben oder verwerfen. Die Freigabe markiert den
 * Entwurf nur als geprueft; ein automatischer Aussenversand findet NICHT statt.
 */
export async function reviewAiDraft(input: {
  draftId: string;
  decision: "approved" | "rejected";
}): Promise<ReviewDraftResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };

  if (!(await hasPermission(supabase, PERMISSION_KEYS.AI_ASSIST))) {
    return { ok: false, error: "forbidden" };
  }

  const draftId = input.draftId?.trim();
  if (!draftId) return { ok: false, error: "draft_required" };

  const result = await updateAiDraftStatus(supabase, draftId, input.decision, user.id);
  if (!result.ok) return result;

  revalidatePath("/dashboard/finance/finance-core-dunning");
  revalidatePath("/dashboard/projects");
  return { ok: true };
}
