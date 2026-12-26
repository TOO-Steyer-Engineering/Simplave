/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import type { AiDraftView } from "../ai-draft-view";

import { AiDunningPanel } from "../AiDunningPanel";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("@/lib/ai/generate-dunning-draft", () => ({
  generateDunningDraft: vi.fn(),
}));

vi.mock("@/lib/ai/review-actions", () => ({
  reviewAiDraft: vi.fn(),
}));

describe("AiDunningPanel NativeSelect", () => {
  it("legt Border und Padding nur am inneren Select, nicht am Wrapper", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <AiDunningPanel
          customers={[
            {
              customerId: "c1",
              customerName: "ATINEL d.o.o",
              openCount: 4,
              suggestedNextLevel: 1,
              sentDunningCount: 0,
              maxSentDunningLevel: 0,
            },
          ]}
          drafts={[]}
        />
      </I18nProvider>,
    );

    const wrappers = document.querySelectorAll('[data-slot="native-select-wrapper"]');
    expect(wrappers.length).toBe(1);
    for (const wrapper of wrappers) {
      expect(wrapper.className).not.toMatch(/\bborder\b/);
      expect(wrapper.className).not.toMatch(/\bh-9\b/);
      expect(wrapper.className).not.toMatch(/\bpx-2\b/);
    }

    const selects = document.querySelectorAll('[data-slot="native-select"]');
    expect(selects.length).toBe(1);
    for (const select of selects) {
      expect(select.className).toMatch(/\bborder\b/);
    }
  });

  it("zeigt unter dem Kunden-Dropdown nur Entwürfe des gewählten Kunden", () => {
    const drafts: AiDraftView[] = [
      {
        id: "d-hh",
        scope: "dunning",
        output: "Bitte zahlen Sie die Rechnung der Stadtwerke.",
        status: "pending",
        model: "qwen2.5:3b",
        createdAt: "2026-09-19T10:00:00.000Z",
        entityLabel: "Stadtwerke Hamburg AG",
        entityId: "cust-hh",
        dunningLevel: 1,
      },
      {
        id: "d-lzn",
        scope: "dunning",
        output: "Bitte zahlen Sie die Rechnung von Logistikzentrum Nord.",
        status: "pending",
        model: "qwen2.5:3b",
        createdAt: "2026-09-19T10:59:49.000Z",
        entityLabel: "Logistikzentrum Nord GmbH & Co. KG",
        entityId: "cust-lzn",
        dunningLevel: 1,
      },
    ];

    render(
      <I18nProvider locale="de" messages={de}>
        <AiDunningPanel
          customers={[
            {
              customerId: "cust-hh",
              customerName: "Stadtwerke Hamburg AG",
              openCount: 1,
              suggestedNextLevel: 1,
              sentDunningCount: 0,
              maxSentDunningLevel: 0,
            },
            {
              customerId: "cust-lzn",
              customerName: "Logistikzentrum Nord GmbH & Co. KG",
              openCount: 2,
              suggestedNextLevel: 1,
              sentDunningCount: 0,
              maxSentDunningLevel: 0,
            },
          ]}
          drafts={drafts}
        />
      </I18nProvider>,
    );

    expect(screen.getByText("Stadtwerke Hamburg AG")).toBeTruthy();
    expect(screen.queryByText("Logistikzentrum Nord GmbH & Co. KG")).toBeNull();
    expect(screen.getByText(/Rechnung der Stadtwerke/)).toBeTruthy();
    expect(screen.queryByText(/Logistikzentrum Nord\./)).toBeNull();

    fireEvent.change(document.querySelector('[data-slot="native-select"]') as HTMLSelectElement, {
      target: { value: "cust-lzn" },
    });

    expect(screen.getByText("Logistikzentrum Nord GmbH & Co. KG")).toBeTruthy();
    expect(screen.queryByText("Stadtwerke Hamburg AG")).toBeNull();
    expect(screen.getByText(/Logistikzentrum Nord\./)).toBeTruthy();
    expect(screen.queryByText(/Rechnung der Stadtwerke/)).toBeNull();
  });
});
