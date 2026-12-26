import { redirect } from "next/navigation";
import { vertriebHubHref } from "@/lib/nav/module-hub-tabs";

/** Coming-Soon-Stub: echte Anlage läuft über den Listen-Dialog. */
export default function NewOfferRedirectPage() {
  redirect(vertriebHubHref("offers", { create: "1" }));
}
