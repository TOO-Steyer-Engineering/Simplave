/**
 * Layout für (settings-legal) Route Group.
 * Kapselt Legal-/Admin-/Diagnostics-Bereich; keine zusätzliche Last im globalen Main-Layout.
 */
export default function SettingsLegalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
