import { MoodSignal, SafetyFlag } from "@prisma/client";

export type SessionActivity = "talk" | "sing" | "calm";

export type SessionSummaryInput = {
  sessionStartedAt: string;
  sessionEndedAt: string;
  activitiesUsed: SessionActivity[];
  songsAttempted: string[];
  learningMoments: string[];
  moodSignals: MoodSignal[];
  safetyFlags: SafetyFlag[];
  parentNotes: string[];
};

export const deriveDurationBand = (startedAt: Date, endedAt: Date) => {
  const minutes = Math.max(
    1,
    Math.round((endedAt.getTime() - startedAt.getTime()) / 1000 / 60),
  );

  if (minutes < 3) return "<3 min";
  if (minutes <= 5) return "3-5 min";
  if (minutes <= 10) return "5-10 min";
  return "10+ min";
};

export const summarizeMood = (signals: MoodSignal[]) =>
  signals.at(-1) ?? MoodSignal.UNCLEAR;

export const summarizeSafety = (flags: SafetyFlag[]) => {
  if (flags.includes(SafetyFlag.PARENT_REVIEW_SUGGESTED)) {
    return SafetyFlag.PARENT_REVIEW_SUGGESTED;
  }

  if (flags.includes(SafetyFlag.GENTLE_REDIRECT_USED)) {
    return SafetyFlag.GENTLE_REDIRECT_USED;
  }

  return SafetyFlag.NONE;
};

export const buildParentNote = ({
  songsAttempted,
  learningMoments,
  safetyFlag,
  parentNotes,
}: {
  songsAttempted: string[];
  learningMoments: string[];
  safetyFlag: SafetyFlag;
  parentNotes: string[];
}) => {
  if (parentNotes.length > 0) {
    return parentNotes.at(-1)!;
  }

  if (safetyFlag === SafetyFlag.PARENT_REVIEW_SUGGESTED) {
    return "今天有一句话值得家长回看一下。";
  }

  if (learningMoments.length > 0) {
    return `今天轻轻学到了一点：${learningMoments[0]}`;
  }

  if (songsAttempted.length > 0) {
    return `今天最开心的时刻是唱《${songsAttempted[0]}》。`;
  }

  return "今天是一次轻松的小舞台时间。";
};

export const buildSessionSummaryDraft = (input: SessionSummaryInput) => {
  const sessionStartedAt = new Date(input.sessionStartedAt);
  const sessionEndedAt = new Date(input.sessionEndedAt);
  const moodSignal = summarizeMood(input.moodSignals);
  const safetyFlag = summarizeSafety(input.safetyFlags);

  return {
    sessionStartedAt,
    sessionEndedAt,
    durationBand: deriveDurationBand(sessionStartedAt, sessionEndedAt),
    activitiesUsed: [...new Set(input.activitiesUsed)],
    songsAttempted: [...new Set(input.songsAttempted)],
    learningMoments: [...new Set(input.learningMoments)],
    moodSignal,
    safetyFlag,
    parentNote: buildParentNote({
      songsAttempted: input.songsAttempted,
      learningMoments: input.learningMoments,
      safetyFlag,
      parentNotes: input.parentNotes,
    }),
  };
};
