/** @vitest-environment jsdom */

import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

import { LoginCredentialsForm } from "../LoginCredentialsForm";

describe("LoginCredentialsForm", () => {
  it("gibt E-Mail und Passwort dieselbe Höhe, Kante und Fokusmarkierung", () => {
    const { container } = render(
      <LoginCredentialsForm formAction={() => undefined} />,
    );

    const email = container.querySelector<HTMLInputElement>("#email");
    const password = container.querySelector<HTMLInputElement>("#password");

    expect(email).toBeTruthy();
    expect(password).toBeTruthy();

    for (const field of [email, password]) {
      expect(field?.className).toMatch(/\bh-10\b/);
      expect(field?.className).toMatch(/\bmin-h-10\b/);
      expect(field?.className).not.toMatch(/\bh-8\b/);
      expect(field?.className).toContain("border-[color:var(--shell-border-strong)]");
      expect(field?.className).toMatch(/\bfocus-visible:outline-2\b/);
      expect(field?.className).toMatch(/\bselection:bg-primary\b/);
    }
  });

  it("nutzt den Installer-Primär-CTA mit fester Hintergrundfarbe", () => {
    const { container } = render(
      <LoginCredentialsForm formAction={() => undefined} />,
    );

    const submit = container.querySelector<HTMLButtonElement>('button[type="submit"]');
    expect(submit?.className).toContain("installer-primary-solid");
  });
});
