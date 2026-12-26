"use strict";

const { easyErpApiRequest, loadTenantOptions } = require("../shared/transport");

class EasyErpTrigger {
  constructor() {
    this.description = {
      // Leading "⚡" forces the first position in the node / On-app-event list
      // (n8n sorts by displayName via localeCompare; symbols rank before letters).
      // The canvas name (defaults.name) stays clean without the symbol.
      displayName: "⚡ Simplave Trigger",
      name: "easyErpTrigger",
      icon: "file:easyerp.png",
      group: ["trigger"],
      version: 1,
      subtitle: '={{$parameter["event"]}}',
      description: "Starts on Simplave events (e.g. overdue invoice, payment received, new customer)",
      defaults: { name: "Simplave Trigger" },
      polling: true,
      inputs: [],
      outputs: ["main"],
      properties: [
        {
          displayName: "Event",
          name: "event",
          type: "options",
          noDataExpression: true,
          options: [
            { name: "Overdue Invoice", value: "invoiceOverdue" },
            { name: "Payment Received", value: "paymentReceived" },
            { name: "New Customer", value: "customerCreated" },
            { name: "Milestone Due", value: "milestoneDue" },
            { name: "Leave Request Submitted", value: "leaveSubmitted" },
          ],
          default: "invoiceOverdue",
        },
        {
          displayName: "Tenant",
          name: "tenantId",
          type: "options",
          typeOptions: { loadOptionsMethod: "getTenants" },
          default: "",
          required: true,
        },
        {
          displayName: "Min. Days Overdue",
          name: "minDaysOverdue",
          type: "number",
          default: 1,
          displayOptions: { show: { event: ["invoiceOverdue"] } },
        },
        {
          displayName: "Lead Time (Days)",
          name: "withinDays",
          type: "number",
          default: 7,
          description: "Milestones due within this many days (0 = only today/overdue)",
          displayOptions: { show: { event: ["milestoneDue"] } },
        },
        {
          displayName: "Status",
          name: "leaveStatus",
          type: "string",
          default: "PENDING",
          description: "Leave request status to watch for",
          displayOptions: { show: { event: ["leaveSubmitted"] } },
        },
      ],
    };

    this.methods = {
      loadOptions: {
        async getTenants() {
          return loadTenantOptions(this);
        },
      },
    };
  }

  async poll() {
    const event = this.getNodeParameter("event");
    const tenantId = this.getNodeParameter("tenantId");

    let records = [];
    if (event === "invoiceOverdue") {
      const minDaysOverdue = this.getNodeParameter("minDaysOverdue", 1);
      const res = await easyErpApiRequest(this, "GET", "/invoices/overdue", {
        qs: { tenantId, minDaysOverdue },
      });
      records = (res && res.invoices) || [];
    } else if (event === "paymentReceived") {
      const res = await easyErpApiRequest(this, "GET", "/payments", {
        qs: { tenantId, status: "succeeded" },
      });
      records = (res && res.payments) || [];
    } else if (event === "customerCreated") {
      const res = await easyErpApiRequest(this, "GET", "/customers", { qs: { tenantId } });
      records = (res && res.customers) || [];
    } else if (event === "milestoneDue") {
      const withinDays = this.getNodeParameter("withinDays", 7);
      const res = await easyErpApiRequest(this, "GET", "/projects/milestones/due", {
        qs: { tenantId, withinDays },
      });
      records = (res && res.milestones) || [];
    } else if (event === "leaveSubmitted") {
      const leaveStatus = this.getNodeParameter("leaveStatus", "PENDING");
      const res = await easyErpApiRequest(this, "GET", "/hr/leave-requests", {
        qs: { tenantId, status: leaveStatus || undefined },
      });
      records = (res && res.leaveRequests) || [];
    } else {
      return null;
    }

    const staticData = this.getWorkflowStaticData("node");
    const seen = staticData.seenIds || {};
    const isFirstRun = !staticData.initialized;

    const nextSeen = {};
    const newItems = [];
    for (const rec of records) {
      nextSeen[rec.id] = true;
      if (!seen[rec.id]) newItems.push(rec);
    }
    staticData.seenIds = nextSeen;
    staticData.initialized = true;

    // Manual test: always show current data.
    if (this.getMode() === "manual") {
      return records.length ? [this.helpers.returnJsonArray(records)] : null;
    }
    // First run: only record a baseline, do not fire on existing backlog.
    if (isFirstRun || newItems.length === 0) {
      return null;
    }
    return [this.helpers.returnJsonArray(newItems)];
  }
}

module.exports = { EasyErpTrigger };
