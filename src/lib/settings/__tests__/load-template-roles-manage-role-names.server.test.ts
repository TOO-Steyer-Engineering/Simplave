import { describe, expect, it, vi } from "vitest";

import { loadTemplateRolesManageRoleNames } from "@/lib/settings/load-template-roles-manage-role-names.server";

describe("loadTemplateRolesManageRoleNames", () => {
  it("returns an empty set when PostgREST denies templates_plus access", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const service = {
      schema: () => ({
        from: () => ({
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: async () => ({
                  data: null,
                  error: { message: "permission denied for schema templates_plus" },
                }),
              }),
            }),
          }),
        }),
      }),
    };

    const names = await loadTemplateRolesManageRoleNames(
      service as never,
      "tenant-1",
    );

    expect(names.size).toBe(0);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
