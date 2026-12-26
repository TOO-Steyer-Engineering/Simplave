import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const supportDir = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(supportDir, "../../..");
const appVendorAdmin = join(srcRoot, "app/vendor-admin");

function walkFiles(dir: string, acc: string[] = []): string[] {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, acc);
      continue;
    }
    if (entry.isFile() && /\.(ts|tsx|js|mjs|md)$/.test(entry.name)) acc.push(full);
  }
  return acc;
}

describe("ERP ships no vendor-admin UI", () => {
  it("hat keinen App-Router-Baum src/app/vendor-admin", () => {
    expect(existsSync(appVendorAdmin)).toBe(false);
  });

  it("hat keine Vendor-Admin-Server-Helfer in der ERP", () => {
    expect(existsSync(join(srcRoot, "lib/support/vendor-admin.server.ts"))).toBe(false);
    expect(existsSync(join(srcRoot, "lib/support/vendor-admin-rate-limit.ts"))).toBe(false);
    expect(existsSync(join(srcRoot, "components/vendor-hub/VendorTicketAdminClient.tsx"))).toBe(false);
  });

  it("liest VENDOR_HUB_ADMIN_TOKEN nicht in src/", () => {
    const hits: string[] = [];
    for (const file of walkFiles(srcRoot)) {
      if (file.endsWith("erp-has-no-vendor-admin.test.ts")) continue;
      const text = readFileSync(file, "utf8");
      if (text.includes("VENDOR_HUB_ADMIN_TOKEN")) hits.push(relative(srcRoot, file));
    }
    expect(hits).toEqual([]);
  });
});
