"use strict";

const {
  easyErpApiRequest,
  loadTenantOptions,
  loadProjectOptions,
  loadCustomerOptions,
} = require("../shared/transport");

class EasyErp {
  constructor() {
    this.description = {
      // Leading "⚡" forces the first position in the node search (see trigger).
      displayName: "⚡ Simplave",
      name: "easyErp",
      icon: "file:easyerp.png",
      group: ["transform"],
      version: 1,
      subtitle: '={{$parameter["resource"] + ": " + $parameter["operation"]}}',
      description: "Actions against Simplave (invoices, payments, customers, projects, HR)",
      defaults: { name: "Simplave" },
      inputs: ["main"],
      outputs: ["main"],
      properties: [
        {
          displayName: "Resource",
          name: "resource",
          type: "options",
          noDataExpression: true,
          options: [
            { name: "Invoice", value: "invoice" },
            { name: "Payment", value: "payment" },
            { name: "Customer", value: "customer" },
            { name: "Project", value: "project" },
            { name: "HR", value: "hr" },
            { name: "Dunning", value: "dunning" },
          ],
          default: "invoice",
        },

        // --- Operations (unique values per resource so node translations don't collide) ---
        {
          displayName: "Operation",
          name: "operation",
          type: "options",
          noDataExpression: true,
          displayOptions: { show: { resource: ["invoice"] } },
          options: [
            { name: "Get Invoices", value: "invoiceList", action: "Get invoices" },
            { name: "Get Invoice", value: "invoiceGet", action: "Get an invoice" },
            { name: "Get Overdue", value: "invoiceGetOverdue", action: "Get overdue invoices" },
            { name: "Mark Paid", value: "invoiceMarkPaid", action: "Record a payment for an invoice" },
          ],
          default: "invoiceList",
        },
        {
          displayName: "Operation",
          name: "operation",
          type: "options",
          noDataExpression: true,
          displayOptions: { show: { resource: ["payment"] } },
          options: [{ name: "Get Payments", value: "paymentList", action: "Get payments" }],
          default: "paymentList",
        },
        {
          displayName: "Operation",
          name: "operation",
          type: "options",
          noDataExpression: true,
          displayOptions: { show: { resource: ["customer"] } },
          options: [
            { name: "Get/Search Customers", value: "customerList", action: "Get or search customers" },
            { name: "Create/Update Customer", value: "customerUpsert", action: "Create or update a customer" },
          ],
          default: "customerList",
        },
        {
          displayName: "Operation",
          name: "operation",
          type: "options",
          noDataExpression: true,
          displayOptions: { show: { resource: ["project"] } },
          options: [
            { name: "Get Projects", value: "projectList", action: "Get projects" },
            { name: "Get Due Milestones", value: "projectMilestonesDue", action: "Get due milestones" },
            { name: "Post Status Update", value: "projectPostStatus", action: "Post status update" },
          ],
          default: "projectList",
        },
        {
          displayName: "Operation",
          name: "operation",
          type: "options",
          noDataExpression: true,
          displayOptions: { show: { resource: ["hr"] } },
          options: [
            { name: "Get Employees", value: "hrEmployees", action: "Get employees" },
            { name: "Get Leave Requests", value: "hrLeaveRequests", action: "Get leave requests" },
          ],
          default: "hrEmployees",
        },
        {
          displayName: "Operation",
          name: "operation",
          type: "options",
          noDataExpression: true,
          displayOptions: { show: { resource: ["dunning"] } },
          options: [{ name: "Run Dunning", value: "dunningRun", action: "Run dunning" }],
          default: "dunningRun",
        },

        // --- Common: Tenant ---
        {
          displayName: "Tenant",
          name: "tenantId",
          type: "options",
          typeOptions: { loadOptionsMethod: "getTenants" },
          default: "",
          required: true,
          description: "Tenant the operation runs for",
        },

        // --- Invoice fields ---
        {
          displayName: "Status",
          name: "invoiceStatus",
          type: "string",
          default: "",
          description: "Optional status filter (e.g. sent, partial, paid, overdue)",
          displayOptions: { show: { resource: ["invoice"], operation: ["invoiceList"] } },
        },
        {
          displayName: "Customer",
          name: "customerId",
          type: "options",
          typeOptions: { loadOptionsMethod: "getCustomers", loadOptionsDependsOn: ["tenantId"] },
          default: "",
          description: "Optional customer filter",
          displayOptions: { show: { resource: ["invoice"], operation: ["invoiceList"] } },
        },
        {
          displayName: "Min. Days Overdue",
          name: "minDaysOverdue",
          type: "number",
          default: 0,
          displayOptions: { show: { resource: ["invoice"], operation: ["invoiceGetOverdue"] } },
        },
        {
          displayName: "Invoice ID",
          name: "invoiceId",
          type: "string",
          default: "",
          required: true,
          displayOptions: { show: { resource: ["invoice"], operation: ["invoiceGet", "invoiceMarkPaid"] } },
        },
        {
          displayName: "Amount",
          name: "amount",
          type: "number",
          default: 0,
          description: "Payment amount in major units. Leave 0 to settle the remaining balance.",
          displayOptions: { show: { resource: ["invoice"], operation: ["invoiceMarkPaid"] } },
        },
        {
          displayName: "Paid Date",
          name: "paidDate",
          type: "string",
          default: "",
          placeholder: "YYYY-MM-DD",
          description: "Payment date (defaults to today)",
          displayOptions: { show: { resource: ["invoice"], operation: ["invoiceMarkPaid"] } },
        },
        {
          displayName: "Reference",
          name: "reference",
          type: "string",
          default: "",
          displayOptions: { show: { resource: ["invoice"], operation: ["invoiceMarkPaid"] } },
        },

        // --- Payment fields ---
        {
          displayName: "Status",
          name: "paymentStatus",
          type: "options",
          options: [
            { name: "Succeeded", value: "succeeded" },
            { name: "All", value: "all" },
          ],
          default: "succeeded",
          displayOptions: { show: { resource: ["payment"], operation: ["paymentList"] } },
        },

        // --- Customer fields ---
        {
          displayName: "Search",
          name: "search",
          type: "string",
          default: "",
          description: "Filter by name, customer number or email",
          displayOptions: { show: { resource: ["customer"], operation: ["customerList"] } },
        },
        {
          displayName: "Active Only",
          name: "activeOnly",
          type: "boolean",
          default: false,
          displayOptions: {
            show: {
              resource: ["customer", "project", "hr"],
              operation: ["customerList", "projectList", "hrEmployees"],
            },
          },
        },
        {
          displayName: "Customer ID",
          name: "customerUpsertId",
          type: "string",
          default: "",
          description: "Leave empty to create a new customer; set to update an existing one",
          displayOptions: { show: { resource: ["customer"], operation: ["customerUpsert"] } },
        },
        {
          displayName: "Name",
          name: "name",
          type: "string",
          default: "",
          description: "Required when creating a customer",
          displayOptions: { show: { resource: ["customer"], operation: ["customerUpsert"] } },
        },
        {
          displayName: "Additional Fields",
          name: "customerFields",
          type: "collection",
          placeholder: "Add Field",
          default: {},
          displayOptions: { show: { resource: ["customer"], operation: ["customerUpsert"] } },
          options: [
            { displayName: "Customer Number", name: "customerNumber", type: "string", default: "" },
            { displayName: "Legal Name", name: "legalName", type: "string", default: "" },
            { displayName: "Email", name: "email", type: "string", default: "" },
            { displayName: "Phone", name: "phone", type: "string", default: "" },
            { displayName: "Address Line 1", name: "addressLine1", type: "string", default: "" },
            { displayName: "Address Line 2", name: "addressLine2", type: "string", default: "" },
            { displayName: "Postal Code", name: "postalCode", type: "string", default: "" },
            { displayName: "City", name: "city", type: "string", default: "" },
            { displayName: "Country Code", name: "countryCode", type: "string", default: "" },
            { displayName: "Active", name: "isActive", type: "boolean", default: true },
          ],
        },

        // --- Project fields ---
        {
          displayName: "Lead Time (Days)",
          name: "withinDays",
          type: "number",
          default: 7,
          description: "Milestones due within this many days",
          displayOptions: { show: { resource: ["project"], operation: ["projectMilestonesDue"] } },
        },
        {
          displayName: "Project",
          name: "projectId",
          type: "options",
          typeOptions: { loadOptionsMethod: "getProjects", loadOptionsDependsOn: ["tenantId"] },
          default: "",
          displayOptions: { show: { resource: ["project"], operation: ["projectPostStatus"] } },
        },
        {
          displayName: "Status",
          name: "status",
          type: "options",
          options: [
            { name: "Active", value: "ACTIVE" },
            { name: "On Hold", value: "ON_HOLD" },
            { name: "Completed", value: "COMPLETED" },
            { name: "Cancelled", value: "CANCELLED" },
          ],
          default: "ACTIVE",
          displayOptions: { show: { resource: ["project"], operation: ["projectPostStatus"] } },
        },
        {
          displayName: "Note",
          name: "note",
          type: "string",
          typeOptions: { rows: 2 },
          default: "",
          displayOptions: { show: { resource: ["project"], operation: ["projectPostStatus"] } },
        },

        // --- HR fields ---
        {
          displayName: "Status",
          name: "leaveStatus",
          type: "string",
          default: "PENDING",
          description: "Optional status filter (e.g. PENDING, APPROVED, REJECTED)",
          displayOptions: { show: { resource: ["hr"], operation: ["hrLeaveRequests"] } },
        },
        {
          displayName: "Search",
          name: "employeeSearch",
          type: "string",
          default: "",
          description: "Filter by name, employee number or email",
          displayOptions: { show: { resource: ["hr"], operation: ["hrEmployees"] } },
        },
      ],
    };

    this.methods = {
      loadOptions: {
        async getTenants() {
          return loadTenantOptions(this);
        },
        async getProjects() {
          return loadProjectOptions(this);
        },
        async getCustomers() {
          return loadCustomerOptions(this);
        },
      },
    };
  }

