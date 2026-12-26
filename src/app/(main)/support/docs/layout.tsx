import { SupportDocsHandbook } from "@/components/support/docs/SupportDocsHandbook";

/**
 * Handbook lives in the layout so /support/docs → /support/docs/[slug]
 * does not remount the README + panel (that was the visible reload).
 */
export default function SupportDocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SupportDocsHandbook />
      {children}
    </div>
  );
}
