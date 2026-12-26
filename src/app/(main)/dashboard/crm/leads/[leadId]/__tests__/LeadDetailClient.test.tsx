/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import { ShellHeaderInsetProvider } from "@/components/shell/ShellHeaderInset";
import type { CrmLeadRow } from "@/lib/crm/types";
import { LeadDetailClient } from "../LeadDetailClient";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
});

const LEAD: CrmLeadRow = {
  id: "lead-1",
  company: "Wohnquartier Elmshorn",
  contact_name: "Anna Beispiel",
  email: "wohnquartier.elmshorn@anfrage.example",
  phone: "+49 40 84219-247",
  industry: null,
  location: null,
  owner_user_id: null,
  source: "existing_customer",
  priority: "normal",
  stage_id: "stage-1",
  stage_label: "Verhandlung",
  score: 25,
  score_band: "cold",
  status: "open",
  customer_id: null,
  notes: null,
  inquiry_date: "2026-07-01",
  created_at: "2026-07-01T10:00:00.000Z",
  updated_at: "2026-07-01T10:00:00.000Z",
};

describe("LeadDetailClient", () => {
  it("öffnet die Lead-Ansicht als Seite, nicht als Modal", () => {
    render(
      <ShellHeaderInsetProvider>
        <I18nProvider locale="de" messages={de}>
          <LeadDetailClient
            lead={LEAD}
            activities={[]}
            scoreEvents={[]}
            canWrite={false}
            convertToCustomerAction={async () => undefined}
            convertToOpportunityAction={async () => undefined}
          />
        </I18nProvider>
      </ShellHeaderInsetProvider>,
    );

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Anna Beispiel")).toBeTruthy();
    expect(screen.getByText(de.crm.leads.stage)).toBeTruthy();
    expect(screen.getByText("Verhandlung")).toBeTruthy();
  });
});
