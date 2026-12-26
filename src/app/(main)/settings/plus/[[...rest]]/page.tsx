import { redirect } from "next/navigation";

/** Plus/Marktplatz entfallen (alle Module frei); alte Links landen in den Einstellungen. */
export default function PlusRemovedPage(): never {
  redirect("/settings");
}
