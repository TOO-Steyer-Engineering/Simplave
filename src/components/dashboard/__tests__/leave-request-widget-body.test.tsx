/** @vitest-environment jsdom */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import { LeaveRequestWidgetBody } from "@/components/dashboard/LeaveRequestWidgetBody";

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (!init || init.method === "GET" || !init.method) {
        return new Response(
          JSON.stringify({
            leaveTypes: [
              {
                id: "lt1",
                code: "PAID",
                name: "Urlaub",
                color: "#0a0",
                category: "PAID",
                requires_reason: false,
                is_paid: true,
              },
            ],
            balances: [
              {
                id: "b1",
                year: new Date().getFullYear(),
                entitlement: 30,
                used: 5,
                carried_over: 0,
                adjustment: 0,
                // Supabase embeds the relation under the table name.
                hr_core_leave_types: { name: "Urlaub", category: "PAID" },
              },
            ],
            requests: [],
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      return new Response(JSON.stringify({ success: true, type: "leave" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    })
  );
});

describe("LeaveRequestWidgetBody", () => {
  it("renders the loaded leave type", async () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <LeaveRequestWidgetBody />
      </I18nProvider>
    );
    await waitFor(() =>
      expect(screen.getAllByText("Urlaub").length).toBeGreaterThan(0)
    );
  });

  it("shows the remaining paid balance from the embedded relation", async () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <LeaveRequestWidgetBody />
      </I18nProvider>
    );
    // entitlement 30 + carried_over 0 + adjustment 0 - used 5 = 25
    await waitFor(() => expect(screen.getByText("25")).toBeTruthy());
  });
});
