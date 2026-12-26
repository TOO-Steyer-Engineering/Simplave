"use client";

import { useState } from "react";
import { CollectionCreateDialog } from "@/components/work-collections/CollectionCreateDialog";
import { WorkCollectionHub } from "@/components/work-collections/WorkCollectionHub";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import type { HubItem } from "@/lib/work-collections/hub-grouping";
import type { ProjectHubCollectionLink } from "@/lib/work-collections/project-work-hub";

type Props = {
  projectId: string;
  projectName: string;
  title: string;
  items: HubItem[];
  collections: ProjectHubCollectionLink[];
  canCreateCollection: boolean;
};

export function ProjectWorkHubClient({
  projectId,
  projectName,
  title,
  items,
  collections,
  canCreateCollection,
}: Props) {
  const t = useT();
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <div className="space-y-4">
      {canCreateCollection ? (
        <div className="flex justify-end">
          <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
            {t("collections.create")}
          </Button>
        </div>
      ) : null}

      <WorkCollectionHub
        collection={{
          id: `project-union-${projectId}`,
          name: title,
          description: null,
          createdBy: "",
          archivedAt: null,
          projectIds: [projectId],
        }}
        items={items}
        projects={[]}
        members={[]}
        linkedCollections={collections}
        permission="read"
        canCreateTask={false}
      />

      <CollectionCreateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        projectOptions={[{ id: projectId, name: projectName }]}
        showProjectSelect={false}
        presetProjectIds={[projectId]}
      />
    </div>
  );
}
