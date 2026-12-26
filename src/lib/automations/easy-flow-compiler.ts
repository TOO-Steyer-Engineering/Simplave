import { createHash, randomUUID } from "node:crypto";
import type { NodeRedFlowNode, NodeRedFlowTab } from "./nodered.server";

/**
 * Easy-Modus: einfache Workflow-Definition (Trigger → Bedingung? → Aktionen),
 * die zu einem Node-RED-Flow kompiliert wird. Beide Modi nutzen dieselbe
 * Engine — ein Easy-Workflow ist ein normaler Flow-Tab und kann im
 * Expertenmodus geöffnet werden. Weicht der Flow später vom kompilierten
 * Stand ab (Hash-Vergleich), gilt der Workflow als "Erweitert".
 */

export const EASY_TRIGGER_EVENTS = [
  "orderCreated",
  "invoicePaid",
  "stockLow",
  "crmLeadCreated",
  "ticketClosed",
  "invoiceOverdue",
  "paymentReceived",
  "customerCreated",
  "milestoneDue",
  "leaveSubmitted",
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
] as const;
export type EasyTriggerEvent = (typeof EASY_TRIGGER_EVENTS)[number];

export type EasyCondition = {
  /** Pfad in msg.payload, z. B. "status" oder "totalGrossMinor" */
  field: string;
  op: "eq" | "neq" | "gt" | "lt" | "contains";
  value: string;
};

export type EasyAction =
  | { type: "notify"; title: string; body?: string; link?: string }
  | { type: "webhook"; url: string }
  | { type: "erpDunningRun" }
  | { type: "erpProjectStatus"; projectId: string; status: string; note?: string };

export type EasyWorkflowDefinition = {
  trigger: {
    event: EasyTriggerEvent;
    tenantId?: string;
    intervalSeconds?: number;
  };
  condition?: EasyCondition | null;
  actions: EasyAction[];
};

const SWITCH_OP_MAP: Record<EasyCondition["op"], string> = {
  eq: "eq",
  neq: "neq",
  gt: "gt",
  lt: "lt",
  contains: "cont",
};

export function validateEasyDefinition(def: EasyWorkflowDefinition): string | null {
  if (!def?.trigger?.event || !EASY_TRIGGER_EVENTS.includes(def.trigger.event)) {
    return "invalid_trigger";
  }
  if (!Array.isArray(def.actions) || def.actions.length === 0) {
    return "actions_required";
  }
  for (const action of def.actions) {
    if (action.type === "notify" && !action.title?.trim()) return "notify_title_required";
    if (action.type === "webhook") {
      try {
        const url = new URL(action.url);
        if (!["http:", "https:"].includes(url.protocol)) return "webhook_url_invalid";
      } catch {
        return "webhook_url_invalid";
      }
    }
    if (action.type === "erpProjectStatus" && !action.projectId?.trim()) {
      return "project_required";
    }
  }
  if (def.condition) {
    if (!def.condition.field?.trim()) return "condition_field_required";
    if (!(def.condition.op in SWITCH_OP_MAP)) return "condition_op_invalid";
  }
  return null;
}

/**
 * Kompiliert die Easy-Definition in einen Node-RED-Flow-Tab:
 *
 *   [Simplave Trigger] → ([switch]) → [Aktion 1] → … → [Simplave Status auto]
 *   [catch (alle)] ────────────────────────────────→ [Simplave Status error]
 */
