"use client";

import { useState } from "react";

import { MailboxSignatureList } from "@/components/mail/MailboxSignatureList";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { MailboxSignatureDirectoryItem } from "@/lib/mail/mailbox-signature";
import { useT } from "@/i18n/useT";

export function MailSignatureWorkspace({
  items,
  editor,
}: {
  items: MailboxSignatureDirectoryItem[];
  editor: React.ReactNode;
}) {
  const t = useT();
  const [tab, setTab] = useState("editor");

  return (
    <Tabs value={tab} onValueChange={setTab} className="flex flex-col gap-4">
      <TabsList variant="line" aria-label={t("nav.appMailSignature")}>
        <TabsTrigger value="editor">{t("settings.mailSignature.tabEditor")}</TabsTrigger>
        <TabsTrigger value="mailboxes">{t("settings.mailSignature.tabMailboxes")}</TabsTrigger>
      </TabsList>
      <TabsContent value="editor" className="flex flex-col gap-4">
        {editor}
      </TabsContent>
      <TabsContent value="mailboxes" className="flex flex-col gap-4">
        <MailboxSignatureList
          items={items}
          onOpenEditor={() => setTab("editor")}
        />
      </TabsContent>
    </Tabs>
  );
}
