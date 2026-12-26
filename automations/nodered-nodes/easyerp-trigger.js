"use strict";

const { easyErpApiRequest, startRun } = require("./lib/transport");

/**
 * Simplave-Trigger für Node-RED.
 *
 * Zwei Ereignisquellen:
 *  - Outbox-Events (automation.events, von DB-Triggern geschrieben):
 *    orderCreated, invoicePaid, stockLow, crmLeadCreated, ticketClosed,
 *    machineReady*, productionStarted* (*Platzhalter bis Produktionsmodul).
 *    Cursor-basiertes Polling über /events; Baseline beim Start, damit kein
 *    Alt-Rückstand ausgespielt wird. Retry-Einspeisungen aus dem ERP landen
 *    ebenfalls in der Outbox und damit automatisch hier.
 *  - Berechnete Ereignisse (Parität zum n8n-Trigger): invoiceOverdue,
 *    paymentReceived, customerCreated, milestoneDue, leaveSubmitted —
 *    Listen-Polling mit Dedupe über gesehene IDs.
 *
 * Jede emittierte Nachricht startet einen Lauf-Eintrag (automation.workflow_runs);
 * die Lauf-ID wandert als msg._easyerpRunId durch den Flow und wird vom
 * Simplave-Status-Node abgeschlossen.
 */

const OUTBOX_EVENTS = new Set([
  "orderCreated",
  "invoicePaid",
  "stockLow",
  "crmLeadCreated",
  "ticketClosed",
  "machineReady",
  "productionStarted",
  // Mail-Modul (Phase 7)
  "emailReceived",
  "emailSent",
  "emailReplyReceived",
  "emailLinked",
  "emailUnlinked",
  "unknownSender",
  "attachmentReceived",
  "mailboxSyncFailed",
  "calendarCreated",
  "calendarUpdated",
  "appointmentAccepted",
  "appointmentDeclined",
]);

module.exports = function (RED) {
  function EasyErpTriggerNode(config) {
    RED.nodes.createNode(this, config);
    const node = this;

    const event = config.event || "orderCreated";
    const tenantId = (config.tenantId || "").trim();
    const intervalMs = Math.max(5, parseInt(config.intervalSeconds, 10) || 15) * 1000;
    const minDaysOverdue = parseInt(config.minDaysOverdue, 10) || 1;
    const withinDays = parseInt(config.withinDays, 10) || 7;
    const leaveStatus = (config.leaveStatus || "PENDING").trim();

    let cursor = null; // Outbox-Cursor (event id)
    let seenIds = null; // Dedupe für berechnete Ereignisse
    let stopped = false;
    let timer = null;

    async function emitRecord(payload, meta) {
      const runId = await startRun({
        workflowId: node.z || node.id,
        workflowName: node.name || `Simplave: ${event}`,
        triggerEvent: event,
        tenantId: meta.tenantId || tenantId || undefined,
        payload,
        retryOf: meta.retryOf || undefined,
      });
      node.send({
        topic: event,
        payload,
        _easyerpRunId: runId,
        easyerp: {
          runId,
          event,
          tenantId: meta.tenantId || tenantId || null,
          eventId: meta.eventId || null,
        },
      });
    }

    async function pollOutbox() {
      if (cursor === null) {
        const tail = await easyErpApiRequest("GET", "/events", { qs: { tail: 1 } });
        cursor = (tail && tail.lastId) || 0;
        return;
      }
      const res = await easyErpApiRequest("GET", "/events", {
        qs: {
          sinceId: cursor,
          types: event,
          tenantId: tenantId || undefined,
          limit: 50,
        },
      });
      const events = (res && res.events) || [];
      for (const ev of events) {
        await emitRecord(ev.payload, {
          tenantId: ev.tenant_id,
          eventId: ev.id,
          retryOf: ev.retry_of_run_id || undefined,
        });
      }
      if (res && typeof res.lastId === "number" && res.lastId > (cursor || 0)) {
        cursor = res.lastId;
      }
    }

    async function fetchComputedRecords() {
      if (event === "invoiceOverdue") {
        const res = await easyErpApiRequest("GET", "/invoices/overdue", {
          qs: { tenantId, minDaysOverdue },
        });
        return (res && res.invoices) || [];
      }
      if (event === "paymentReceived") {
        const res = await easyErpApiRequest("GET", "/payments", {
          qs: { tenantId, status: "succeeded" },
        });
        return (res && res.payments) || [];
      }
      if (event === "customerCreated") {
        const res = await easyErpApiRequest("GET", "/customers", { qs: { tenantId } });
        return (res && res.customers) || [];
      }
      if (event === "milestoneDue") {
        const res = await easyErpApiRequest("GET", "/projects/milestones/due", {
          qs: { tenantId, withinDays },
        });
        return (res && res.milestones) || [];
      }
      if (event === "leaveSubmitted") {
        const res = await easyErpApiRequest("GET", "/hr/leave-requests", {
          qs: { tenantId, status: leaveStatus || undefined },
        });
        return (res && res.leaveRequests) || [];
      }
      return [];
    }

    async function pollComputed() {
      const records = await fetchComputedRecords();
      const isFirstRun = seenIds === null;
      const nextSeen = new Set();
      const fresh = [];
      for (const rec of records) {
        const key = rec && rec.id;
        if (key === undefined || key === null) continue;
        nextSeen.add(key);
        if (!isFirstRun && !seenIds.has(key)) fresh.push(rec);
      }
      seenIds = nextSeen;
      if (isFirstRun) return; // Baseline: Bestand nicht ausspielen.
      for (const rec of fresh) {
        await emitRecord(rec, { tenantId });
      }
    }

    async function tick() {
      if (stopped) return;
      try {
        if (OUTBOX_EVENTS.has(event)) {
          await pollOutbox();
        } else {
          await pollComputed();
        }
        node.status({ fill: "green", shape: "dot", text: `watching: ${event}` });
      } catch (err) {
        node.status({ fill: "red", shape: "ring", text: err.message.slice(0, 60) });
        node.warn(`Simplave trigger poll failed: ${err.message}`);
      } finally {
        if (!stopped) {
          timer = setTimeout(tick, intervalMs);
        }
      }
    }

    node.status({ fill: "grey", shape: "ring", text: "starting" });
    timer = setTimeout(tick, 1000);

    node.on("close", (done) => {
      stopped = true;
      if (timer) clearTimeout(timer);
      done();
    });
  }

  RED.nodes.registerType("easyerp-trigger", EasyErpTriggerNode);
};
