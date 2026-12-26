import { describe, expect, it } from "vitest";

import { createSelfHostedDirectFetch } from "@/lib/database/self-hosted-fetch";

describe("createSelfHostedDirectFetch", () => {
  const routing = {
    gotrueUrl: "http://127.0.0.1:9999",
    postgrestUrl: "http://127.0.0.1:54321",
    storageUrl: "http://127.0.0.1:5005",
  };

  it("rewrites rest proxy URLs to PostgREST", async () => {
    let captured = "";
    const fetchMock = async (input: RequestInfo | URL) => {
      captured = typeof input === "string" ? input : input.toString();
      return new Response("[]", { status: 200 });
    };
    const directFetch = createSelfHostedDirectFetch(routing, fetchMock);
    await directFetch(
      "http://127.0.0.1:3500/api/database/rest/v1/tenants?select=id&limit=1",
    );
    expect(captured).toBe("http://127.0.0.1:54321/tenants?select=id&limit=1");
  });

  it("rewrites auth proxy URLs to GoTrue", async () => {
    let captured = "";
    const fetchMock = async (input: RequestInfo | URL) => {
      captured = typeof input === "string" ? input : input.toString();
      return new Response("{}", { status: 200 });
    };
    const directFetch = createSelfHostedDirectFetch(routing, fetchMock);
    await directFetch("http://127.0.0.1:3500/api/database/auth/v1/admin/users/abc");
    expect(captured).toBe("http://127.0.0.1:9999/admin/users/abc");
  });
});
