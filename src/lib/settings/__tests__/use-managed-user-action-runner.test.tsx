/** @vitest-environment jsdom */

import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  resolveManagedUserErrorMessage,
  useManagedUserActionRunner,
} from "../use-managed-user-action-runner";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

const toastSuccess = vi.fn();
const toastError = vi.fn();
vi.mock("@/lib/ui/app-toast", () => ({
  appToast: { success: (...args: unknown[]) => toastSuccess(...args), error: (...args: unknown[]) => toastError(...args) },
}));

describe("resolveManagedUserErrorMessage", () => {
  const t = (key: string) =>
    ({
      "settings.access.errors.role_not_found": "Die Rolle wurde nicht gefunden.",
      "settings.access.errors.managed_user_action_failed": "Die Aktion ist fehlgeschlagen. Bitte erneut versuchen.",
    })[key] ?? key;

  it("resolves a known error code to its mapped message", () => {
    expect(resolveManagedUserErrorMessage(t, "role_not_found")).toBe("Die Rolle wurde nicht gefunden.");
  });

  it("falls back to the generic action-failed message for an unmapped code", () => {
    expect(resolveManagedUserErrorMessage(t, "some_unknown_code")).toBe(
      "Die Aktion ist fehlgeschlagen. Bitte erneut versuchen.",
    );
  });

  it("falls back to the raw code if even the generic fallback message is missing", () => {
    const bareT = (key: string) => key;
    expect(resolveManagedUserErrorMessage(bareT, "some_unknown_code")).toBe("some_unknown_code");
  });
});

describe("useManagedUserActionRunner", () => {
  beforeEach(() => {
    refresh.mockClear();
    toastSuccess.mockClear();
    toastError.mockClear();
  });

  it("shows a success toast and refreshes on an ok result", async () => {
    const { result } = renderHook(() => useManagedUserActionRunner());

    await act(async () => {
      await result.current.runManagedUserAction(async () => ({ status: "ok" }), {
        successMessage: "Gespeichert.",
        errorMessage: (code) => code,
      });
    });

    expect(toastSuccess).toHaveBeenCalledWith("Gespeichert.");
    expect(toastError).not.toHaveBeenCalled();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(result.current.partialFailure).toBeNull();
  });

  it("shows an error toast and does not refresh on an error result", async () => {
    const { result } = renderHook(() => useManagedUserActionRunner());

    await act(async () => {
      await result.current.runManagedUserAction(
        async () => ({ status: "error", code: "role_not_found", message: "role_not_found" }),
        { successMessage: "Gespeichert.", errorMessage: (code) => `error:${code}` },
      );
    });

    expect(toastError).toHaveBeenCalledWith("error:role_not_found");
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
    expect(result.current.partialFailure).toBeNull();
  });

  it("surfaces a persistent partial failure and still refreshes on changed_audit_failed", async () => {
    const { result } = renderHook(() => useManagedUserActionRunner());

    await act(async () => {
      await result.current.runManagedUserAction(
        async () => ({ status: "changed_audit_failed", code: "audit_failed", message: "audit_failed" }),
        { successMessage: "Gespeichert.", errorMessage: (code) => `error:${code}` },
      );
    });

    expect(toastSuccess).not.toHaveBeenCalled();
    expect(toastError).not.toHaveBeenCalled();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(result.current.partialFailure).toEqual({ code: "audit_failed", message: "error:audit_failed" });

    act(() => result.current.dismissPartialFailure());
    await waitFor(() => expect(result.current.partialFailure).toBeNull());
  });

  it("resets pending to false even if the action throws", async () => {
    const { result } = renderHook(() => useManagedUserActionRunner());

    await act(async () => {
      await expect(
        result.current.runManagedUserAction(
          async () => {
            throw new Error("boom");
          },
          { successMessage: "Gespeichert.", errorMessage: (code) => code },
        ),
      ).rejects.toThrow("boom");
    });

    expect(result.current.pending).toBe(false);
  });
});
