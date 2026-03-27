import { db } from "@/lib/db";
import { requireAuthenticatedParent } from "@/lib/auth";
import { ensureDefaultChildProfile } from "@/lib/bootstrap";
import { handleRouteError, jsonOk } from "@/lib/http";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAuthenticatedParent();

    const [{ id }, childProfile] = await Promise.all([
      params,
      ensureDefaultChildProfile(),
    ]);

    const result = await db.sessionSummary.deleteMany({
      where: {
        id,
        childProfileId: childProfile.id,
      },
    });

    return jsonOk({
      deleted: result.count > 0,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
