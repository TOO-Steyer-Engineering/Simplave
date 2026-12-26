"use client";

import { useRouter } from "next/navigation";
import { BackButton } from "@/components/ui/back-button";
import { useT } from "@/i18n/useT";
import { personalHubHref } from "@/lib/nav/module-hub-tabs";

export function QualificationsBackButton() {
  const router = useRouter();
  const t = useT();
  return (
    <BackButton
      aria-label={t("common.back")}
      onClick={() => router.push(personalHubHref("overview"))}
    />
  );
}
