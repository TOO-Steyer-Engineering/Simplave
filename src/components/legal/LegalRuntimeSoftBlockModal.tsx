"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useI18n } from "@/i18n/I18nProvider";
import { Routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { buttonClasses } from "@/components/ui/button-classes";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  formDialogContentClass,
  formDialogFooterClass,
} from "@/lib/ui/dialog-form-patterns";
import type { RuntimeEnforcementDecision } from "@/lib/legal/actions";

type Props = {
  decisions: RuntimeEnforcementDecision[];
  onContinueTemporarily?: () => void;
  onAccept?: (versionId: string, documentKind: string) => void;
};

export function LegalRuntimeSoftBlockModal({ decisions, onContinueTemporarily }: Props) {
  const { t } = useI18n();
  const router = useRouter();
  const softBlock = decisions.filter((d) => d.enforcementMode === "soft_block" && !d.accepted);
  if (softBlock.length === 0) return null;

  const handleContinue = () => {
    onContinueTemporarily?.();
    router.refresh();
  };

  return (
    <Dialog open onOpenChange={() => undefined}>
      <DialogContent className={formDialogContentClass} showCloseButton={false}>
        <DialogHeader className="shrink-0">
          <DialogTitle>{t("legal.settings.softBlockModalTitle")}</DialogTitle>
          <DialogDescription>{t("legal.settings.softBlockModalBody")}</DialogDescription>
        </DialogHeader>
        <ModalDialogBody variant="form">
        <ul className="space-y-1 text-sm">
          {softBlock.map((d) => (
            <li key={d.documentKind}>
              {d.documentKind.replace(/_/g, " ")} – {d.versionLabel ?? d.activeVersionId?.slice(0, 8)}
            </li>
          ))}
        </ul>
        </ModalDialogBody>
        <DialogFooter className={cn("flex-col gap-2 sm:flex-row sm:justify-end", formDialogFooterClass)}>
          {onContinueTemporarily ? (
            <button type="button" onClick={handleContinue} className={buttonClasses({ variant: "outline", size: "sm" })}>
              {t("legal.settings.continueTemporarily")}
            </button>
          ) : null}
          <Link href={Routes.legal.settings.runtime} className={buttonClasses({ variant: "default", size: "sm" })}>
            {t("legal.settings.acceptNow")}
          </Link>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
