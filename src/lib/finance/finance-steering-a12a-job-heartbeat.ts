import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

export type FinanceSteeringA12aJobKind = "outbox" | "digest" | "recover";

export async function financeSteeringA12aRecordJobHeartbeat(args: {
  service: SupabaseClient;
  jobKind: FinanceSteeringA12aJobKind;
  stats: Record<string, unknown>;
}): Promise<void> {
  await args.service.from("finance_steering_a12a_job_heartbeat").insert({
    job_kind: args.jobKind,
    stats: args.stats,
  });
}

export type FinanceSteeringA12aHeartbeatRow = {
  job_kind: string;
  run_at: string;
  stats: Record<string, unknown> | null;
};

export async function financeSteeringA12aFetchRecentHeartbeats(
  service: SupabaseClient,
  limit: number
): Promise<FinanceSteeringA12aHeartbeatRow[]> {
  const { data, error } = await service
    .from("finance_steering_a12a_job_heartbeat")
    .select("job_kind, run_at, stats")
    .order("run_at", { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return data as FinanceSteeringA12aHeartbeatRow[];
}
