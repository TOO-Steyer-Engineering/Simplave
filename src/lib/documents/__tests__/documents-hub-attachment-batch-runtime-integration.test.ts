import { describe, it, expect } from "vitest";
import {
  hubBatchMetadataRuntimeFetchResultToIntegrationResult,
  interpretHubBatchMetadataIntegrationPreconditions,
} from "../documents-hub-attachment-batch-runtime-integration";

describe("documents-hub-attachment-batch-runtime-integration", () => {
  it("interpretHubBatchMetadataIntegrationPreconditions: Gate-Reihenfolge", () => {
    expect(
      interpretHubBatchMetadataIntegrationPreconditions({
        hasUser: false,
        documentsPlatformHubAccess: true,
        tenantId: "t",
        documentsModuleEnabled: true,
      })
    ).toEqual({ proceed: false, result: { ok: false, error: "auth" } });

    expect(
      interpretHubBatchMetadataIntegrationPreconditions({
        hasUser: true,
        documentsPlatformHubAccess: false,
        tenantId: "t",
        documentsModuleEnabled: true,
      })
    ).toEqual({ proceed: false, result: { ok: false, error: "forbidden" } });

    expect(
      interpretHubBatchMetadataIntegrationPreconditions({
        hasUser: true,
        documentsPlatformHubAccess: true,
        tenantId: null,
        documentsModuleEnabled: true,
      })
    ).toEqual({ proceed: false, result: { ok: false, error: "no_tenant" } });

    expect(
      interpretHubBatchMetadataIntegrationPreconditions({
        hasUser: true,
        documentsPlatformHubAccess: true,
        tenantId: "t",
        documentsModuleEnabled: false,
      })
    ).toEqual({ proceed: false, result: { ok: false, error: "module_disabled" } });

    expect(
      interpretHubBatchMetadataIntegrationPreconditions({
        hasUser: true,
        documentsPlatformHubAccess: true,
        tenantId: "t",
        documentsModuleEnabled: true,
      })
    ).toEqual({ proceed: true, tenantId: "t" });
  });

  it("hubBatchMetadataRuntimeFetchResultToIntegrationResult mappt Fetch-Codes", () => {
    expect(
      hubBatchMetadataRuntimeFetchResultToIntegrationResult({
        ok: false,
        code: "limit_exceeded",
        message: "x",
      })
    ).toEqual({ ok: false, error: "limit_exceeded", message: "x" });

    expect(
      hubBatchMetadataRuntimeFetchResultToIntegrationResult({
        ok: false,
        code: "database_error",
        message: "db",
      })
    ).toEqual({ ok: false, error: "database_error", message: "db" });

    expect(
      hubBatchMetadataRuntimeFetchResultToIntegrationResult({
        ok: true,
        response: { slices: [] },
        partial: false,
        missingFileIds: [],
      })
    ).toEqual({
      ok: true,
      response: { slices: [] },
      partial: false,
      missingFileIds: [],
    });
  });
});
