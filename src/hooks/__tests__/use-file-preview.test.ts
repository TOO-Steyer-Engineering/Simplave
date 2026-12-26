/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useFilePreview } from "../use-file-preview";

describe("useFilePreview", () => {
  it("setzt target nur bei vorschaubarem Namen", () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const { result } = renderHook(() => useFilePreview());

    act(() => {
      result.current.openFile({
        fileName: "archiv.zip",
        previewHref: "/zip",
        downloadHref: "/zip",
      });
    });
    expect(result.current.target).toBeNull();
    expect(click).toHaveBeenCalled();

    act(() => {
      result.current.openFile({
        fileName: "Foto.png",
        previewHref: "/img",
        downloadHref: "/img",
      });
    });
    expect(result.current.target?.fileName).toBe("Foto.png");

    act(() => result.current.close());
    expect(result.current.target).toBeNull();
    click.mockRestore();
  });

  it("schließt den Dialog beim Wechsel zu nicht-vorschaubarem Typ", () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const { result } = renderHook(() => useFilePreview());

    act(() => {
      result.current.openFile({
        fileName: "Foto.png",
        previewHref: "/img",
        downloadHref: "/img",
      });
    });
    expect(result.current.target?.fileName).toBe("Foto.png");

    act(() => {
      result.current.openFile({
        fileName: "archiv.zip",
        previewHref: "/zip",
        downloadHref: "/zip",
      });
    });
    expect(result.current.target).toBeNull();
    expect(click).toHaveBeenCalled();

    click.mockRestore();
  });
});