  async execute() {
    const items = this.getInputData();
    const returnData = [];
    const operation = this.getNodeParameter("operation", 0);

    const pushList = (arr, i) => {
      for (const row of arr || []) returnData.push({ json: row, pairedItem: { item: i } });
    };

    for (let i = 0; i < items.length; i += 1) {
      const tenantId = this.getNodeParameter("tenantId", i);

      if (operation === "invoiceList") {
        const invoiceStatus = this.getNodeParameter("invoiceStatus", i, "");
        const customerId = this.getNodeParameter("customerId", i, "");
        const res = await easyErpApiRequest(this, "GET", "/invoices", {
          qs: { tenantId, status: invoiceStatus || undefined, customerId: customerId || undefined },
        });
        pushList(res && res.invoices, i);
      } else if (operation === "invoiceGet") {
        const invoiceId = this.getNodeParameter("invoiceId", i);
        const res = await easyErpApiRequest(this, "GET", `/invoices/${invoiceId}`, {
          qs: { tenantId },
        });
        returnData.push({ json: (res && res.invoice) || res, pairedItem: { item: i } });
      } else if (operation === "invoiceGetOverdue") {
        const minDaysOverdue = this.getNodeParameter("minDaysOverdue", i, 0);
        const res = await easyErpApiRequest(this, "GET", "/invoices/overdue", {
          qs: { tenantId, minDaysOverdue },
        });
        pushList(res && res.invoices, i);
      } else if (operation === "invoiceMarkPaid") {
        const invoiceId = this.getNodeParameter("invoiceId", i);
        const amount = this.getNodeParameter("amount", i, 0);
        const paidDate = this.getNodeParameter("paidDate", i, "");
        const reference = this.getNodeParameter("reference", i, "");
        const res = await easyErpApiRequest(this, "POST", `/invoices/${invoiceId}/payments`, {
          body: { tenantId, amount: amount || undefined, paidDate: paidDate || undefined, reference },
        });
        returnData.push({ json: res, pairedItem: { item: i } });
      } else if (operation === "paymentList") {
        const paymentStatus = this.getNodeParameter("paymentStatus", i, "succeeded");
        const res = await easyErpApiRequest(this, "GET", "/payments", {
          qs: { tenantId, status: paymentStatus },
        });
        pushList(res && res.payments, i);
      } else if (operation === "customerList") {
        const search = this.getNodeParameter("search", i, "");
        const activeOnly = this.getNodeParameter("activeOnly", i, false);
        const res = await easyErpApiRequest(this, "GET", "/customers", {
          qs: { tenantId, search: search || undefined, activeOnly },
        });
        pushList(res && res.customers, i);
      } else if (operation === "customerUpsert") {
        const id = this.getNodeParameter("customerUpsertId", i, "");
        const name = this.getNodeParameter("name", i, "");
        const extra = this.getNodeParameter("customerFields", i, {});
        const res = await easyErpApiRequest(this, "POST", "/customers", {
          body: { tenantId, id: id || undefined, name: name || undefined, ...extra },
        });
        returnData.push({ json: res, pairedItem: { item: i } });
      } else if (operation === "projectList") {
        const activeOnly = this.getNodeParameter("activeOnly", i, false);
        const res = await easyErpApiRequest(this, "GET", "/projects", {
          qs: { tenantId, activeOnly },
        });
        pushList(res && res.projects, i);
      } else if (operation === "projectMilestonesDue") {
        const withinDays = this.getNodeParameter("withinDays", i, 7);
        const res = await easyErpApiRequest(this, "GET", "/projects/milestones/due", {
          qs: { tenantId, withinDays },
        });
        pushList(res && res.milestones, i);
      } else if (operation === "projectPostStatus") {
        const projectId = this.getNodeParameter("projectId", i);
        const status = this.getNodeParameter("status", i);
        const note = this.getNodeParameter("note", i, "");
        const res = await easyErpApiRequest(this, "POST", "/projects/status", {
          body: { tenantId, projectId, status, note },
        });
        returnData.push({ json: res, pairedItem: { item: i } });
      } else if (operation === "hrEmployees") {
        const activeOnly = this.getNodeParameter("activeOnly", i, false);
        const search = this.getNodeParameter("employeeSearch", i, "");
        const res = await easyErpApiRequest(this, "GET", "/hr/employees", {
          qs: { tenantId, activeOnly, search: search || undefined },
        });
        pushList(res && res.employees, i);
      } else if (operation === "hrLeaveRequests") {
        const leaveStatus = this.getNodeParameter("leaveStatus", i, "");
        const res = await easyErpApiRequest(this, "GET", "/hr/leave-requests", {
          qs: { tenantId, status: leaveStatus || undefined },
        });
        pushList(res && res.leaveRequests, i);
      } else if (operation === "dunningRun") {
        const res = await easyErpApiRequest(this, "POST", "/reminders/run", { body: { tenantId } });
        returnData.push({ json: res, pairedItem: { item: i } });
      } else {
        throw new Error(`Unknown operation: ${operation}`);
      }
    }

    return [returnData];
  }
}

module.exports = { EasyErp };
