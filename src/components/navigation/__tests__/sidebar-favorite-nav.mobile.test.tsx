/** @vitest-environment jsdom */

import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { SidebarSection } from "@/lib/nav/sidebar-nav-utils";

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => true,
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@/components/save-state", () => ({
  useSaveFeedback: () => ({ showPersistError: vi.fn() }),
}));

vi.mock("@/app/(main)/_actions/sidebar-favorites", () => ({
  saveSidebarFavorites: async (next: string[]) => ({ ok: true as const, hrefs: next }),
}));

import {
  FavoriteNavProvider,
  FavoriteRowActions,
} from "@/components/navigation/sidebar-favorite-nav";
import { NavDensityProvider } from "@/lib/nav/nav-density-context";
import { buildNavDensityStorageKey } from "@/lib/nav/nav-density";

const sections: SidebarSection[] = [
  {
    id: "alltag",
    label: "Alltag",
    items: [
      { href: "/dashboard/mail", label: "Mail" },
      { href: "/dashboard/tasks", label: "Aufgaben" },
    ],
  },
];

describe("FavoriteRowActions", () => {
  it("rendert keine Favoriten-Sterne mehr", () => {
    render(
      <FavoriteNavProvider sections={sections} initialHrefs={[]}>
        <FavoriteRowActions href="/dashboard/mail" />
      </FavoriteNavProvider>,
    );

    expect(screen.queryByRole("button", { name: "nav.addToFavorites" })).toBeNull();
    expect(screen.queryByRole("button", { name: "nav.removeFromFavorites" })).toBeNull();
  });

  it("blendet Sterne auch mit gespeicherter kompakter Density aus", async () => {
    localStorage.setItem(buildNavDensityStorageKey("user-1"), "compact");
    render(
      <NavDensityProvider userId="user-1" sections={sections}>
        <FavoriteNavProvider sections={sections} initialHrefs={["/dashboard/mail"]}>
          <FavoriteRowActions href="/dashboard/mail" />
        </FavoriteNavProvider>
      </NavDensityProvider>,
    );
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "nav.removeFromFavorites" })).toBeNull();
      expect(screen.queryByRole("button", { name: "nav.addToFavorites" })).toBeNull();
    });
  });
});
