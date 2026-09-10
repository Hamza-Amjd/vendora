import { redirect } from "next/navigation";

import SuperAdminClient from "@/components/super-admin/SuperAdminClient";
import { getCurrentSession } from "@/lib/session-server";

export const metadata = {
  title: "Super Admin | Vendora",
};

export default async function SuperAdminPage() {
  const session = await getCurrentSession();
  if (!session?.isSuperadmin) {
    redirect("/");
  }

  return <SuperAdminClient currentUsername={session.username} />;
}
