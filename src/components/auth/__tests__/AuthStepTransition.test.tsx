/** @vitest-environment jsdom */

import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AuthStepTransition } from "../AuthStepTransition";

describe("AuthStepTransition", () => {
  it("setzt inert auf dem inaktiven Schritt, damit MFA-Fokus nicht hinter aria-hidden liegt", () => {
    render(
      <AuthStepTransition
        step="credentials"
        credentials={<div>Anmelden</div>}
        mfa={<input aria-label="otp" id="otp-input" />}
      />,
    );

    const hidden = screen.getByLabelText("otp").closest("[inert], [aria-hidden='true']");
    expect(hidden).toBeTruthy();
    expect(hidden?.hasAttribute("inert")).toBe(true);
  });
});
