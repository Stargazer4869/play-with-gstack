import { handleRouteError, jsonOk } from "@/lib/http";
import { enterCalm } from "@/lib/session-orchestrator";
import { enterCalmSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const payload = enterCalmSchema.parse(await request.json());
    const response = await enterCalm(payload);

    return jsonOk(response);
  } catch (error) {
    return handleRouteError(error);
  }
}
