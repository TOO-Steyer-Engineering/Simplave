/**
 * D46: Finance Document Smoke Script
 * Validates the document platform libraries are functional.
 * Uses existing smoke conventions (scripts/smoke/*.mjs).
 *
 * Usage:
 *   node scripts/smoke/smoke_finance_document.mjs
 *   node scripts/smoke/smoke_finance_document.mjs --libs-only
 */

import { config } from "dotenv";
config();
config({ path: ".env.local", override: true });

const libsOnly = process.argv.includes("--libs-only");
let passed = 0;
let failed = 0;

function assert(condition, label) {
  if (condition) {
    passed++;
    console.log(`  ✅ ${label}`);
  } else {
    failed++;
    console.error(`  ❌ ${label}`);
  }
}

console.log("\n[smoke:finance-document] Starting library smoke checks...\n");

// --- Smoke 1: document-execution-flow ---
console.log("📋 document-execution-flow");
try {
  const { getDocumentExecutionDecision, getAllDocumentExecutionDecisions } = await import(
    "../../src/lib/company/document-execution-flow.ts"
  );
  const decision = getDocumentExecutionDecision(
    { documentType: "invoice", lifecycleStage: "draft", snapshotPresent: false, hasTemplate: true, hasRecipient: true, mailModeEnabled: true },
    "save"
  );
  assert(decision.allowed === true, "save allowed for draft invoice");
  assert(decision.blocked === false, "save not blocked for draft");

  const all = getAllDocumentExecutionDecisions(
    { documentType: "invoice", lifecycleStage: "finalized", snapshotPresent: true, hasTemplate: true, hasRecipient: true, mailModeEnabled: true }
  );
  assert(all.send.allowed === true, "send allowed for finalized invoice");
  assert(all.save.blocked === true, "save blocked for finalized invoice");
} catch (e) {
  failed++;
  console.error("  ❌ document-execution-flow import failed:", e.message);
}

// --- Smoke 2: document-mail-handoff ---
console.log("\n📬 document-mail-handoff");
try {
  const { buildDocumentMailHandoff } = await import("../../src/lib/company/document-mail-handoff.ts");
  const { buildDocumentDeliveryContext } = await import("../../src/lib/company/document-delivery.ts");
  const ctx = buildDocumentDeliveryContext({
    documentType: "invoice", documentId: "smoke-inv-001", revisionNumber: 1,
    lifecycleStage: "finalized", snapshotPresent: true, templateId: null,
    templateName: null, legalEntityId: null, legalEntityName: "Smoke GmbH", deliveryChannel: "email",
  });
  const handoff = buildDocumentMailHandoff({
    deliveryContext: ctx, recipientEmail: "test@example.com", senderName: "Smoke",
    replyTo: null, subject: null, attachmentReference: null, mailModeEnabled: true, hasActiveMailIdentity: true,
  });
  assert(handoff.status === "ready", "handoff ready with valid input");
  assert(handoff.isReady === true, "isReady flag true");
  assert(handoff.blockers.length === 0, "no blockers");
} catch (e) {
  failed++;
  console.error("  ❌ document-mail-handoff import failed:", e.message);
}

// --- Smoke 3: mail-execution ---
console.log("\n✉️  mail-execution");
try {
  const { getMailExecutionDecision, isTerminalStatus, canRetry } = await import("../../src/lib/mail/mail-execution.ts");
  assert(isTerminalStatus("sent") === true, "sent is terminal");
  assert(isTerminalStatus("queued") === false, "queued is not terminal");
  const record = {
    id: "smoke-exec", documentType: "invoice", documentId: "smoke-inv", revisionNumber: 1,
    recipientEmail: "test@example.com", senderName: null, replyTo: null, bcc: null,
    subject: "Test", status: "draft_ready", provider: null, providerMessageId: null,
    attemptCount: 0, lastAttemptAt: null, lastErrorCode: null, lastErrorMessage: null,
    queuedAt: null, sentAt: null, createdAt: "2026-03-09T00:00:00Z",
  };
  const decision = getMailExecutionDecision(record);
  assert(decision.canQueue === true, "can queue from draft_ready");
  assert(decision.canSend === false, "cannot send from draft_ready");
} catch (e) {
  failed++;
  console.error("  ❌ mail-execution import failed:", e.message);
}

