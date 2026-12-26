# Automationen: Node-RED-Engine mit Easy- und Expertenmodus

Stand: 2026-07-06 — löst den n8n-Baustein ab (Lizenz: n8n Sustainable Use
License vs. Node-RED Apache 2.0; für ein kommerziell vertriebenes Produkt ist
Node-RED die sichere Wahl). Eine bestehende n8n-Installation wird vom
Reverse-Proxy als Fallback weiter bedient, solange Node-RED nicht aktiviert ist.

## Architektur

```
Browser ──(EasyERP-Session + Admin-Rolle)──> /api/automations/* (Reverse-Proxy)
                                              └─> 127.0.0.1:1880 Node-RED (nur Loopback)
Node-RED ──(Bearer-Token, Container-ENV)───> /api/automations-api/* (ERP-Daten, Events, Runs)
DB-Trigger ──> automation.events (Outbox) <── Retry-Einspeisung aus der Läufe-UI
```

- **Engine-Management**: `src/lib/automations/nodered.server.ts` (Status, Start/
  Stop, Admin-API-Helper), Container-Funktionen in `src/lib/runtime/docker.server.ts`
  (`DEFAULT_NODERED_OPTIONS`, Image gepinnt `nodered/node-red:4.1.0`, Volume
  `easyerp-nodered-data:/data`, nur Loopback, easyerp-net).
- **settings.js**: `automations/nodered/settings.js` — read-only gemountet;
  kein adminAuth (Auth macht der Proxy), exec-Node deaktiviert, Palette-Install
  deaktiviert (kein Egress), credentialSecret aus ENV
  (`NODERED_CREDENTIAL_SECRET`, persistiert in data/runtime-config.json).
- **Reverse-Proxy**: `src/app/api/automations/[[...path]]/route.ts` — Admin-Gate,
  Präfix-Stripping, plus **Audit**: POST /flows bzw. POST/PUT/DELETE /flow[/:id]
  werden mit Akteur in `automation.workflow_audit` protokolliert.
- **Runtime-Config**: `StoredNodeRedConfig` in `src/lib/database/runtime.server.ts`
  (enabled, containerName, imageTag, port, credentialSecret, apiToken).

## Nodes-Paket `node-red-contrib-easyerp` (automations/nodered-nodes)

Read-only nach `/data/node_modules/node-red-contrib-easyerp` gemountet.

| Node | Zweck |
|---|---|
| `easyerp-trigger` | Startet Flows bei ERP-Ereignissen. Outbox-Events (orderCreated, invoicePaid, stockLow, crmLeadCreated, ticketClosed; machineReady/productionStarted als Platzhalter bis Produktionsmodul) per Cursor-Polling über `/events`; berechnete Ereignisse (invoiceOverdue, paymentReceived, customerCreated, milestoneDue, leaveSubmitted) per Listen-Dedupe wie im alten n8n-Trigger. Startet je Nachricht einen Lauf (msg._easyerpRunId). |
| `easyerp-action` | Portierte n8n-Operationen (Rechnungen, Zahlungen, Kunden, Projekte, HR, Mahnlauf) + `notifyAdmins` (ERP-Benachrichtigung über die Glocke). Overrides per `msg.easyerp.*`. Meldet Fehler an das Laufprotokoll. |
| `easyerp-status` | Schließt den Lauf ab (auto/success/error); hinter Catch-Node = Fehlerpfad. |

Node-Editor-Labels sind über `locales/de` + `locales/en-US` lokalisiert.

## Betriebsschicht (Migration `20260706130000_automation_nodered_ops.sql`)

- `automation.events` — Event-Outbox, gefüllt von DB-Triggern auf
  finance.orders (INSERT), finance.invoices (Status → paid), crm.leads (INSERT),
  inventory.stock_levels (Unterschreitung von articles.min_stock_level, nur beim
  Übergang), tenant_tasks (Status → done). Alle Trigger defensiv (nur wenn Modul
  existiert). Retry-Einspeisungen tragen `retry_of_run_id`.
- `automation.workflow_runs` — welche Workflows liefen, wie lange, Payload,
  Fehlertext. UI-Fragen "Welche fehlgeschlagen? Wie lange? " beantwortet der
  Läufe-Tab; Retry legt den gespeicherten Payload erneut in die Outbox.
- `automation.workflow_audit` — wer hat wann welchen Flow geändert (Proxy-Deploys
  + Easy-Modus-Aktionen).
- `automation.easy_workflows` — Definitionen des Easy-Modus.
- Zugriff: nur `service_role` (PostgREST-Schema `automation` in
  `postgrest-db-schemas.ts` ergänzt); der Browser geht
  ausschließlich über admin-geprüfte Server-Actions.

## Zwei Bedienebenen (Settings → Integrationen → Automationen)

- **Easy-Modus (Standard, Tab „Workflows")**: `EasyWorkflowsSection` — Liste +
  schlichter Editor (Auslöser → optionale Bedingung → Aktionen: ERP-Benachrichtigung,
  Webhook, Mahnlauf, Projektstatus). Speichern kompiliert die Definition
  (`src/lib/automations/easy-flow-compiler.ts`) zu einem Node-RED-Flow-Tab
  (Trigger → switch? → Aktionen → Status; Catch → Status error) und deployt per
  Admin-API. 
- **Expertenmodus (Tab)**: voller Node-RED-Editor im iframe. Easy-Workflows sind
  dort normale Flows; weicht ein Flow strukturell vom kompilierten Stand ab
  (Hash-Vergleich ohne IDs/Positionen), zeigt der Easy-Modus ihn als „Erweitert"
  und sperrt den einfachen Editor dafür.
- **Läufe (Tab)**: `WorkflowRunsSection` — Statusfilter, Dauer, Fehlertext,
  Retry-Button (nur Ereignis-Trigger).

## Offene Punkte / Ausbau

- Die drei n8n-Vorlagen (Mahnung fällig, wiederkehrende Rechnung, Vertragsfrist)
  sind noch nicht als Node-RED-Vorlagen portiert; Mahnung fällig lässt sich im
  Easy-Modus direkt nachbauen (Auslöser „Rechnung überfällig" → Mahnlauf).
- E-Mail/WhatsApp/SharePoint/Google-Drive-Aktionen: bewusst noch nicht als
  Easy-Bausteine — erst wenn die jeweiligen Integrationen im ERP vorhanden sind.
- machineReady/productionStarted feuern erst, wenn ein Produktionsmodul die
  Events in die Outbox schreibt.
- Alte n8n-Installation: bleibt lauffähig (Proxy-Fallback, API-Token weiterhin
  akzeptiert); Rückbau nach erfolgreicher Umstellung.