export function compileEasyWorkflow(params: {
  name: string;
  definition: EasyWorkflowDefinition;
  disabled: boolean;
}): NodeRedFlowTab {
  const { name, definition, disabled } = params;
  const nodes: NodeRedFlowNode[] = [];
  const id = () => randomUUID().replace(/-/gu, "").slice(0, 16);

  let x = 120;
  const y = 120;
  const step = 220;

  const triggerNode: NodeRedFlowNode = {
    id: id(),
    type: "easyerp-trigger",
    name: name,
    event: definition.trigger.event,
    tenantId: definition.trigger.tenantId ?? "",
    intervalSeconds: definition.trigger.intervalSeconds ?? 15,
    x,
    y,
    wires: [[]],
  };
  nodes.push(triggerNode);
  let previous = triggerNode;
  x += step;

  if (definition.condition) {
    const cond = definition.condition;
    const numeric = ["gt", "lt"].includes(cond.op) && cond.value !== "" && !Number.isNaN(Number(cond.value));
    const switchNode: NodeRedFlowNode = {
      id: id(),
      type: "switch",
      name: `${cond.field} ${cond.op} ${cond.value}`,
      property: `payload.${cond.field}`,
      propertyType: "msg",
      rules: [
        {
          t: SWITCH_OP_MAP[cond.op],
          v: cond.value,
          vt: numeric ? "num" : "str",
        },
      ],
      checkall: "true",
      repair: false,
      outputs: 1,
      x,
      y,
      wires: [[]],
    };
    nodes.push(switchNode);
    (previous.wires as string[][])[0] = [switchNode.id];
    previous = switchNode;
    x += step;
  }

  for (const action of definition.actions) {
    let actionNode: NodeRedFlowNode;
    if (action.type === "notify") {
      actionNode = {
        id: id(),
        type: "easyerp-action",
        name: action.title,
        operation: "notifyAdmins",
        tenantId: definition.trigger.tenantId ?? "",
        title: action.title,
        body: action.body ?? "",
        link: action.link ?? "",
        x,
        y,
        wires: [[]],
      };
    } else if (action.type === "webhook") {
      actionNode = {
        id: id(),
        type: "http request",
        name: "Webhook",
        method: "POST",
        url: action.url,
        paytoqs: "ignore",
        senderr: false,
        ret: "txt",
        x,
        y,
        wires: [[]],
      };
    } else if (action.type === "erpDunningRun") {
      actionNode = {
        id: id(),
        type: "easyerp-action",
        name: "Mahnlauf",
        operation: "dunningRun",
        tenantId: definition.trigger.tenantId ?? "",
        x,
        y,
        wires: [[]],
      };
    } else {
      actionNode = {
        id: id(),
        type: "easyerp-action",
        name: "Projektstatus",
        operation: "projectPostStatus",
        tenantId: definition.trigger.tenantId ?? "",
        projectId: action.projectId,
        status: action.status,
        note: action.note ?? "",
        x,
        y,
        wires: [[]],
      };
    }
    nodes.push(actionNode);
    (previous.wires as string[][])[0] = [actionNode.id];
    previous = actionNode;
    x += step;
  }

  const statusNode: NodeRedFlowNode = {
    id: id(),
    type: "easyerp-status",
    name: "",
    mode: "success",
    x,
    y,
    wires: [[]],
  };
  nodes.push(statusNode);
  (previous.wires as string[][])[0] = [statusNode.id];

  const errorStatusNode: NodeRedFlowNode = {
    id: id(),
    type: "easyerp-status",
    name: "",
    mode: "error",
    x: x,
    y: y + 120,
    wires: [[]],
  };
  const catchNode: NodeRedFlowNode = {
    id: id(),
    type: "catch",
    name: "",
    scope: null,
    uncaught: false,
    x: x - step,
    y: y + 120,
    wires: [[errorStatusNode.id]],
  };
  nodes.push(catchNode, errorStatusNode);

  return {
    label: name,
    info: "Simplave Easy-Modus Workflow — im Expertenmodus editierbar. Änderungen dort markieren den Workflow als 'Erweitert'.",
    disabled,
    nodes,
  };
}

/**
 * Normalisierter Hash über die fachliche Struktur eines Flows (Typen, Konfig,
 * Verdrahtung — ohne IDs/Positionen). Damit erkennt der Easy-Modus, ob ein
 * Flow im Expertenmodus verändert wurde ("Erweitert").
 */
export function computeFlowStructureHash(nodes: NodeRedFlowNode[]): string {
  const idToIndex = new Map<string, number>();
  const sorted = [...nodes].sort((a, b) => (a.id < b.id ? -1 : 1));
  sorted.forEach((n, i) => idToIndex.set(n.id, i));

  const normalized = sorted.map((n) => {
    const entries = Object.entries(n)
      .filter(([key]) => !["id", "x", "y", "z", "wires", "info"].includes(key))
      .sort(([a], [b]) => (a < b ? -1 : 1));
    const wires = Array.isArray(n.wires)
      ? (n.wires as string[][]).map((outs) =>
          outs.map((target) => idToIndex.get(target) ?? -1).sort((a, b) => a - b),
        )
      : [];
    return { entries, wires };
  });

  return createHash("sha256").update(JSON.stringify(normalized)).digest("hex");
}
