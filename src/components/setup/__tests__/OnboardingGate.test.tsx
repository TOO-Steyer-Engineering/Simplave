// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

let pathname = "/dashboard";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

import { OnboardingGate } from "../OnboardingGate";

const replace = vi.fn();

describe("OnboardingGate", () => {
  const original = window.location;
  Object.defineProperty(window, "location", { configurable: true, value: { ...original, replace } });
  afterEach(() => {
    replace.mockClear();
    pathname = "/dashboard";
  });

  it("wechselt hart zum Onboarding, solange die Einrichtung aussteht", () => {
    render(<OnboardingGate required />);
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith("/onboarding");
  });

  it("leitet nur einmal um, auch wenn neu gerendert wird", () => {
    const { rerender } = render(<OnboardingGate required />);
    pathname = "/today";
    rerender(<OnboardingGate required />);
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it("bleibt auf dem Onboarding und ohne ausstehende Einrichtung still", () => {
    pathname = "/onboarding";
    render(<OnboardingGate required />);
    pathname = "/dashboard";
    render(<OnboardingGate required={false} />);
    expect(replace).not.toHaveBeenCalled();
  });
});
