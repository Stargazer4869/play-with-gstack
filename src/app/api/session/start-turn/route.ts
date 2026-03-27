import { handleRouteError, jsonOk } from "@/lib/http";
import { startTurn } from "@/lib/session-orchestrator";
import { startTurnSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const payload = startTurnSchema.parse(await request.json());
    const response = await startTurn(payload.childProfileId);

    return jsonOk(response);
  } catch (error) {
    return handleRouteError(error);
  }
}
