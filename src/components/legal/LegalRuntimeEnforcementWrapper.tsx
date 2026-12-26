"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { LegalRuntimeBanner } from "./LegalRuntimeBanner";
import { LegalRuntimeSoftBlockModal } from "./LegalRuntimeSoftBlockModal";
import { LegalRuntimeHardBlockScreen } from "./LegalRuntimeHardBlockScreen";
import type { RuntimeEnforcementDecision } from "@/lib/legal/actions";

type Props = {
  decisions: RuntimeEnforcementDecision[];
  children: React.ReactNode;
};

export function LegalRuntimeEnforcementWrapper({ decisions, children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [softBlockDismissed, setSoftBlockDismissed] = useState(false);

  const hasHardBlock = decisions.some((d) => d.enforcementMode === "hard_block" && !d.accepted);
  const hasSoftBlock = decisions.some((d) => d.enforcementMode === "soft_block" && !d.accepted);
  const hasNoticeOnly = decisions.some((d) => d.enforcementMode === "notice_only" && !d.accepted);

  const isLegalPath = pathname?.startsWith("/settings/legal");

  return (
    <>
      {hasNoticeOnly && <LegalRuntimeBanner decisions={decisions} />}
      {hasSoftBlock && !softBlockDismissed && (
        <LegalRuntimeSoftBlockModal
          decisions={decisions}
          onContinueTemporarily={() => {
            setSoftBlockDismissed(true);
            router.refresh();
          }}
        />
      )}
      {hasHardBlock && !isLegalPath && (
        <LegalRuntimeHardBlockScreen decisions={decisions} currentPath={pathname ?? undefined} />
      )}
      {(!hasHardBlock || isLegalPath) && children}
    </>
  );
}
