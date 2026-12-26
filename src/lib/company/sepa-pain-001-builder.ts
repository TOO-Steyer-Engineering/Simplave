/**
 * VPSR-01: Deterministic SEPA pain.001.001.03 XML builder.
 * No any, no unsafe casts. Deterministic output for SHA256 checksum.
 * ISO 20022 Customer Credit Transfer Initiation.
 */

export type SepaDebtor = {
  name: string;
  iban: string;
  bic: string;
};

export type SepaCreditor = {
  name: string;
  iban: string;
  bic: string | null;
};

export type SepaPaymentInstruction = {
  id: string;
  amount: number;
  currency: string;
  creditor: SepaCreditor;
  remittanceInfo?: string | null;
  endToEndId?: string | null;
};

export type BuildPain001Input = {
  messageId: string;
  creationDateTime: string;
  debtor: SepaDebtor;
  executionDate: string;
  paymentInstructions: SepaPaymentInstruction[];
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function formatAmount(amount: number): string {
  const fixed = amount.toFixed(2);
  if (!/^\d+\.\d{2}$/.test(fixed)) return "0.00";
  return fixed;
}

/** Deterministic pain.001.001.03 XML. Input order determines output order. */
export function buildPain001Xml(input: BuildPain001Input): string {
  const { messageId, creationDateTime, debtor, executionDate, paymentInstructions } = input;

  const nbOfTxs = paymentInstructions.length;
  const ctrlSum = paymentInstructions.reduce((s, p) => s + p.amount, 0);
  const ctrlSumStr = formatAmount(ctrlSum);

  const lines: string[] = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.001.001.03">');
  lines.push("  <CstmrCdtTrfInitn>");

  // GrpHdr
  lines.push("    <GrpHdr>");
  lines.push(`      <MsgId>${escapeXml(messageId)}</MsgId>`);
  lines.push(`      <CreDtTm>${escapeXml(creationDateTime)}</CreDtTm>`);
  lines.push(`      <NbOfTxs>${nbOfTxs}</NbOfTxs>`);
  lines.push(`      <CtrlSum>${ctrlSumStr}</CtrlSum>`);
  lines.push("      <InitgPty>");
  lines.push(`        <Nm>${escapeXml(debtor.name)}</Nm>`);
  lines.push("      </InitgPty>");
  lines.push("    </GrpHdr>");

  // PmtInf
  lines.push("    <PmtInf>");
  lines.push(`      <PmtInfId>${escapeXml(messageId)}</PmtInfId>`);
  lines.push("      <PmtMtd>TRF</PmtMtd>");
  lines.push(`      <ReqdExctnDt>${escapeXml(executionDate)}</ReqdExctnDt>`);
  lines.push("      <Dbtr>");
  lines.push(`        <Nm>${escapeXml(debtor.name)}</Nm>`);
  lines.push("      </Dbtr>");
  lines.push("      <DbtrAcct>");
  lines.push("        <Id>");
  lines.push(`          <IBAN>${escapeXml(debtor.iban)}</IBAN>`);
  lines.push("        </Id>");
  lines.push("      </DbtrAcct>");
  lines.push("      <DbtrAgt>");
  lines.push("        <FinInstnId>");
  lines.push(`          <BIC>${escapeXml(debtor.bic)}</BIC>`);
  lines.push("        </FinInstnId>");
  lines.push("      </DbtrAgt>");

  for (let i = 0; i < paymentInstructions.length; i++) {
    const p = paymentInstructions[i];
    const txId = `${messageId}-${i + 1}`;
    lines.push("      <CdtTrfTxInf>");
    lines.push("        <PmtId>");
    lines.push(`          <InstrId>${escapeXml(txId)}</InstrId>`);
    lines.push(`          <EndToEndId>${escapeXml(p.endToEndId ?? txId)}</EndToEndId>`);
    lines.push("        </PmtId>");
    lines.push(`        <Amt Ccy="${escapeXml(p.currency)}">${formatAmount(p.amount)}</Amt>`);
    lines.push("        <CdtrAgt>");
    lines.push("          <FinInstnId>");
    if (p.creditor.bic?.trim()) {
      lines.push(`            <BIC>${escapeXml(p.creditor.bic.trim())}</BIC>`);
    } else {
      lines.push("            <Othr><Id>NOTPROVIDED</Id></Othr>");
    }
    lines.push("          </FinInstnId>");
    lines.push("        </CdtrAgt>");
    lines.push("        <Cdtr>");
    lines.push(`          <Nm>${escapeXml(p.creditor.name)}</Nm>`);
    lines.push("        </Cdtr>");
    lines.push("        <CdtrAcct>");
    lines.push("          <Id>");
    lines.push(`            <IBAN>${escapeXml(p.creditor.iban)}</IBAN>`);
    lines.push("          </Id>");
    lines.push("        </CdtrAcct>");
    if (p.remittanceInfo?.trim()) {
      lines.push("        <RmtInf>");
      lines.push(`          <Ustrd>${escapeXml(p.remittanceInfo.trim().slice(0, 140))}</Ustrd>`);
      lines.push("        </RmtInf>");
    }
    lines.push("      </CdtTrfTxInf>");
  }

  lines.push("    </PmtInf>");
  lines.push("  </CstmrCdtTrfInitn>");
  lines.push("</Document>");

  return lines.join("\n");
}
