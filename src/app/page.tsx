import { StageExperience } from "@/components/stage-experience";
import { getAuthenticatedParent } from "@/lib/auth";
import { getStageBootstrap } from "@/lib/bootstrap";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [bootstrap, parent] = await Promise.all([
    getStageBootstrap(),
    getAuthenticatedParent(),
  ]);

  return (
    <main className="min-h-screen px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
      <StageExperience
        bootstrap={bootstrap}
        parentDisplayName={parent?.displayName ?? null}
        parentHref={parent ? "/parent/journal" : "/parent/login"}
        parentLabel={parent ? "家长日志" : "家长入口"}
      />
    </main>
  );
}
