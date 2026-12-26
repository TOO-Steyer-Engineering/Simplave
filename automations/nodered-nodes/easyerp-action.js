"use strict";

const { easyErpApiRequest, finishRun } = require("./lib/transport");

/**
 * Simplave-Aktions-Node: dieselben Operationen wie das frühere n8n-Paket
 * (Rechnungen, Zahlungen, Kunden, Projekte, HR, Mahnlauf) über die
 * Automations-HTTP-API. Konfigwerte können per msg überschrieben werden
 * (msg.easyerp.tenantId, msg.easyerp.invoiceId, …).
 *
 * Fehler: der Node wirft (Catch-Node-fähig) und meldet den Lauf als
 * fehlgeschlagen, wenn msg._easyerpRunId gesetzt ist.
 */
module.exports = function (RED) {
  function EasyErpActionNode(config) {
    RED.nodes.createNode(this, config);
    const node = this;

    node.on("input", async (msg, send, done) => {
      const override = (msg && msg.easyerp) || {};
      const p = (key, fallback) => {
        const fromMsg = override[key];
        if (fromMsg !== undefined && fromMsg !== null && fromMsg !== "") return fromMsg;
        const fromConfig = config[key];
        return fromConfig !== undefined && fromConfig !== "" ? fromConfig : fallback;
      };

      const operation = config.operation || "invoiceList";
      const tenantId = p("tenantId", "");

      try {
        let result;
        if (operation === "invoiceList") {
          const res = await easyErpApiRequest("GET", "/invoices", {
            qs: { tenantId, status: p("invoiceStatus", "") || undefined, customerId: p("customerId", "") || undefined },
          });
          result = (res && res.invoices) || [];
        } else if (operation === "invoiceGet") {
          const res = await easyErpApiRequest("GET", `/invoices/${p("invoiceId", "")}`, { qs: { tenantId } });
          result = (res && res.invoice) || res;
        } else if (operation === "invoiceGetOverdue") {
          const res = await easyErpApiRequest("GET", "/invoices/overdue", {
            qs: { tenantId, minDaysOverdue: p("minDaysOverdue", 0) },
          });
          result = (res && res.invoices) || [];
        } else if (operation === "invoiceMarkPaid") {
          result = await easyErpApiRequest("POST", `/invoices/${p("invoiceId", "")}/payments`, {
            body: {
              tenantId,
              amount: Number(p("amount", 0)) || undefined,
              paidDate: p("paidDate", "") || undefined,
              reference: p("reference", ""),
            },
          });
        } else if (operation === "paymentList") {
          const res = await easyErpApiRequest("GET", "/payments", {
            qs: { tenantId, status: p("paymentStatus", "succeeded") },
          });
          result = (res && res.payments) || [];
        } else if (operation === "customerList") {
          const res = await easyErpApiRequest("GET", "/customers", {
            qs: { tenantId, search: p("search", "") || undefined, activeOnly: p("activeOnly", false) },
          });
          result = (res && res.customers) || [];
        } else if (operation === "customerUpsert") {
          // Config-Feld heißt name_ (der Key "name" ist der Node-Anzeigename);
          // per msg kommt der Kundenname als msg.easyerp.name.
          const customerName = override.name || config.name_ || "";
          result = await easyErpApiRequest("POST", "/customers", {
            body: {
              tenantId,
              id: p("customerUpsertId", "") || undefined,
              name: customerName || undefined,
              email: p("email", "") || undefined,
              phone: p("phone", "") || undefined,
            },
          });
        } else if (operation === "projectList") {
          const res = await easyErpApiRequest("GET", "/projects", {
            qs: { tenantId, activeOnly: p("activeOnly", false) },
          });
          result = (res && res.projects) || [];
        } else if (operation === "projectMilestonesDue") {
          const res = await easyErpApiRequest("GET", "/projects/milestones/due", {
            qs: { tenantId, withinDays: p("withinDays", 7) },
          });
          result = (res && res.milestones) || [];
        } else if (operation === "projectPostStatus") {
          result = await easyErpApiRequest("POST", "/projects/status", {
            body: { tenantId, projectId: p("projectId", ""), status: p("status", "ACTIVE"), note: p("note", "") },
          });
        } else if (operation === "hrEmployees") {
          const res = await easyErpApiRequest("GET", "/hr/employees", {
            qs: { tenantId, activeOnly: p("activeOnly", false), search: p("employeeSearch", "") || undefined },
          });
          result = (res && res.employees) || [];
        } else if (operation === "hrLeaveRequests") {
          const res = await easyErpApiRequest("GET", "/hr/leave-requests", {
            qs: { tenantId, status: p("leaveStatus", "") || undefined },
          });
          result = (res && res.leaveRequests) || [];
        } else if (operation === "dunningRun") {
          result = await easyErpApiRequest("POST", "/reminders/run", { body: { tenantId } });
        } else if (operation === "notifyAdmins") {
          result = await easyErpApiRequest("POST", "/notifications", {
            body: {
              tenantId,
              title: p("title", "") || `Simplave Automation: ${msg.topic || "Ereignis"}`,
              body: p("body", "") || undefined,
              link: p("link", "") || undefined,
            },
          });
        } else if (operation === "mailSend") {
          result = await easyErpApiRequest("POST", "/mail", {
            body: {
              tenantId,
              action: "sendMail",
              accountId: p("accountId", ""),
              to: p("to", []),
              subject: p("subject", ""),
              bodyHtml: p("bodyHtml", null),
              bodyText: p("bodyText", null),
            },
          });
        } else if (operation === "mailReply") {
          result = await easyErpApiRequest("POST", "/mail", {
            body: {
              tenantId,
              action: "replyMail",
              messageId: p("messageId", ""),
              bodyHtml: p("bodyHtml", null),
              bodyText: p("bodyText", null),
            },
          });
        } else if (operation === "mailArchive") {
          result = await easyErpApiRequest("POST", "/mail", {
            body: { tenantId, action: "archiveMail", messageId: p("messageId", "") },
          });
        } else if (operation === "mailLink") {
          result = await easyErpApiRequest("POST", "/mail", {
            body: {
              tenantId,
              action: "linkMail",
              messageId: p("messageId", ""),
              entityType: p("entityType", ""),
              entityId: p("entityId", ""),
            },
          });
        } else {
          throw new Error(`Unknown operation: ${operation}`);
        }

        msg.payload = result;
        node.status({ fill: "green", shape: "dot", text: operation });
        send(msg);
        done();
      } catch (err) {
        node.status({ fill: "red", shape: "ring", text: err.message.slice(0, 60) });
        if (msg && msg._easyerpRunId) {
          await finishRun(msg._easyerpRunId, "error", err.message);
        }
        done(err);
      }
    });
  }

  RED.nodes.registerType("easyerp-action", EasyErpActionNode);
};
