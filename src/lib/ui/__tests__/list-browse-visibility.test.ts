import { describe, expect, it } from "vitest";
import {
  defaultColumnVisibility,
  mergeStoredVisibility,
} from "../list-browse-table";

describe("list browse visibility (hydration-safe)", () => {
  const columns = [
    { id: "name", defaultVisible: true },
    { id: "status", defaultVisible: true },
    { id: "hidden", defaultVisible: false },
  ];

  it("defaultColumnVisibility uses only column defaults, never storage", () => {
    expect(defaultColumnVisibility(columns)).toEqual({
      name: true,
      status: true,
      hidden: false,
    });
  });

  it("mergeStoredVisibility overlays stored keys onto defaults", () => {
    expect(mergeStoredVisibility(defaultColumnVisibility(columns), { status: false })).toEqual({
      name: true,
      status: false,
      hidden: false,
    });
  });

  it("mergeStoredVisibility ignores unknown keys", () => {
    expect(
      mergeStoredVisibility(defaultColumnVisibility(columns), { unknown: false } as never),
    ).toEqual({
      name: true,
      status: true,
      hidden: false,
    });
  });
});
