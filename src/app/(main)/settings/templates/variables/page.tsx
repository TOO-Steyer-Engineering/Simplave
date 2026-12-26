import {
  TreePageMain,
  TreePageSection,
  treePageSectionStackClass,
} from "@/components/layout/tree-page";
import { TemplatesVariablesClient } from "./TemplatesVariablesClient";

export default async function TemplatesVariablesPage() {
  return (
    <TreePageMain>
      <TreePageSection variant="structured" className={treePageSectionStackClass}>
        <div className="flex min-h-0 flex-1 flex-col">
          <TemplatesVariablesClient />
        </div>
      </TreePageSection>
    </TreePageMain>
  );
}
