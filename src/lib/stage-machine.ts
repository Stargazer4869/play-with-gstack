export const stageStates = [
  "idle",
  "listening",
  "responding",
  "sing",
  "duet",
  "calm",
  "fallback",
  "summary",
] as const;

export type StageState = (typeof stageStates)[number];

export const stageTransitions: Record<StageState, readonly StageState[]> = {
  idle: ["listening", "sing", "calm"],
  listening: ["responding", "fallback", "idle"],
  responding: ["idle", "sing", "calm", "summary"],
  sing: ["duet", "idle", "summary"],
  duet: ["sing", "idle", "summary"],
  calm: ["idle", "summary"],
  fallback: ["idle", "summary"],
  summary: ["idle"],
};

export const canTransition = (from: StageState, to: StageState) =>
  from === to || stageTransitions[from].includes(to);

export const transitionStage = (from: StageState, to: StageState): StageState => {
  if (!canTransition(from, to)) {
    throw new Error(`Invalid stage transition: ${from} -> ${to}`);
  }

  return to;
};
