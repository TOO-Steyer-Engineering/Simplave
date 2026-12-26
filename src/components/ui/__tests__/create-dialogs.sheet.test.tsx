/** @vitest-environment jsdom */

import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AccessInviteUserDialog } from "@/app/(main)/settings/access/AccessInviteUserDialog";
import { AccessTaskAssignmentDialog } from "@/app/(main)/settings/access/AccessTaskAssignmentDialog";
import { ManageRolesDialog } from "@/app/(main)/settings/access/ManageRolesDialog";
import { LeadCreateDialog } from "@/components/crm/LeadCreateDialog";
import { CreateContactDialog } from "@/components/finance/CreateContactDialog";
import { PartnerContactFormDialog } from "@/components/finance/PartnerContactFormDialog";
import { HrAssetAssignDialog } from "@/components/hr/HrAssetAssignDialog";
import { PlanBudgetScenarioCreateDialog } from "@/components/finance/PlanBudgetScenarioCreateDialog";
import { InventoryWarehouseCreateDialog } from "@/components/inventory/InventoryWarehouseCreateDialog";
import { InventoryMovementCreateDialog } from "@/components/inventory/InventoryMovementCreateDialog";
import { InventoryTransferDialog } from "@/components/inventory/InventoryTransferDialog";
import { InventoryReservationCreateDialog } from "@/components/inventory/InventoryReservationCreateDialog";
import { InventoryCountCreateDialog } from "@/components/inventory/InventoryCountCreateDialog";
import { CalendarComposeDialog } from "@/components/mail/calendar/CalendarComposeDialog";
import { MailTaskDialog } from "@/components/mail/MailTaskDialog";
import { NotePromptDialog } from "@/components/notes/NotePromptDialog";
import { SequenceCreateDialog } from "@/components/settings/sequences/SequenceCreateDialog";
import { SupportTicketCreateDialog } from "@/components/support/SupportTicketCreateDialog";
import { ReceiptScanUploadDialog } from "@/app/(main)/dashboard/finance/belegscan/ReceiptScanUploadDialog";
import { TaskCreateDialog } from "@/components/tasks/TaskCreateDialog";
import { PayrollPeriodCreateDialog } from "@/components/hr/payroll/PayrollPeriodCreateDialog";
import { PayrollAllowanceCreateDialog } from "@/components/hr/payroll/PayrollAllowanceCreateDialog";
import EntryDialog from "@/app/(main)/dashboard/planning/calendar/EntryDialog";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import type { MailAccount } from "@/lib/mail/types";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/regional/RegionalFormattersContext", () => ({
  useRegionalFormatters: () => ({ date: (value: string) => value }),
}));
vi.mock("@/app/(main)/dashboard/crm/actions", () => ({
  createLeadFromDialog: vi.fn(),
}));
vi.mock("@/app/(main)/dashboard/mail/_actions/mail-tasks", () => ({
  createTaskFromMailMessage: vi.fn(),
}));
vi.mock("@/app/(main)/dashboard/tasks/_actions/tenant-tasks", () => ({
  createTaskFromDialog: vi.fn(),
}));
vi.mock("@/app/(main)/dashboard/tasks/_actions/task-attachments", () => ({
  uploadTaskAttachment: vi.fn(),
  uploadTaskAttachments: vi.fn(),
}));
vi.mock("@/app/(main)/settings/access/actions", () => ({
  inviteManagedUserAction: vi.fn(),
  createTenantRole: vi.fn(),
  renameTenantRole: vi.fn(),
  deleteTenantRole: vi.fn(),
}));
vi.mock("@/app/(main)/settings/modules/tasks/actions", () => ({
  saveTasksModuleSettings: vi.fn().mockResolvedValue({ ok: true }),
}));
vi.mock("@/app/(main)/settings/modules/tasks/status-actions", () => ({
  createTenantTaskStatus: vi.fn(),
  renameTenantTaskStatus: vi.fn(),
  reorderTenantTaskStatuses: vi.fn(),
  deleteTenantTaskStatus: vi.fn(),
}));
vi.mock("@/app/(main)/settings/modules/sequences/sequence-dialog-actions", () => ({
  createSequenceFromDialog: vi.fn(),
}));
vi.mock("@/app/(main)/dashboard/finance/contacts/actions", () => ({
  createPartnerContact: vi.fn(),
  updatePartnerContact: vi.fn(),
}));
vi.mock("@/app/(main)/dashboard/inventory/articles/actions", () => ({
  createWarehouseAction: vi.fn(),
  createMovementAction: vi.fn(),
  transferStockAction: vi.fn(),
  createReservationAction: vi.fn(),
  createStockCountAction: vi.fn(),
}));
vi.mock("@/app/(main)/dashboard/inventory/assets/actions", () => ({
  assignAssetAction: vi.fn(),
}));
vi.mock("@/app/(main)/dashboard/finance/plan-budget/actions", () => ({
  createPlanBudgetScenarioAction: vi.fn(),
  createPlanBudgetLineAction: vi.fn(),
  updatePlanBudgetLineAction: vi.fn(),
}));
vi.mock("@/app/(main)/dashboard/finance/belegscan/actions", () => ({
  answerReceiptScanAction: vi.fn(),
  classifyReceiptScanSceneAction: vi.fn(),
  confirmReceiptScanAction: vi.fn(),
  discardReceiptScanAction: vi.fn(),
  getReceiptScanAction: vi.fn(),
  retryReceiptScanAction: vi.fn(),
  switchReceiptScanToManualAction: vi.fn(),
  updateReceiptScanFieldsAction: vi.fn(),
  uploadReceiptScanAction: vi.fn(),
  createManualReceiptScanAction: vi.fn(),
  attachReceiptScanFileAction: vi.fn(),
}));
vi.mock("@/components/ui/date-picker", () => ({
  DatePicker: () => null,
}));

