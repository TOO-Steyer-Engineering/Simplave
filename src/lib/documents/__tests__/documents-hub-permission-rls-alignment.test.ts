import { describe, expect, it } from "vitest";
import { PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import { DOCUMENTS_PLATFORM_ROUTE_READ_ACCESS_KEYS } from "../documents-hub-permission-rls-alignment";

describe("documents-hub-permission-rls-alignment", () => {
  it("listet read und manage — konsistent mit requireDocumentsPlatformRead", () => {
    expect(DOCUMENTS_PLATFORM_ROUTE_READ_ACCESS_KEYS).toEqual([
      PERMISSION_KEYS.DOCUMENTS_PLATFORM_READ,
      PERMISSION_KEYS.DOCUMENTS_PLATFORM_MANAGE,
    ]);
  });
});
