import type { SupabaseClient } from "@supabase/supabase-js";

import type { BackupJobStore } from "./runner.server";

export function createSupabaseJobStore(supabase: SupabaseClient): BackupJobStore {
  return {
    async createJob(input) {
      const { data, error } = await supabase
        .from("backup_jobs")
        .insert({
          trigger: input.trigger,
          status: "pending",
          requested_by_user_id: input.requestedBy,
        })
        .select("id")
        .single();

      if (error || !data) {
        throw new Error(error?.message ?? "Sicherungsauftrag konnte nicht angelegt werden.");
      }
      return data.id as string;
    },

    async markRunning(jobId) {
      const { error } = await supabase.from("backup_jobs").update({ status: "running" }).eq("id", jobId);
      if (error) {
        throw new Error(error.message);
      }
    },

    async addItem(jobId, item) {
      const { error } = await supabase.from("backup_job_items").upsert(
        {
          backup_job_id: jobId,
          component: item.component,
          path: item.path,
          sha256: item.sha256,
          bytes: item.bytes,
          status: item.status,
          error_message: item.message,
        },
        { onConflict: "backup_job_id,component" },
      );
      if (error) {
        throw new Error(error.message);
      }
    },

    async markCompleted(jobId, data) {
      const { error } = await supabase
        .from("backup_jobs")
        .update({
          status: "completed",
          finished_at: new Date().toISOString(),
          file_ref: data.fileName,
          bytes: data.bytes,
          sha256: data.sha256,
        })
        .eq("id", jobId);
      if (error) {
        throw new Error(error.message);
      }
    },

    async markFailed(jobId, message) {
      const { error } = await supabase
        .from("backup_jobs")
        .update({
          status: "failed",
          finished_at: new Date().toISOString(),
          error_message: message,
        })
        .eq("id", jobId);
      if (error) {
        throw new Error(error.message);
      }
    },
  };
}