function wrap(ui: ReactNode) {
  return <I18nProvider locale="de" messages={de}>{ui}</I18nProvider>;
}

function expectRightSheet() {
  const sheet = document.querySelector('[data-slot="sheet-content"]');
  expect(sheet).toBeTruthy();
  expect(sheet?.getAttribute("data-side")).toBe("right");
  expect(document.querySelector(".form-dialog-shell")).toBeNull();
}

describe("kurze Create-Flows als rechte Leiste", () => {
  it("öffnet neuen Lead rechts", () => {
    render(
      wrap(
        <LeadCreateDialog
          open
          onOpenChange={() => {}}
          stages={[
            {
              id: "s1",
              stage_key: "new",
              label: "Neu",
              sort_order: 1,
              is_won: false,
              is_lost: false,
              default_probability: 10,
            },
          ]}
          ownerOptions={[{ user_id: "u1", label: "Ada" }]}
          defaultStageId="s1"
          defaultOwnerUserId="u1"
        />,
      ),
    );
    expectRightSheet();
    expect(screen.getByText(de.crm.leads.newLead)).toBeTruthy();
  });

  it("öffnet neuen Termin rechts", () => {
    const account: MailAccount = {
      id: "a1",
      kind: "personal",
      provider: "microsoft365_graph",
      display_name: "Ada",
      email_address: "ada@example.com",
      sync_enabled: true,
      sync_mode: "push",
      status: "active",
      last_error: null,
      last_sync_at: null,
      use_role: "owner",
    };
    render(
      wrap(
        <CalendarComposeDialog
          open
          onOpenChange={() => {}}
          accounts={[account]}
          prefill={null}
          focusDate={new Date("2026-09-07T10:00:00.000Z")}
          onCreated={() => {}}
        />,
      ),
    );
    expectRightSheet();
    expect(screen.getByText(de.mail.calendar.newEvent)).toBeTruthy();
  });

  it("öffnet Mail-Aufgabe rechts", () => {
    render(
      wrap(
        <MailTaskDialog
          open
          onOpenChange={() => {}}
          messageId="m1"
          defaultTitle="Betreff"
          defaultDescription="Text"
          context={{
            assigneeOptions: [{ userId: "u1", displayName: "Ada" }],
            currentUserId: "u1",
            canAssignToOthers: true,
          }}
        />,
      ),
    );
    expectRightSheet();
    expect(screen.getByText(de.mail.task.dialogTitle)).toBeTruthy();
  });

  it("öffnet Support-Ticket rechts", () => {
    render(
      wrap(
        <SupportTicketCreateDialog open onOpenChange={() => {}} />,
      ),
    );
    expectRightSheet();
    expect(screen.getByText(de.support.tickets.new.title)).toBeTruthy();
  });

  it("öffnet Nummernkreis anlegen rechts", () => {
    render(
      wrap(
        <SequenceCreateDialog
          open
          onOpenChange={() => {}}
          sites={[]}
          scopeMode={null}
          module="finance"
        />,
      ),
    );
    expectRightSheet();
    expect(screen.getByText(de.financeSequences.create.dialogTitle)).toBeTruthy();
  });

  it("setzt Nummernkreis-Leiste auf Sheet-Padding und eine Spalte", () => {
    render(
      wrap(
        <SequenceCreateDialog
          open
          onOpenChange={() => {}}
          sites={[]}
          scopeMode={null}
          module="finance"
        />,
      ),
    );

    const label = screen.getByText(de.financeSequences.form.documentType);
    const scroll = label.closest(".overflow-y-auto");
    expect(scroll?.className).toMatch(/\bpx-4\b/);
    expect(scroll?.className.split(/\s+/)).not.toContain("p-1");

    const fields = screen.getByText(`${de.financeSequences.label} *`).closest("div.grid");
    expect(fields?.className.split(/\s+/)).toContain("grid-cols-1");
    expect(fields?.className.split(/\s+/)).not.toContain("lg:grid-cols-2");
  });

  it("öffnet Kontakt anlegen rechts", () => {
    render(
      wrap(
        <CreateContactDialog
          open
          onOpenChange={() => {}}
          customers={[]}
          vendors={[]}
        />,
      ),
    );
    expectRightSheet();
    expect(screen.getByText(de.financeContacts.createDialogTitle)).toBeTruthy();
  });

  it("setzt Kontakt-Leiste auf Sheet-Inset und sichtbare Feldkanten", () => {
    render(
      wrap(
        <CreateContactDialog
          open
          onOpenChange={() => {}}
          customers={[]}
          vendors={[]}
        />,
      ),
    );

    const name = document.getElementById("contact-person-name");
    expect(name?.className).toContain("border-[color:var(--input)]");

    const scroll = name?.closest(".overflow-y-auto");
    expect(scroll?.className).toMatch(/\bpx-4\b/);
    expect(scroll?.className).not.toMatch(/\bp-1\b/);
  });

  it("lässt nested Kontakt-Dialog als Modal", () => {
    render(
      wrap(
        <PartnerContactFormDialog
          mode="draft"
          partyType="customer"
          open
          onOpenChange={() => {}}
          nested
          onDraftSaved={() => {}}
        />,
      ),
    );
    expect(document.querySelector('[data-slot="sheet-content"]')).toBeNull();
    expect(document.querySelector(".form-dialog-shell")).toBeTruthy();
  });

  it("öffnet Lager anlegen rechts", () => {
    render(
      wrap(
        <InventoryWarehouseCreateDialog open onOpenChange={() => {}} locations={[]} />,
      ),
    );
    expectRightSheet();
    expect(screen.getByText(de.inventory.createWarehouse)).toBeTruthy();
  });

  it("öffnet Bewegung buchen rechts", () => {
    render(
      wrap(
        <InventoryMovementCreateDialog
          open
          onOpenChange={() => {}}
          articles={[]}
          warehouses={[]}
        />,
      ),
    );
    expectRightSheet();
    expect(screen.getByText(de.inventory.createMovement)).toBeTruthy();
  });

  it("öffnet Umlagern rechts", () => {
    render(
      wrap(
        <InventoryTransferDialog
          open
          onOpenChange={() => {}}
          articles={[]}
          warehouses={[]}
        />,
      ),
    );
    expectRightSheet();
    expect(screen.getByRole("heading", { name: de.inventory.transferStock })).toBeTruthy();
  });

  it("öffnet Reservierung anlegen rechts", () => {
    render(
      wrap(
        <InventoryReservationCreateDialog
          open
          onOpenChange={() => {}}
          articles={[]}
          warehouses={[]}
        />,
      ),
    );
    expectRightSheet();
    expect(screen.getByText(de.inventory.createReservation)).toBeTruthy();
  });

  it("öffnet Inventur starten rechts", () => {
    render(
      wrap(
        <InventoryCountCreateDialog open onOpenChange={() => {}} warehouses={[]} />,
      ),
    );
    expectRightSheet();
    expect(screen.getByRole("heading", { name: de.inventory.createCount })).toBeTruthy();
  });

  it("legt Lager-Felder einspaltig mit Sheet-Padding und 32px-Chrome", () => {
    render(
      wrap(
        <InventoryWarehouseCreateDialog open onOpenChange={() => {}} locations={[]} />,
      ),
    );

    const code = document.getElementById("warehouse_code");
    const name = document.getElementById("warehouse_name");
    expect(code).not.toBeNull();
    expect(name).not.toBeNull();

    for (const field of [code, name]) {
      expect(field?.className).toMatch(/\bmin-h-8\b/);
      expect(field?.className).toContain("rounded-[5px]");
      expect(field?.className).toMatch(/\bappearance-none\b/);
      expect(field?.className).toContain("border-[color:var(--input)]");
    }

    const grid = code?.parentElement?.parentElement;
    expect(grid?.className).toMatch(/\bgrid\b/);
    expect(grid?.className).not.toMatch(/lg:grid-cols-2/);

    const scroll = code?.closest(".overflow-y-auto");
    expect(scroll?.className).toMatch(/\bpx-4\b/);
    expect(scroll?.className.split(/\s+/)).not.toContain("p-1");

    const inner = scroll?.firstElementChild;
    expect(inner?.className).toMatch(/\bgap-4\b/);
    expect(inner?.className.split(/\s+/)).not.toContain("gap-8");
  });

  it("öffnet Asset-Zuweisung rechts", () => {
    render(
      wrap(
        <HrAssetAssignDialog
          open
          onOpenChange={() => {}}
          employees={[]}
          asset={{
            id: "a1",
            asset_category_id: "c1",
            asset_number: "AS-1",
            name: "Laptop",
            description: null,
            manufacturer: null,
            model: null,
            serial_number: null,
            purchase_date: null,
            purchase_price: null,
            warranty_until: null,
            status: "IN_STOCK",
            notes: null,
            extra_data: null,
          }}
        />,
      ),
    );
    expectRightSheet();
    expect(screen.getByText(de.dashboard.personnel.hrCore.assets.assign)).toBeTruthy();
  });

  it("öffnet Notiz-Prompt rechts", () => {
    render(
      wrap(
        <NotePromptDialog
          open
          title="Umbenennen"
          initialValue="Notiz"
          onSubmit={() => {}}
          onClose={() => {}}
        />,
      ),
    );
    expectRightSheet();
    expect(screen.getByText("Umbenennen")).toBeTruthy();
  });

  it("öffnet Belegscan rechts", () => {
    render(
      wrap(<ReceiptScanUploadDialog open onOpenChange={() => {}} aiEnabled />),
    );
    expectRightSheet();
    expect(screen.getByText(de.finance.receiptScan.heroTitle)).toBeTruthy();
  });

  it("öffnet Benutzer hinzufügen rechts", () => {
    render(
      wrap(
        <AccessInviteUserDialog
          open
          onOpenChange={() => {}}
          roles={[]}
          onCreated={() => {}}
        />,
      ),
    );
    expectRightSheet();
    expect(screen.getByText(de.settings.access.invite.dialogTitle)).toBeTruthy();
  });

  it("öffnet Rollen verwalten rechts", () => {
    render(wrap(<ManageRolesDialog open onOpenChange={() => {}} roles={[]} />));
    expectRightSheet();
    expect(screen.getByText(de.settings.access.roleDialog.title)).toBeTruthy();
  });

  it("öffnet Aufgaben-Zuweisung rechts", () => {
    render(
      wrap(
        <AccessTaskAssignmentDialog
          open
          onOpenChange={() => {}}
          initial={{ tasks_assignment_policy: "all_members" }}
          statuses={[]}
          canManageStatuses={false}
          taskCountsByStatus={{}}
        />,
      ),
    );
    expectRightSheet();
    expect(screen.getByText(de.settings.access.actions.taskAssignment)).toBeTruthy();
  });

  it("öffnet Atlas-Aufgabe anlegen rechts", () => {
    render(
      wrap(
        <TaskCreateDialog
          open
          onOpenChange={() => {}}
          assigneeOptions={[]}
          linkOptions={[]}
          currentUserId="u1"
          canAssignToOthers
        />,
      ),
    );
    expectRightSheet();
    expect(screen.getByText(de.dashboard.tasks.create.dialogTitle)).toBeTruthy();
  });

  it("öffnet Planversion anlegen rechts", () => {
    render(wrap(<PlanBudgetScenarioCreateDialog open onOpenChange={() => {}} />));
    expectRightSheet();
    expect(screen.getByText(de.finance.planBudget.scenarioSectionTitle)).toBeTruthy();
  });

  it("öffnet neue Abrechnungsperiode rechts", () => {
    render(
      wrap(
        <PayrollPeriodCreateDialog
          open
          onOpenChange={() => {}}
          legalEntities={[{ id: "le1", name: "DEMOCompany" }]}
          onCreate={() => {}}
        />,
      ),
    );
    expectRightSheet();
    expect(screen.getByRole("heading", { name: de.dashboard.personnel.hrCore.payroll.periodsSection.newPeriod })).toBeTruthy();
  });

  it("öffnet Zulage anlegen rechts und einspaltig", () => {
    render(
      wrap(
        <PayrollAllowanceCreateDialog
          open
          onOpenChange={() => {}}
          employees={[{ id: "e1", first_name: "Max", last_name: "Mustermann" }]}
          onCreate={() => {}}
        />,
      ),
    );
    expectRightSheet();
    expect(screen.getByRole("heading", { name: de.dashboard.personnel.hrCore.payroll.allowances.create })).toBeTruthy();
    expect(document.querySelector(".sm\\:grid-cols-2")).toBeNull();
  });

  it("öffnet Planungseintrag rechts", () => {
    render(
      wrap(
        <EntryDialog
          open={{
            id: null,
            employeeId: "e1",
            employeeLabel: "Max Mustermann",
            startDate: "2026-09-08",
            endDate: "2026-09-08",
            systemCode: "SICK",
            projectId: null,
            note: "",
            costCenterId: "cc1",
            plannedHours: "",
          }}
          setOpen={() => {}}
          isPending={false}
          selectedProjectId=""
          projects={[]}
          costCenters={[{ id: "cc1", label: "1000 — Allgemein" }]}
          systemTypes={[
            {
              system_type_id: "s1",
              code: "SICK",
              label: "Krank",
              allows_project: false,
              sort_order: 1,
              is_enabled: true,
              is_favorite: false,
            },
          ]}
          onDelete={async () => {}}
          onSave={async () => ({ ok: true })}
        />,
      ),
    );
    expectRightSheet();
    expect(screen.getByRole("heading", { name: "Max Mustermann" })).toBeTruthy();
    expect(screen.getByText(de.calendar.scheduler.titleNew)).toBeTruthy();
  });
});
