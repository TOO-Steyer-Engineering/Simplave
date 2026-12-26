import { describe, expect, it } from "vitest";
import { resolveCollectionPermission } from "@/lib/work-collections/permission-resolution";
import type { CollectionViewer } from "@/lib/work-collections/types";

const ownerId = "11111111-1111-1111-1111-111111111111";
const otherId = "22222222-2222-2222-2222-222222222222";
const viewer = (over: Partial<CollectionViewer> = {}): CollectionViewer => ({
  userId: otherId,
  roleIds: [],
  departmentId: null,
  canManageCollections: false,
  ...over,
});

describe("resolveCollectionPermission", () => {
  it("gibt dem Ersteller write", () => {
    expect(
      resolveCollectionPermission(
        { createdBy: ownerId, archivedAt: null, members: [] },
        viewer({ userId: ownerId }),
      ),
    ).toBe("write");
  });

  it("gibt Fremden none ohne Member", () => {
    expect(
      resolveCollectionPermission(
        { createdBy: ownerId, archivedAt: null, members: [] },
        viewer(),
      ),
    ).toBe("none");
  });

  it("respektiert everyone read", () => {
    expect(
      resolveCollectionPermission(
        {
          createdBy: ownerId,
          archivedAt: null,
          members: [{ granteeType: "everyone", granteeId: null, permission: "read" }],
        },
        viewer(),
      ),
    ).toBe("read");
  });

  it("gibt manage write auf nicht archivierte", () => {
    expect(
      resolveCollectionPermission(
        { createdBy: ownerId, archivedAt: null, members: [] },
        viewer({ canManageCollections: true }),
      ),
    ).toBe("write");
  });

  it("kappt archivierte auf read, auch für Owner", () => {
    expect(
      resolveCollectionPermission(
        { createdBy: ownerId, archivedAt: "2026-09-06T00:00:00.000Z", members: [] },
        viewer({ userId: ownerId }),
      ),
    ).toBe("read");
  });
});
