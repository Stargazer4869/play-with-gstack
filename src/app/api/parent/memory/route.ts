import { clearRitualMemories } from "@/lib/ritual-memory";
import { requireAuthenticatedParent } from "@/lib/auth";
import { clearMemorySchema } from "@/lib/validation";
import { handleRouteError, jsonOk } from "@/lib/http";

export async function DELETE(request: Request) {
  try {
    await requireAuthenticatedParent();

    const payload = clearMemorySchema.parse(await request.json());

    await clearRitualMemories(payload.childProfileId);

    return jsonOk({
      cleared: true,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
