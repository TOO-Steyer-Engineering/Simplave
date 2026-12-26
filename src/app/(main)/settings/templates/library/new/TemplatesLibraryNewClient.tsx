"use client";

import type { DocumentTypeRow } from "../actions";

type CustomerOption = { id: string; name: string };

type Props = {
  docTypes: DocumentTypeRow[];
  customers: CustomerOption[];
};

export function TemplatesLibraryNewClient({ docTypes }: Props) {
  return (
    <div className="space-y-2">
      <p className="text-sm text-[var(--shell-text-secondary)]">
        Neues Template • {docTypes.length} Dokumenttypen verfügbar
      </p>
    </div>
  );
}
