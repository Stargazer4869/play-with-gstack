import { MoodSignal, SafetyFlag } from "@prisma/client";
import { describe, expect, it } from "vitest";

import { buildSessionSummaryDraft, deriveDurationBand } from "@/lib/summary-builder";

describe("summary-builder", () => {
  it("bands duration in a child-friendly way", () => {
    const startedAt = new Date("2026-03-26T09:00:00.000Z");
    const endedAt = new Date("2026-03-26T09:04:20.000Z");

    expect(deriveDurationBand(startedAt, endedAt)).toBe("3-5 min");
  });

  it("builds a stable parent-facing summary draft", () => {
    const draft = buildSessionSummaryDraft({
      sessionStartedAt: "2026-03-26T09:00:00.000Z",
      sessionEndedAt: "2026-03-26T09:06:00.000Z",
      activitiesUsed: ["talk", "sing"],
      songsAttempted: ["Let It Go"],
      learningMoments: ["apple 是苹果"],
      moodSignals: [MoodSignal.HAPPY, MoodSignal.CALM],
      safetyFlags: [SafetyFlag.NONE, SafetyFlag.GENTLE_REDIRECT_USED],
      parentNotes: [],
    });

    expect(draft.durationBand).toBe("5-10 min");
    expect(draft.moodSignal).toBe(MoodSignal.CALM);
    expect(draft.safetyFlag).toBe(SafetyFlag.GENTLE_REDIRECT_USED);
    expect(draft.parentNote).toContain("apple");
  });
});
