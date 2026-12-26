import { config } from "dotenv";
config();
config({ path: ".env.local", override: true });
import { spawnSync } from "node:child_process";

function setEnvAlias(targetKey, sourceKeys) {
  if (process.env[targetKey]) return;
  for (const k of sourceKeys) {
    const v = process.env[k];
    if (v && String(v).trim()) {
      process.env[targetKey] = v;
      return;
    }
  }
}

setEnvAlias("SUPABASE_URL", ["DATA_API_URL", "NEXT_PUBLIC_DATA_API_URL", "NEXT_PUBLIC_SUPABASE_URL"]);
setEnvAlias("SUPABASE_ANON_KEY", ["DATA_API_ANON_KEY", "NEXT_PUBLIC_DATA_API_ANON_KEY", "NEXT_PUBLIC_SUPABASE_ANON_KEY"]);
setEnvAlias("SUPABASE_SERVICE_ROLE_KEY", ["DATA_API_SERVICE_ROLE_KEY"]);

const required = ["SMOKE_TENANT_ID", "SMOKE_REQUESTED_BY_USER_ID"];
for (const k of required) {
  if (!process.env[k] || !String(process.env[k]).trim()) {
    console.error(`[smoke:rbac] Missing required env: ${k}`);
    process.exit(1);
  }
}

const cmd = process.env.SMOKE_RBAC_CMD;
if (!cmd) {
  console.log("[smoke:rbac] SMOKE_RBAC_CMD not set; running default: node ./scripts/smoke/smoke_rbac_regression.mjs");
  const res = spawnSync("node", ["./scripts/smoke/smoke_rbac_regression.mjs"], { stdio: "inherit" });
  process.exit(res.status ?? 1);
}

const parts = cmd.split(" ").filter(Boolean);
const res = spawnSync(parts[0], parts.slice(1), { stdio: "inherit" });
process.exit(res.status ?? 1);
