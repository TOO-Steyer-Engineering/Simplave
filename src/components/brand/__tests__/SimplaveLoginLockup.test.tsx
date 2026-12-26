/** @vitest-environment jsdom */

import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AuthFlowShell } from "@/components/auth/AuthFlowShell";
import { SimplaveLoginLockup } from "@/components/brand/SimplaveLoginLockup";

const lockupSvg = readFileSync(
  path.join(process.cwd(), "public/simplave-login-lockup.svg"),
  "utf8",
);
describe("SimplaveLoginLockup", () => {
  it("lässt die Sequenz aus der SVG-Datei unverändert und zeigt auf schmalen Screens die Wortmarke", () => {
    expect(lockupSvg).toContain("5.806308s");
    expect(lockupSvg).toContain("infinite");

    const { container } = render(<SimplaveLoginLockup svg={lockupSvg} />);

    expect(container.querySelector("#Fav_mark_big")).toBeTruthy();
    expect(container.innerHTML).toContain("5.806308s");
    // Stehende Wortmarke ist eingebettet, damit ihre Farben der Firmenfarbe folgen.
    expect(container.querySelector(".simplave-login-lockup__still [data-brand-logo] svg")).toBeTruthy();
    expect(container.querySelector(".simplave-login-lockup__still")?.innerHTML).toContain("var(--brand-logo-soft");
    expect(screen.getByRole("img", { name: "simplave" })).toBeTruthy();
  });

  it("zeigt beim 2FA-Schritt nur die stehende Wortmarke", () => {
    const { container } = render(<SimplaveLoginLockup variant="mfa" />);

    expect(container.querySelector(".simplave-login-lockup__still [data-brand-logo] svg")).toBeTruthy();
    expect(container.querySelector(".simplave-login-lockup__stage")).toBeNull();
    expect(container.innerHTML).not.toContain("1.917966s");
  });

  it("wartet zwei Sekunden, bevor die Login-Sequenz abspielt", () => {
    const css = readFileSync(
      path.join(process.cwd(), "src/components/brand/simplave-login-lockup.css"),
      "utf8",
    );
    expect(css).toContain("animation-delay: 2s !important");
  });

  it("bleibt auf dem Login und nicht auf den übrigen Auth-Seiten", () => {
    const login = render(
      <AuthFlowShell logo={<SimplaveLoginLockup svg={lockupSvg} />}>
        <p>Login</p>
      </AuthFlowShell>,
    );
    expect(login.container.querySelector("#Fav_mark_big")).toBeTruthy();

    const other = render(
      <AuthFlowShell>
        <p>Reset</p>
      </AuthFlowShell>,
    );
    expect(other.container.querySelector("#Fav_mark_big")).toBeNull();
  });
});
