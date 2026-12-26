/** @vitest-environment jsdom */

import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const mockUseSearchParams = vi.fn(() => new URLSearchParams());

vi.mock("next/navigation", () => ({
  useSearchParams: () => mockUseSearchParams(),
}));

describe("useListSearchQuery", () => {
  it("returns trimmed q search param", async () => {
    mockUseSearchParams.mockReturnValue(new URLSearchParams("q=+hello+world+"));
    const { useListSearchQuery } = await import("../use-list-search-query");
    const { result } = renderHook(() => useListSearchQuery());
    expect(result.current).toBe("hello world");
  });

  it("returns empty string when q is missing", async () => {
    mockUseSearchParams.mockReturnValue(new URLSearchParams());
    const { useListSearchQuery } = await import("../use-list-search-query");
    const { result } = renderHook(() => useListSearchQuery());
    expect(result.current).toBe("");
  });

  it("returns empty string when q is whitespace only", async () => {
    mockUseSearchParams.mockReturnValue(new URLSearchParams("q=%20%20"));
    const { useListSearchQuery } = await import("../use-list-search-query");
    const { result } = renderHook(() => useListSearchQuery());
    expect(result.current).toBe("");
  });
});
