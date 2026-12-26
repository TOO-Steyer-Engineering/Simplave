"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useAreaCreate } from "@/components/shell/AreaCreateContext";
import { LeadCreateDialog } from "@/components/crm/LeadCreateDialog";
import { CustomerFormDialog } from "@/components/finance/CustomerFormDialog";
import { VendorFormDialog } from "@/components/finance/VendorFormDialog";
import { CreateContactDialog } from "@/components/finance/CreateContactDialog";
import {
  FinanceCreditNoteCreateDialog,
  FinanceDunningCreateDialog,
  FinanceInvoiceCreateDialog,
  FinanceOfferCreateDialog,
  FinanceOrderCreateDialog,
} from "@/components/finance/create/FinanceVertriebCreateDialogs";
import {
  FinanceDeliveryNoteCreateDialog,
  FinanceExpenseReceiptCreateDialog,
  FinancePaymentConfirmationCreateDialog,
  FinanceProformaInvoiceCreateDialog,
  FinanceReceiptCreateDialog,
} from "@/components/finance/create/FinanceHubCreateDialogs";
import { FinanceAccountsPayableCreateDialog } from "@/components/finance/create/FinanceAccountsPayableCreateDialog";
import { ProjectCreateDialog } from "@/components/projects/ProjectCreateDialog";
import { useRouter } from "next/navigation";
import { EmployeeFormDialog } from "@/components/hr/EmployeeFormDialog";
import { PayrollAllowanceCreateDialog } from "@/components/hr/payroll/PayrollAllowanceCreateDialog";
import { PayrollPeriodCreateDialog } from "@/components/hr/payroll/PayrollPeriodCreateDialog";
import { createPayrollAllowanceAction } from "@/app/(main)/dashboard/hr/hr-core-payroll/allowance-actions";
import { createPayrollPeriodAction } from "@/app/(main)/dashboard/hr/hr-core-payroll/period-actions";
import { CollectionCreateDialog } from "@/components/work-collections/CollectionCreateDialog";
import { AreaCreateMemberDialog } from "@/components/shell/AreaCreateMemberDialog";
import {
  loadAreaCreateCrmBootstrapAction,
  loadAreaCreateFinanzenBootstrapAction,
  loadAreaCreateOrgBootstrapAction,
  loadAreaCreatePartnerBootstrapAction,
  loadAreaCreatePersonalBootstrapAction,
  loadAreaCreateProjekteBootstrapAction,
  type AreaCreateCrmBootstrap,
  type AreaCreateFinanzenBootstrap,
  type AreaCreateOrgBootstrap,
  type AreaCreatePartnerBootstrap,
  type AreaCreatePersonalBootstrap,
  type AreaCreateProjekteBootstrap,
} from "@/app/(main)/dashboard/_actions/load-area-create-bootstraps";
import { TaskCreateDialog } from "@/components/tasks/TaskCreateDialog";
import { OrgChartDepartmentDialog } from "@/app/(main)/dashboard/org/chart/OrgChartDepartmentDialog";
import { loadAtlasTaskDialogOptions } from "@/lib/ai/atlas-dialog-options";
import { useMailCompose } from "@/components/mail/MailComposeProvider";
import { CalendarComposeDialog } from "@/components/mail/calendar/CalendarComposeDialog";
import type { MailAccount } from "@/lib/mail/types";

function useOpenChange() {
  const { closeAction } = useAreaCreate();
  return (next: boolean) => {
    if (!next) closeAction();
  };
}

