"use client";

import { AreaCreateDialogsLager } from "@/components/inventory/AreaCreateDialogsLager";
import {
  AreaCreateDialogsAufgaben,
  AreaCreateDialogsCollections,
  AreaCreateDialogsCrm,
  AreaCreateDialogsFinanzen,
  AreaCreateDialogsMail,
  AreaCreateDialogsOrg,
  AreaCreateDialogsPartner,
  AreaCreateDialogsPersonal,
  AreaCreateDialogsProjekte,
  AreaCreateDialogsVertrieb,
} from "@/components/shell/AreaCreateDialogsModules";
import { useAreaCreate } from "@/components/shell/AreaCreateContext";

function AreaCreateDialogGate() {
  const { areaKey } = useAreaCreate();
  switch (areaKey) {
    case "lager":
      return <AreaCreateDialogsLager />;
    case "partner":
      return <AreaCreateDialogsPartner />;
    case "vertrieb":
      return (
        <>
          <AreaCreateDialogsCrm />
          <AreaCreateDialogsVertrieb />
        </>
      );
    case "finanzen":
      return <AreaCreateDialogsFinanzen />;
    case "projekte":
      return <AreaCreateDialogsProjekte />;
    case "personal":
      return <AreaCreateDialogsPersonal />;
    case "collections":
      return <AreaCreateDialogsCollections />;
    case "aufgaben":
      return <AreaCreateDialogsAufgaben />;
    case "org":
      return <AreaCreateDialogsOrg />;
    case "mail":
      return (
        <>
          <AreaCreateDialogsMail />
          <AreaCreateDialogsAufgaben />
        </>
      );
    case "kalender":
      return (
        <>
          <AreaCreateDialogsMail />
          <AreaCreateDialogsAufgaben />
        </>
      );
    default:
      return (
        <>
          <AreaCreateDialogsAufgaben />
          <AreaCreateDialogsMail />
          <AreaCreateDialogsProjekte />
          <AreaCreateDialogsCrm />
        </>
      );
  }
}

/** Mounts area create dialog hosts (Erstellen trigger lives in AppSidebar). */
export function ShellCreateMenuHost() {
  return <AreaCreateDialogGate />;
}
