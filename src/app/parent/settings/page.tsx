import { redirect } from "next/navigation";

import { ParentSettingsClient } from "@/components/parent-settings-client";
import { getAuthenticatedParent } from "@/lib/auth";
import { getSettingsSnapshot } from "@/lib/bootstrap";

export const dynamic = "force-dynamic";

export default async function ParentSettingsPage() {
  const parent = await getAuthenticatedParent();

  if (!parent) {
    redirect("/parent/login");
  }

  const snapshot = await getSettingsSnapshot();

  return (
    <main className="min-h-screen px-4 py-8 sm:px-6 lg:px-8">
      <ParentSettingsClient snapshot={snapshot} />
    </main>
  );
}
