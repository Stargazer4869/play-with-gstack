import { handleRouteError, jsonOk } from "@/lib/http";
import { logInfo } from "@/lib/server-log";
import { submitTextTurn } from "@/lib/session-orchestrator";
import { submitTextSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const payload = submitTextSchema.parse(await request.json());
    logInfo("route:submit-text", "Received submit-text request.", {
      childProfileId: payload.childProfileId,
      currentState: payload.currentState,
      mode: payload.mode,
      inputLength: payload.inputText.length,
    });
    const response = await submitTextTurn(payload);

    return jsonOk(response);
  } catch (error) {
    return handleRouteError(error);
  }
}
