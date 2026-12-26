import { beforeEach, describe, expect, it, vi } from "vitest";

const putFile = vi.fn();
const listFolder = vi.fn();
const createFolder = vi.fn();
const ensureTenantSpace = vi.fn();
const requireFilesAccess = vi.fn();
const withUserToken = vi.fn();
const download = vi.fn();

vi.mock("@/lib/files/ocis-webdav", () => ({
  putFile: (...args: unknown[]) => putFile(...args),
  listFolder: (...args: unknown[]) => listFolder(...args),
  createFolder: (...args: unknown[]) => createFolder(...args),
}));

vi.mock("@/lib/files/access.server", () => ({
  ensureTenantSpace: (...args: unknown[]) => ensureTenantSpace(...args),
  requireFilesAccess: (...args: unknown[]) => requireFilesAccess(...args),
  withUserToken: (...args: unknown[]) => withUserToken(...args),
}));

vi.mock("@/lib/database/server", () => ({
  createServiceRoleClient: vi.fn(async () => ({
    storage: {
      from: () => ({ download }),
    },
  })),
}));

import { copyMailAttachmentsToProject } from "../copy-mail-attachments-to-project.server";

const access = {
  profileId: "profile-1",
  tenantId: "tenant-1",
  email: "user@test",
  displayName: "User",
  canWrite: true,
  canShare: false,
  canManage: false,
};

const ctx = { base: "https://ocis.test", token: "tok" };

function chainable<T>(terminal: () => Promise<{ data: T; error: null }>) {
  const proxy: Record<string, unknown> = {};
  const handler = () => proxy;
  proxy.eq = handler;
  proxy.not = handler;
  proxy.order = handler;
  proxy.maybeSingle = terminal;
  proxy.then = (resolve: (v: unknown) => void) => terminal().then(resolve);
  return proxy;
}

function makeSupabase(overrides: {
  project?: { name: string } | null;
  message?: { subject: string; received_at: string | null; sent_at: string | null } | null;
  attachments?: Array<{
    id: string;
    filename: string;
    content_type: string;
    size_bytes: number;
    sha256: string;
    storage_bucket: string | null;
    storage_path: string;
    is_inline?: boolean;
    download_status?: string;
  }>;
}) {
  const project = overrides.project ?? { name: "Haus A/B" };
  const message =
    overrides.message ?? {
      subject: "Angebot  **  v2",
      received_at: "2026-08-28T12:00:00Z",
      sent_at: null,
    };
  const attachments = overrides.attachments ?? [
    {
      id: "att-1",
      filename: "x.xlsx",
      content_type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      size_bytes: 100,
      sha256: "sha-a",
      storage_bucket: null,
      storage_path: "path/a",
      is_inline: false,
      download_status: "stored",
    },
    {
      id: "att-2",
      filename: "x.xlsx",
      content_type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      size_bytes: 100,
      sha256: "sha-a",
      storage_bucket: null,
      storage_path: "path/b",
      is_inline: false,
      download_status: "stored",
    },
  ];

  return {
    from: (table: string) => ({
      select: () =>
        chainable(async () => ({
          data: table === "projects" ? project : null,
          error: null,
        })),
    }),
    schema: (name: string) => ({
      from: (table: string) => ({
        select: () => {
          if (name === "mail" && table === "email_messages") {
            return chainable(async () => ({ data: message, error: null }));
          }
          if (name === "mail" && table === "email_attachments") {
            return chainable(async () => ({ data: attachments, error: null }));
          }
          return chainable(async () => ({ data: null, error: null }));
        },
      }),
    }),
  };
}

describe("copyMailAttachmentsToProject", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireFilesAccess.mockResolvedValue(access);
    ensureTenantSpace.mockResolvedValue("drive-1");
    withUserToken.mockImplementation(async (_access, fn) => fn(ctx));
    createFolder.mockResolvedValue(undefined);
    listFolder.mockResolvedValue([]);
    putFile.mockResolvedValue(undefined);
    download.mockResolvedValue({
      data: new Blob([new Uint8Array([1, 2, 3])]),
      error: null,
    });
  });

  it("kopiert einmal und überspringt gleichen sha256 im selben Lauf", async () => {
    const result = await copyMailAttachmentsToProject({
      supabase: makeSupabase({}) as never,
      tenantId: "tenant-1",
      messageId: "msg-1",
      projectId: "proj-1",
    });

    expect(result).toEqual({ copied: 1, skipped: 1 });
    expect(putFile).toHaveBeenCalledTimes(1);
    expect(putFile).toHaveBeenCalledWith(
      ctx.base,
      ctx.token,
      "drive-1",
      "Projekte/Haus-A-B-Intern/Mail/2026-08-28-Angebot-v2/x.xlsx",
      expect.any(Uint8Array),
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
  });

  it("überspringt per listFolder bei gleichem Namen und Größe", async () => {
    listFolder.mockResolvedValue([
      { name: "x.xlsx", path: "x.xlsx", isFolder: false, sizeBytes: 100, modifiedAt: null, itemId: null, shared: false },
    ]);

    const result = await copyMailAttachmentsToProject({
      supabase: makeSupabase({
        attachments: [
          {
            id: "att-1",
            filename: "x.xlsx",
            content_type: "application/octet-stream",
            size_bytes: 100,
            sha256: "sha-only",
            storage_bucket: null,
            storage_path: "path/a",
          },
        ],
      }) as never,
      tenantId: "tenant-1",
      messageId: "msg-1",
      projectId: "proj-1",
    });

    expect(result).toEqual({ copied: 0, skipped: 1 });
    expect(putFile).not.toHaveBeenCalled();
  });

  it("liefert error ohne files.write", async () => {
    requireFilesAccess.mockResolvedValue({ ...access, canWrite: false });

    const result = await copyMailAttachmentsToProject({
      supabase: makeSupabase({}) as never,
      tenantId: "tenant-1",
      messageId: "msg-1",
      projectId: "proj-1",
    });

    expect(result.copied).toBe(0);
    expect(result.skipped).toBe(0);
    expect(result.error).toBeTruthy();
    expect(putFile).not.toHaveBeenCalled();
  });
});
