import { handleRouteError, jsonOk } from "@/lib/http";
import { enterSing } from "@/lib/session-orchestrator";
import { enterSingSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const payload = enterSingSchema.parse(await request.json());
    const response = await enterSing(payload);

    return jsonOk(response);
  } catch (error) {
    return handleRouteError(error);
  }
}
