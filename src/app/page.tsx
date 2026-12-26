import { redirect } from "next/navigation";
import {
  getDatabaseRuntimeSettings,
  requiresDatabaseSetup,
} from "@/lib/database/runtime.server";

export default async function Home() {
  const settings = await getDatabaseRuntimeSettings();

  if (requiresDatabaseSetup(settings)) {
    redirect("/configure/database");
  }

  redirect("/auth/login");
}
