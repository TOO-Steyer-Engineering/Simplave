import { createClient } from "@/lib/database/server";
import { requireMailRead } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
} from "@/components/layout/tree-page";
import { MailSignatureEditor } from "@/components/mail/MailSignatureEditor";
import { MailSignatureWorkspace } from "@/components/mail/MailSignatureWorkspace";
import { canManageMailAccounts } from "@/lib/mail/api-helpers";
import { loadMailboxSignatureDirectory } from "@/lib/mail/signature-data.server";
import { getCurrentTenantId } from "@/lib/server/request-context";

export const dynamic = "force-dynamic";

export default async function MailSignaturePage() {
  const supabase = await createClient();
  await requireMailRead(supabase);
  const { t } = await getServerTranslator();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const tenantId = await getCurrentTenantId();
  const items =
    user && tenantId
      ? await loadMailboxSignatureDirectory(
          supabase,
          tenantId,
          user.id,
          await canManageMailAccounts(supabase),
        )
      : [];

  return (
    <TreePageMain>
      <TreePageHeader title={t("nav.appMailSignature")} />
      <TreePageSection variant="structured">
        <MailSignatureWorkspace items={items} editor={<MailSignatureEditor />} />
      </TreePageSection>
    </TreePageMain>
  );
}
