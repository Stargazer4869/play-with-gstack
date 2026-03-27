import { redirect } from "next/navigation";

import { ParentJournalClient } from "@/components/parent-journal-client";
import { getAuthenticatedParent } from "@/lib/auth";
import { ensureDefaultChildProfile, getJournalEntries } from "@/lib/bootstrap";

export const dynamic = "force-dynamic";

export default async function ParentJournalPage() {
  const parent = await getAuthenticatedParent();

  if (!parent) {
    redirect("/parent/login");
  }

  const [childProfile, entries] = await Promise.all([
    ensureDefaultChildProfile(),
    getJournalEntries(),
  ]);

  return (
    <main className="min-h-screen px-4 py-8 sm:px-6 lg:px-8">
      <ParentJournalClient
        childName={childProfile.displayName}
        entries={entries}
        parentDisplayName={parent.displayName}
      />
    </main>
  );
}
