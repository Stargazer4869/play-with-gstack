import { MemoryType, MoodSignal, SafetyFlag } from "@prisma/client";

import { handleRouteError, jsonOk } from "@/lib/http";
import { endSessionAndPersist } from "@/lib/session-orchestrator";
import { endSessionSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const payload = endSessionSchema.parse(await request.json());
    const response = await endSessionAndPersist({
      childProfileId: payload.childProfileId,
      sessionStartedAt: payload.sessionStartedAt,
      sessionEndedAt: payload.sessionEndedAt,
      activitiesUsed: payload.activitiesUsed,
      songsAttempted: payload.songsAttempted,
      learningMoments: payload.learningMoments,
      moodSignals: payload.moodSignals.map((signal) => MoodSignal[signal]),
      safetyFlags: payload.safetyFlags.map((flag) => SafetyFlag[flag]),
      parentNotes: payload.parentNotes,
      memoryCandidates: payload.memoryCandidates.map((candidate) => ({
        ...candidate,
        type: MemoryType[candidate.type],
      })),
    });

    return jsonOk(response);
  } catch (error) {
    return handleRouteError(error);
  }
}
