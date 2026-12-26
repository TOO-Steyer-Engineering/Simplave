import { NextResponse } from "next/server";

import { createClient } from "@/lib/database/server";
import { canConnectMailViaOAuth } from "@/lib/mail/api-helpers";
import { resolveMailConnectOptions } from "@/lib/mail/connect-options.server";
import { getSessionTenantId } from "@/lib/server/sessionTenant";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const tenantId = await getSessionTenantId();
  if (!tenantId) {
    return NextResponse.json({ error: "no tenant" }, { status: 401 });
  }
  if (!(await canConnectMailViaOAuth(supabase, user.id, tenantId))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const options = await resolveMailConnectOptions(supabase);
  return NextResponse.json(options);
}