export function AreaCreateDialogsCrm() {
  const { activeActionId } = useAreaCreate();
  const onOpenChange = useOpenChange();
  const open = activeActionId === "crm.lead";
  const [boot, setBoot] = useState<AreaCreateCrmBootstrap | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void loadAreaCreateCrmBootstrapAction().then((data) => {
      if (!cancelled) setBoot(data);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!boot) {
    return (
      <LeadCreateDialog
        open={false}
        onOpenChange={onOpenChange}
        stages={[]}
        ownerOptions={[]}
        defaultStageId=""
        defaultOwnerUserId=""
      />
    );
  }

  return (
    <LeadCreateDialog
      open={open}
      onOpenChange={onOpenChange}
      stages={boot.stages}
      ownerOptions={boot.ownerOptions}
      defaultStageId={boot.defaultStageId}
      defaultOwnerUserId={boot.defaultOwnerUserId}
    />
  );
}

export function AreaCreateDialogsPartner() {
  const { activeActionId } = useAreaCreate();
  const onOpenChange = useOpenChange();
  const needsBoot =
    activeActionId === "partner.customer" ||
    activeActionId === "partner.vendor" ||
    activeActionId === "partner.contact";
  const [boot, setBoot] = useState<AreaCreatePartnerBootstrap>({ customers: [], vendors: [] });

  useEffect(() => {
    if (!needsBoot) return;
    let cancelled = false;
    void loadAreaCreatePartnerBootstrapAction().then((data) => {
      if (!cancelled) setBoot(data);
    });
    return () => {
      cancelled = true;
    };
  }, [needsBoot, activeActionId]);

  return (
    <>
      <CustomerFormDialog
        open={activeActionId === "partner.customer"}
        onOpenChange={onOpenChange}
        mode="create"
        navigateOnCreate={false}
      />
      <VendorFormDialog
        open={activeActionId === "partner.vendor"}
        onOpenChange={onOpenChange}
        mode="create"
      />
      <CreateContactDialog
        open={activeActionId === "partner.contact"}
        onOpenChange={onOpenChange}
        customers={boot.customers}
        vendors={boot.vendors}
      />
      <AreaCreateMemberDialog
        open={activeActionId === "partner.member"}
        onOpenChange={onOpenChange}
      />
    </>
  );
}

const VERTRIEB_BELEG_ACTION_IDS = [
  "vertrieb.offer",
  "vertrieb.order",
  "finanzen.invoice",
  "finanzen.creditNote",
  "finanzen.dunning",
  "finanzen.deliveryNote",
] as const;

export function AreaCreateDialogsVertrieb() {
  const { activeActionId } = useAreaCreate();
  const onOpenChange = useOpenChange();
  const needsBoot =
    activeActionId != null &&
    (VERTRIEB_BELEG_ACTION_IDS as readonly string[]).includes(activeActionId);
  const [boot, setBoot] = useState<AreaCreateFinanzenBootstrap>({
    options: { customers: [] },
    vendors: [],
    projects: [],
  });

  useEffect(() => {
    if (!needsBoot) return;
    let cancelled = false;
    void loadAreaCreateFinanzenBootstrapAction().then((data) => {
      if (!cancelled) setBoot(data);
    });
    return () => {
      cancelled = true;
    };
  }, [needsBoot, activeActionId]);

  return (
    <>
      <FinanceOfferCreateDialog
        open={activeActionId === "vertrieb.offer"}
        onOpenChange={onOpenChange}
        options={boot.options}
      />
      <FinanceOrderCreateDialog
        open={activeActionId === "vertrieb.order"}
        onOpenChange={onOpenChange}
        options={boot.options}
      />
      <FinanceDeliveryNoteCreateDialog
        open={activeActionId === "finanzen.deliveryNote"}
        onOpenChange={onOpenChange}
        options={boot.options}
      />
      <FinanceInvoiceCreateDialog
        open={activeActionId === "finanzen.invoice"}
        onOpenChange={onOpenChange}
        options={boot.options}
      />
      <FinanceCreditNoteCreateDialog
        open={activeActionId === "finanzen.creditNote"}
        onOpenChange={onOpenChange}
        options={boot.options}
      />
      <FinanceDunningCreateDialog
        open={activeActionId === "finanzen.dunning"}
        onOpenChange={onOpenChange}
        options={boot.options}
      />
    </>
  );
}

export function AreaCreateDialogsFinanzen() {
  const { activeActionId } = useAreaCreate();
  const onOpenChange = useOpenChange();
  const needsBoot =
    activeActionId != null &&
    ["finanzen.proforma", "finanzen.accountsPayable"].includes(activeActionId);
  const [boot, setBoot] = useState<AreaCreateFinanzenBootstrap>({
    options: { customers: [] },
    vendors: [],
    projects: [],
  });

  useEffect(() => {
    if (!needsBoot) return;
    let cancelled = false;
    void loadAreaCreateFinanzenBootstrapAction().then((data) => {
      if (!cancelled) setBoot(data);
    });
    return () => {
      cancelled = true;
    };
  }, [needsBoot, activeActionId]);

  return (
    <>
      <FinanceProformaInvoiceCreateDialog
        open={activeActionId === "finanzen.proforma"}
        onOpenChange={onOpenChange}
        options={boot.options}
      />
      <FinanceReceiptCreateDialog
        open={activeActionId === "finanzen.receipt"}
        onOpenChange={onOpenChange}
      />
      <FinanceExpenseReceiptCreateDialog
        open={activeActionId === "finanzen.expenseReceipt"}
        onOpenChange={onOpenChange}
      />
      <FinancePaymentConfirmationCreateDialog
        open={activeActionId === "finanzen.paymentConfirmation"}
        onOpenChange={onOpenChange}
      />
      <FinanceAccountsPayableCreateDialog
        open={activeActionId === "finanzen.accountsPayable"}
        onOpenChange={onOpenChange}
        vendors={boot.vendors}
        projects={boot.projects}
      />
    </>
  );
}

export function AreaCreateDialogsProjekte() {
  const { activeActionId } = useAreaCreate();
  const onOpenChange = useOpenChange();
  const pathname = usePathname() ?? "";
  const projectMatch = pathname.match(/^\/dashboard\/projects\/([^/]+)/);
  const defaultProjectId =
    projectMatch?.[1] && projectMatch[1] !== "members" && projectMatch[1] !== "list"
      ? projectMatch[1]
      : "";
  const open = activeActionId === "projekte.project";
  const [boot, setBoot] = useState<AreaCreateProjekteBootstrap>({
    tenantId: "",
    customers: [],
    offers: [],
    orders: [],
    canLinkFinance: false,
  });

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void loadAreaCreateProjekteBootstrapAction().then((data) => {
      if (!cancelled) setBoot(data);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  return (
    <>
      <ProjectCreateDialog
        open={open}
        onOpenChange={onOpenChange}
        tenantId={boot.tenantId}
        customers={boot.customers}
        offers={boot.offers}
        orders={boot.orders}
        canLinkFinance={boot.canLinkFinance}
      />
      <AreaCreateMemberDialog
        open={activeActionId === "projekte.member"}
        onOpenChange={onOpenChange}
        defaultProjectId={defaultProjectId}
      />
    </>
  );
}

export function AreaCreateDialogsPersonal() {
  const router = useRouter();
  const { activeActionId } = useAreaCreate();
  const onOpenChange = useOpenChange();
  const employeeOpen = activeActionId === "personal.employee";
  const periodOpen = activeActionId === "personal.payrollPeriod";
  const allowanceOpen = activeActionId === "personal.payrollAllowance";
  const needsBoot = employeeOpen || periodOpen || allowanceOpen;
  const [boot, setBoot] = useState<AreaCreatePersonalBootstrap>({
    departments: [],
    locations: [],
    managers: [],
    costCenters: [],
    suggestedEmployeeNumber: null,
    payrollLegalEntities: [],
    payrollEmployees: [],
  });

  useEffect(() => {
    if (!needsBoot) return;
    let cancelled = false;
    void loadAreaCreatePersonalBootstrapAction().then((data) => {
      if (!cancelled) setBoot(data);
    });
    return () => {
      cancelled = true;
    };
  }, [needsBoot]);

  return (
    <>
      <EmployeeFormDialog
        open={employeeOpen}
        onOpenChange={onOpenChange}
        mode="create"
        departments={boot.departments}
        locations={boot.locations}
        managers={boot.managers}
        costCenters={boot.costCenters}
        suggestedEmployeeNumber={boot.suggestedEmployeeNumber}
      />
      <PayrollPeriodCreateDialog
        open={periodOpen}
        onOpenChange={onOpenChange}
        legalEntities={boot.payrollLegalEntities}
        onCreate={async (year, month, legalEntityId) => {
          const result = await createPayrollPeriodAction({ year, month, legalEntityId });
          if (!result.ok) return;
          router.refresh();
        }}
      />
      <PayrollAllowanceCreateDialog
        open={allowanceOpen}
        onOpenChange={onOpenChange}
        employees={boot.payrollEmployees}
        onCreate={async (input) => {
          const result = await createPayrollAllowanceAction(input);
          if (!result.ok) return;
          router.refresh();
        }}
      />
    </>
  );
}

export function AreaCreateDialogsCollections() {
  const { activeActionId } = useAreaCreate();
  const onOpenChange = useOpenChange();
  return (
    <CollectionCreateDialog
      open={activeActionId === "collections.create"}
      onOpenChange={onOpenChange}
      projectOptions={[]}
      showProjectSelect={false}
    />
  );
}

export function AreaCreateDialogsAufgaben() {
  const { activeActionId } = useAreaCreate();
  const onOpenChange = useOpenChange();
  const open = activeActionId === "aufgaben.create";
  const [boot, setBoot] = useState({
    currentUserId: "",
    assigneeOptions: [] as Awaited<ReturnType<typeof loadAtlasTaskDialogOptions>>["assigneeOptions"],
    linkOptions: [] as Awaited<ReturnType<typeof loadAtlasTaskDialogOptions>>["linkOptions"],
    canAssignToOthers: false,
  });

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void loadAtlasTaskDialogOptions().then((data) => {
      if (!cancelled) setBoot(data);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  return (
    <TaskCreateDialog
      open={open}
      onOpenChange={onOpenChange}
      assigneeOptions={boot.assigneeOptions}
      linkOptions={boot.linkOptions}
      currentUserId={boot.currentUserId}
      canAssignToOthers={boot.canAssignToOthers}
    />
  );
}

export function AreaCreateDialogsOrg() {
  const { activeActionId } = useAreaCreate();
  const onOpenChange = useOpenChange();
  const open = activeActionId === "org.department";
  const [boot, setBoot] = useState<AreaCreateOrgBootstrap>({ departments: [], people: [] });

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void loadAreaCreateOrgBootstrapAction().then((data) => {
      if (!cancelled) setBoot(data);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  return (
    <OrgChartDepartmentDialog
      open={open}
      onOpenChange={onOpenChange}
      department={null}
      departments={boot.departments}
      people={boot.people}
    />
  );
}

export function AreaCreateDialogsMail() {
  const { activeActionId, closeAction } = useAreaCreate();
  const onOpenChange = useOpenChange();
  const compose = useMailCompose();
  const [accounts, setAccounts] = useState<MailAccount[]>([]);

  useEffect(() => {
    if (activeActionId !== "mail.compose") return;
    compose?.openCompose(null);
    closeAction();
  }, [activeActionId, closeAction, compose]);

  const eventOpen = activeActionId === "mail.event";
  useEffect(() => {
    if (!eventOpen) return;
    let cancelled = false;
    void fetch("/api/mail/accounts")
      .then((r) => (r.ok ? r.json() : { accounts: [] }))
      .then((d: { accounts?: MailAccount[] }) => {
        if (!cancelled) setAccounts(d.accounts ?? []);
      })
      .catch(() => {
        if (!cancelled) setAccounts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [eventOpen]);

  return (
    <CalendarComposeDialog
      open={eventOpen}
      onOpenChange={onOpenChange}
      accounts={accounts}
      prefill={null}
      focusDate={new Date()}
      onCreated={() => closeAction()}
    />
  );
}
