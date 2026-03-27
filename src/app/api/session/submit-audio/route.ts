import { z } from "zod";

import { handleRouteError, jsonOk } from "@/lib/http";
import { submitAudioTurn } from "@/lib/session-orchestrator";

const submitAudioSchema = z.object({
  childProfileId: z.string().min(1),
  currentState: z.enum([
    "idle",
    "listening",
    "responding",
    "sing",
    "duet",
    "calm",
    "fallback",
    "summary",
  ]),
  mode: z.enum(["talk", "calm"]),
});

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const audio = formData.get("audio");
    const payload = submitAudioSchema.parse({
      childProfileId: formData.get("childProfileId"),
      currentState: formData.get("currentState"),
      mode: formData.get("mode"),
    });

    if (!(audio instanceof File)) {
      throw new Error("Audio file is required.");
    }

    const response = await submitAudioTurn({
      ...payload,
      file: audio,
    });

    return jsonOk(response);
  } catch (error) {
    return handleRouteError(error);
  }
}