// --- Smoke 4: template-lifecycle ---
console.log("\n📝 template-lifecycle");
try {
  const { checkTemplateReadiness, canTransition } = await import("../../src/lib/templates/template-lifecycle.ts");
  const readiness = checkTemplateReadiness({
    hasVersions: true, activeVersionHasLayout: true, hasDocumentType: true, scope: "tenant_default", legalEntityId: null,
  });
  assert(readiness.isReady === true, "template readiness OK with valid input");
  assert(canTransition("draft", "review_ready") === true, "draft → review_ready allowed");
  assert(canTransition("draft", "active") === false, "draft → active blocked");
} catch (e) {
  failed++;
  console.error("  ❌ template-lifecycle import failed:", e.message);
}

// --- Smoke 5: document-render-failures ---
console.log("\n🖨️  document-render-failures");
try {
  const { hasBlockers, createRenderBlocker, createRenderWarning } = await import("../../src/lib/company/document-render-failures.ts");
  assert(hasBlockers([createRenderBlocker("no_template", "x", "k")]) === true, "detects blockers");
  assert(hasBlockers([createRenderWarning("variable_resolution_warning", "x", "k")]) === false, "no blockers for warnings only");
} catch (e) {
  failed++;
  console.error("  ❌ document-render-failures import failed:", e.message);
}

// --- Smoke 6: document-batch-ops ---
console.log("\n🔧 document-batch-ops");
try {
  const { checkRetryEligibility } = await import("../../src/lib/company/document-batch-ops.ts");
  const eligible = checkRetryEligibility({
    documentId: "doc-001", documentType: "invoice", status: "sent",
    revisionNumber: 1, hasSnapshot: true, hasTemplate: true,
    executionStatus: "failed", attemptCount: 1,
  });
  assert(eligible.eligible === true, "retry eligible for failed with low attempts");
  const notEligible = checkRetryEligibility({
    documentId: "doc-002", documentType: "invoice", status: "sent",
    revisionNumber: 1, hasSnapshot: true, hasTemplate: true,
    executionStatus: "sent", attemptCount: 0,
  });
  assert(notEligible.eligible === false, "retry not eligible for sent status");
} catch (e) {
  failed++;
  console.error("  ❌ document-batch-ops import failed:", e.message);
}

// --- Smoke 7: document-action-permissions ---
console.log("\n🔒 document-action-permissions");
try {
  const { checkMailQueuePermission, checkTemplateActivatePermission } = await import("../../src/lib/permissions/document-action-permissions.ts");
  const fullPerms = { financeRead: true, financeWrite: true, financeManage: true, templatesManage: true, templatesUse: true };
  const readOnly = { financeRead: true, financeWrite: false, financeManage: false, templatesManage: false, templatesUse: true };
  assert(checkMailQueuePermission(fullPerms, true).allowed === true, "mail queue allowed with full perms");
  assert(checkMailQueuePermission(readOnly, true).allowed === false, "mail queue blocked for read-only");
  assert(checkTemplateActivatePermission(fullPerms, true).allowed === true, "template activate allowed");
} catch (e) {
  failed++;
  console.error("  ❌ document-action-permissions import failed:", e.message);
}

// --- Smoke 8: mail-provider-adapter (P1) ---
console.log("\n📮 mail-provider-adapter");
try {
  const { MockMailProvider, providerResponseToOutcome, mapProviderErrorToCanonical } = await import("../../src/lib/mail/mail-provider-adapter.ts");
  const mockProvider = new MockMailProvider();
  const mockResult = await mockProvider.send({
    to: "test@example.com", from: "noreply@erp.com", replyTo: null, bcc: null,
    subject: "Smoke Test", bodyHtml: "<p>Test</p>", bodyText: null, attachments: [], metadata: {},
  });
  assert(mockResult.success === true, "mock provider sends successfully");
  assert(mockResult.providerMessageId !== null, "mock returns message ID");
  const outcome = providerResponseToOutcome(mockResult);
  assert(outcome.status === "sent", "success maps to sent status");
  assert(mapProviderErrorToCanonical("rate_limit") === "RATE_LIMITED", "rate_limit maps correctly");
  assert(mapProviderErrorToCanonical("invalid_email") === "INVALID_RECIPIENT", "invalid_email maps correctly");
} catch (e) {
  failed++;
  console.error("  ❌ mail-provider-adapter import failed:", e.message);
}

// --- Summary ---
console.log(`\n${"─".repeat(50)}`);
console.log(`[smoke:finance-document] Results: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  console.error("[smoke:finance-document] ❌ SMOKE FAILED");
  process.exit(1);
} else {
  console.log("[smoke:finance-document] ✅ ALL SMOKE CHECKS PASSED");
  process.exit(0);
}
