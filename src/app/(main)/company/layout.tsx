import { CompanySectionTree } from "./CompanySectionTree";

export const dynamic = "force-dynamic";

/** Company Layout — VTG-08-Baum; i18n kommt aus (main)/layout. */
export default function CompanyLayout({ children }: { children: React.ReactNode }) {
  return <CompanySectionTree>{children}</CompanySectionTree>;
}
