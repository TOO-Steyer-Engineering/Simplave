import { MailSignatureEditorClient } from "@/components/mail/MailSignatureEditorClient";
import { loadPersonalSignature } from "@/app/(main)/settings/app/mail-signature/actions";
import {
  canEditMailSignatureTemplate,
  loadMailSignatureTemplate,
} from "@/app/(main)/company/branding/signature-actions";

/**
 * Gemeinsame Signatur-Oberfläche: persönlicher Zusatz für alle,
 * Firmenvorlage nur wenn die bestehende Admin-Logik das erlaubt.
 */
export async function MailSignatureEditor() {
  const canManageTemplate = await canEditMailSignatureTemplate();
  const [personal, template] = await Promise.all([
    loadPersonalSignature(),
    canManageTemplate ? loadMailSignatureTemplate() : Promise.resolve(null),
  ]);

  return <MailSignatureEditorClient template={template} personal={personal} />;
}
