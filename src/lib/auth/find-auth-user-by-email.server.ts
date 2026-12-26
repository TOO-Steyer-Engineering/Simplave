import type { User } from "@supabase/supabase-js";

import type { createServiceRoleClient } from "@/lib/database/server";

export async function findAuthUserByEmail(
  service: Awaited<ReturnType<typeof createServiceRoleClient>>,
  email: string,
): Promise<{ user: User | null; error: Error | null }> {
  const target = email.trim().toLowerCase();
  if (!target) return { user: null, error: new Error("email_invalid") };

  const perPage = 200;
  const maxPages = 50;
  for (let page = 1; page <= maxPages; page += 1) {
    const { data, error } = await service.auth.admin.listUsers({ page, perPage });
    if (error) return { user: null, error };
    const users = data?.users ?? [];
    const found = users.find((user) => (user.email ?? "").toLowerCase() === target);
    if (found) return { user: found, error: null };
    if (users.length < perPage) break;
  }
  return { user: null, error: null };
}
