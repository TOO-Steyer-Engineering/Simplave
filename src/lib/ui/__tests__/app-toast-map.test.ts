import { describe, expect, it, vi } from "vitest";
import { mapAppToastToAddOptions } from "@/lib/ui/app-toast-map";
import { APP_TOAST_DISPLAY_DURATION_MS } from "@/lib/ui/app-toast-options";

describe("mapAppToastToAddOptions", () => {
  it("mappt action.label auf actionProps.children", () => {
    const onClick = vi.fn();
    const mapped = mapAppToastToAddOptions("success", "Gespeichert", {
      description: "Alles ok",
      action: { label: "Rückgängig", onClick },
    });
    expect(mapped).toMatchObject({
      title: "Gespeichert",
      description: "Alles ok",
      type: "success",
      timeout: APP_TOAST_DISPLAY_DURATION_MS,
      actionProps: { children: "Rückgängig" },
    });
    mapped.actionProps?.onClick?.({} as never);
    expect(onClick).toHaveBeenCalled();
  });

  it("nutzt duration-Override", () => {
    expect(mapAppToastToAddOptions("error", "X", { duration: 8000 }).timeout).toBe(8000);
  });
});

describe("toast managers", () => {
  it("exportiert zwei getrennte Manager-Instanzen", async () => {
    const { feedbackToast, notificationToast } = await import("@/lib/ui/toast-managers");
    expect(feedbackToast).not.toBe(notificationToast);
    expect(typeof feedbackToast.add).toBe("function");
    expect(typeof notificationToast.add).toBe("function");
  });
});
