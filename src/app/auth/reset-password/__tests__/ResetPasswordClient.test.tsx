/** @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const verifyOtp = vi.fn();
vi.mock("@/lib/database/browser", () => ({
  createClient: () => ({
    auth: {
      verifyOtp: (...args: unknown[]) => verifyOtp(...args),
      exchangeCodeForSession: vi.fn(),
      setSession: vi.fn(),
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      updateUser: vi.fn(),
      signOut: vi.fn(),
    },
  }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("next/image", () => ({
  default: (props: { alt?: string }) => <img alt={props.alt ?? ""} />,
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

import ResetPasswordClient from "../ResetPasswordClient";

describe("ResetPasswordClient", () => {
  beforeEach(() => {
    verifyOtp.mockReset().mockResolvedValue({ error: null });
    window.history.replaceState(
      {},
      "",
      "/auth/reset-password?token_hash=tok_abc&type=recovery",
    );
  });

  it("does not consume the recovery token until the user confirms", async () => {
    render(<ResetPasswordClient />);

    expect(
      await screen.findByRole("button", { name: "auth.resetPassword.confirmContinue" }),
    ).toBeTruthy();
    expect(verifyOtp).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", { name: "auth.resetPassword.confirmContinue" }),
    );

    await waitFor(() =>
      expect(verifyOtp).toHaveBeenCalledWith({
        type: "recovery",
        token_hash: "tok_abc",
      }),
    );
    expect(await screen.findByLabelText("auth.resetPassword.passwordLabel")).toBeTruthy();
  });
});
