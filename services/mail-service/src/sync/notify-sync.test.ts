import { beforeEach, describe, expect, it, vi } from "vitest";
import type pg from "pg";

vi.mock("../db/pool.js", () => ({
  withTenant: vi.fn(),
}));

vi.mock("../queue/queue.js", () => ({
  enqueueJob: vi.fn(),
}));

import { withTenant } from "../db/pool.js";
import { enqueueJob } from "../queue/queue.js";
import { enqueueNotifySync } from "./notify-sync.js";

describe("enqueueNotifySync", () => {
  const pool = {} as pg.Pool;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("skips mail sync when running folder.sync for inbox exists", async () => {
    const mockClient = {
      query: vi
        .fn()
        .mockResolvedValueOnce({ rows: [{ id: "folder-inbox" }] })
        .mockResolvedValueOnce({ rows: [{ "?column?": 1 }] }),
    };
    vi.mocked(withTenant).mockImplementation(async (_pool, _tenantId, fn) => fn(mockClient as pg.PoolClient));

    const result = await enqueueNotifySync(pool, {
      tenantId: "tenant-1",
      accountId: "account-1",
      reason: "mail",
    });

    expect(result).toEqual({ jobId: null, skipped: true });
    expect(mockClient.query.mock.calls[1]?.[0]).toContain("'pending', 'running'");
  });

  it("skips mail sync when pending folder.sync for inbox exists", async () => {
    const mockClient = {
      query: vi
        .fn()
        .mockResolvedValueOnce({ rows: [{ id: "folder-inbox" }] })
        .mockResolvedValueOnce({ rows: [{ "?column?": 1 }] }),
    };
    vi.mocked(withTenant).mockImplementation(async (_pool, _tenantId, fn) => fn(mockClient as pg.PoolClient));

    const result = await enqueueNotifySync(pool, {
      tenantId: "tenant-1",
      accountId: "account-1",
      reason: "mail",
    });

    expect(result).toEqual({ jobId: null, skipped: true });
    expect(enqueueJob).not.toHaveBeenCalled();
  });

  it("enqueues folder.sync for mail when no pending inbox job exists", async () => {
    const mockClient = {
      query: vi
        .fn()
        .mockResolvedValueOnce({ rows: [{ id: "folder-inbox" }] })
        .mockResolvedValueOnce({ rows: [] }),
    };
    vi.mocked(withTenant).mockImplementation(async (_pool, _tenantId, fn) => fn(mockClient as pg.PoolClient));
    vi.mocked(enqueueJob).mockResolvedValue("job-mail-1");

    const result = await enqueueNotifySync(pool, {
      tenantId: "tenant-1",
      accountId: "account-1",
      reason: "mail",
    });

    expect(result).toEqual({ jobId: "job-mail-1", skipped: false });
    expect(enqueueJob).toHaveBeenCalledWith(mockClient, {
      tenantId: "tenant-1",
      accountId: "account-1",
      jobType: "folder.sync",
      payload: { folderId: "folder-inbox" },
      priority: 5,
    });
  });

  it("skips calendar sync when running calendar.sync exists", async () => {
    const mockClient = {
      query: vi.fn().mockResolvedValueOnce({ rows: [{ "?column?": 1 }] }),
    };
    vi.mocked(withTenant).mockImplementation(async (_pool, _tenantId, fn) => fn(mockClient as pg.PoolClient));

    const result = await enqueueNotifySync(pool, {
      tenantId: "tenant-1",
      accountId: "account-1",
      reason: "calendar",
    });

    expect(result).toEqual({ jobId: null, skipped: true });
    expect(mockClient.query.mock.calls[0]?.[0]).toContain("'pending', 'running'");
  });

  it("skips calendar sync when pending calendar.sync exists", async () => {
    const mockClient = {
      query: vi.fn().mockResolvedValueOnce({ rows: [{ "?column?": 1 }] }),
    };
    vi.mocked(withTenant).mockImplementation(async (_pool, _tenantId, fn) => fn(mockClient as pg.PoolClient));

    const result = await enqueueNotifySync(pool, {
      tenantId: "tenant-1",
      accountId: "account-1",
      reason: "calendar",
    });

    expect(result).toEqual({ jobId: null, skipped: true });
    expect(enqueueJob).not.toHaveBeenCalled();
  });

  it("enqueues calendar.sync when no pending calendar job exists", async () => {
    const mockClient = {
      query: vi.fn().mockResolvedValueOnce({ rows: [] }),
    };
    vi.mocked(withTenant).mockImplementation(async (_pool, _tenantId, fn) => fn(mockClient as pg.PoolClient));
    vi.mocked(enqueueJob).mockResolvedValue("job-cal-1");

    const result = await enqueueNotifySync(pool, {
      tenantId: "tenant-1",
      accountId: "account-1",
      reason: "calendar",
    });

    expect(result).toEqual({ jobId: "job-cal-1", skipped: false });
    expect(enqueueJob).toHaveBeenCalledWith(mockClient, {
      tenantId: "tenant-1",
      accountId: "account-1",
      jobType: "calendar.sync",
      priority: 4,
    });
  });
});
