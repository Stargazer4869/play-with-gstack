import { MemoryType, MoodSignal, SafetyFlag } from "@prisma/client";

import { ensureDefaultChildProfile } from "@/lib/bootstrap";
import { buildSingCuePack } from "@/lib/companion-config";
import { db } from "@/lib/db";
import {
  buildDeterministicFallback,
  generateCompanionReply,
  synthesizeSpeech,
  transcribeAudio,
} from "@/lib/openai";
import { promoteMemoryCandidates } from "@/lib/ritual-memory";
import { evaluateChildInput, sanitizeAssistantOutput } from "@/lib/safety-policy";
import {
  buildSessionSummaryDraft,
  type SessionActivity,
} from "@/lib/summary-builder";
import { logError, logInfo, logWarn } from "@/lib/server-log";
import { transitionStage, type StageState } from "@/lib/stage-machine";
import { getPromotedMemories } from "@/lib/ritual-memory";

export type OrchestratorResponse = {
  nextState: StageState;
  assistantText: string;
  transcriptText?: string;
  audioBase64?: string | null;
  moodSignal: MoodSignal;
  learningMoment?: string;
  parentNote?: string;
  safetyFlag: SafetyFlag;
  memoryCandidate?: {
    type: MemoryType;
    key: string;
    value: string;
    confidence: "low" | "high";
  } | null;
  lyricPrompts?: string[];
};

const getChildProfile = async (childProfileId: string) => {
  const profile =
    (await db.childProfile.findUnique({
      where: {
        id: childProfileId,
      },
    })) ?? (await ensureDefaultChildProfile());

  return profile;
};

const buildFallbackResponse = async ({
  fromState,
  mode,
  parentNote,
  safetyFlag,
}: {
  fromState: StageState;
  mode: "talk" | "calm";
  parentNote?: string;
  safetyFlag?: SafetyFlag;
}): Promise<OrchestratorResponse> => {
  const fallback = buildDeterministicFallback({ mode });
  const safeText = sanitizeAssistantOutput(fallback.spokenText);
  const audioBase64 = await synthesizeSpeech(safeText.safeText).catch((error) => {
    logWarn("orchestrator", "Fallback speech synthesis failed.", {
      fromState,
      mode,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  });

  return {
    nextState: transitionStage(fromState, "fallback"),
    assistantText: safeText.safeText,
    audioBase64,
    moodSignal: fallback.moodSignal,
    learningMoment: fallback.learningMoment,
    parentNote: parentNote ?? fallback.parentNote,
    safetyFlag: safetyFlag ?? safeText.safetyFlag,
    memoryCandidate: null,
  };
};

export const startTurn = async (childProfileId: string) => {
  const childProfile = await getChildProfile(childProfileId);
  const memories = await getPromotedMemories(childProfile.id);
  const greeting = memories.greeting || childProfile.defaultGreeting;

  return {
    nextState: transitionStage("idle", "listening"),
    assistantText: greeting,
    moodSignal: MoodSignal.HAPPY,
    safetyFlag: SafetyFlag.NONE,
  } satisfies OrchestratorResponse;
};

const runConversationTurn = async ({
  childProfileId,
  currentState,
  mode,
  userText,
}: {
  childProfileId: string;
  currentState: StageState;
  mode: "talk" | "calm";
  userText: string;
}): Promise<OrchestratorResponse> => {
  const childProfile = await getChildProfile(childProfileId);
  logInfo("orchestrator", "Starting conversation turn.", {
    childProfileId: childProfile.id,
    currentState,
    mode,
    inputPreview: userText.slice(0, 120),
  });
  const safetyEvaluation = evaluateChildInput(userText);

  if (safetyEvaluation.blocked) {
    logWarn("orchestrator", "Child input was blocked by safety policy.", {
      childProfileId: childProfile.id,
      currentState,
      mode,
      safetyFlag: safetyEvaluation.safetyFlag,
    });

    return {
      nextState: transitionStage(currentState, "fallback"),
      assistantText:
        safetyEvaluation.redirectText ??
        "我们先换一个轻松安全的话题吧。",
      moodSignal: MoodSignal.CALM,
      safetyFlag: safetyEvaluation.safetyFlag,
      parentNote: safetyEvaluation.parentNote,
      memoryCandidate: null,
    };
  }

  const ritualMemories = await getPromotedMemories(childProfile.id);

  try {
    const generatedReply = await generateCompanionReply({
      childName: childProfile.displayName,
      mode,
      userText,
      ritualMemories,
    });
    const companionReply = generatedReply ?? buildDeterministicFallback({ mode });

    if (!generatedReply) {
      logWarn("orchestrator", "Companion reply fell back because no LLM client was available.", {
        childProfileId: childProfile.id,
        mode,
      });
    }

    const sanitized = sanitizeAssistantOutput(companionReply.spokenText);
    const audioBase64 = await synthesizeSpeech(sanitized.safeText).catch((error) => {
      logWarn("orchestrator", "Assistant speech synthesis failed after reply generation.", {
        childProfileId: childProfile.id,
        mode,
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    });

    return {
      nextState: transitionStage(currentState, "responding"),
      assistantText: sanitized.safeText,
      transcriptText: userText,
      audioBase64,
      moodSignal: companionReply.moodSignal,
      learningMoment: companionReply.learningMoment,
      parentNote: companionReply.parentNote,
      safetyFlag:
        sanitized.safetyFlag === SafetyFlag.NONE
          ? safetyEvaluation.safetyFlag
          : sanitized.safetyFlag,
      memoryCandidate: companionReply.memoryCandidate ?? null,
    };
  } catch (error) {
    logError("orchestrator", "Conversation turn failed and is falling back.", error, {
      childProfileId: childProfile.id,
      currentState,
      mode,
      inputPreview: userText.slice(0, 120),
    });
    return buildFallbackResponse({
      fromState: currentState,
      mode,
    });
  }
};

export const submitTextTurn = async ({
  childProfileId,
  currentState,
  mode,
  inputText,
}: {
  childProfileId: string;
  currentState: StageState;
  mode: "talk" | "calm";
  inputText: string;
}) => runConversationTurn({ childProfileId, currentState, mode, userText: inputText });

export const submitAudioTurn = async ({
  childProfileId,
  currentState,
  mode,
  file,
}: {
  childProfileId: string;
  currentState: StageState;
  mode: "talk" | "calm";
  file: File;
}) => {
  try {
    const transcriptText = await transcribeAudio(file);

    if (!transcriptText) {
      return buildFallbackResponse({
        fromState: currentState,
        mode,
        parentNote: "语音转文字没有得到清晰内容，系统使用了安全降级。",
        safetyFlag: SafetyFlag.GENTLE_REDIRECT_USED,
      });
    }

    return runConversationTurn({
      childProfileId,
      currentState,
      mode,
      userText: transcriptText,
    });
  } catch (error) {
    logError("orchestrator", "Audio turn failed and is falling back.", error, {
      childProfileId,
      currentState,
      mode,
      mimeType: file.type || "unknown",
      size: file.size,
    });
    return buildFallbackResponse({
      fromState: currentState,
      mode,
      parentNote: "语音输入暂时不可用，系统使用了安全降级。",
      safetyFlag: SafetyFlag.GENTLE_REDIRECT_USED,
    });
  }
};

export const enterSing = async ({
  childProfileId,
  currentState,
  songTitle,
  duetEnabled,
}: {
  childProfileId: string;
  currentState: StageState;
  songTitle: string;
  duetEnabled: boolean;
}) => {
  const childProfile = await getChildProfile(childProfileId);
  const cuePack = buildSingCuePack({
    songTitle,
    duetEnabled,
    childName: childProfile.displayName,
  });
  const nextState =
    currentState === "sing" && duetEnabled
      ? transitionStage("sing", "duet")
      : transitionStage(currentState, "sing");

  return {
    nextState,
    assistantText: cuePack.assistantText,
    moodSignal: cuePack.moodSignal,
    learningMoment: cuePack.learningMoment,
    parentNote: cuePack.parentNote,
    safetyFlag: SafetyFlag.NONE,
    lyricPrompts: cuePack.lyricPrompts,
    memoryCandidate: {
      type: MemoryType.SONG,
      key: songTitle.toLowerCase(),
      value: songTitle,
      confidence: "high",
    },
  } satisfies OrchestratorResponse;
};

export const enterCalm = async ({
  childProfileId,
  currentState,
}: {
  childProfileId: string;
  currentState: StageState;
}) => {
  const childProfile = await getChildProfile(childProfileId);
  const calmText = `好呀，${childProfile.displayName}，我们现在进入轻轻的安静时间。跟我一起慢慢呼吸，再告诉我今天最温柔的一件小事。`;
  const audioBase64 = await synthesizeSpeech(calmText).catch((error) => {
    logWarn("orchestrator", "Calm mode speech synthesis failed.", {
      childProfileId: childProfile.id,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  });

  return {
    nextState: transitionStage(currentState, "calm"),
    assistantText: calmText,
    audioBase64,
    moodSignal: MoodSignal.CALM,
    safetyFlag: SafetyFlag.NONE,
    learningMoment: "通过慢节奏表达情绪，帮助建立平静过渡。",
    parentNote: "孩子进入了一个更平静的交流节奏。",
  } satisfies OrchestratorResponse;
};

export const endSessionAndPersist = async ({
  childProfileId,
  sessionStartedAt,
  sessionEndedAt,
  activitiesUsed,
  songsAttempted,
  learningMoments,
  moodSignals,
  safetyFlags,
  parentNotes,
  memoryCandidates,
}: {
  childProfileId: string;
  sessionStartedAt: string;
  sessionEndedAt: string;
  activitiesUsed: SessionActivity[];
  songsAttempted: string[];
  learningMoments: string[];
  moodSignals: MoodSignal[];
  safetyFlags: SafetyFlag[];
  parentNotes: string[];
  memoryCandidates: {
    type: MemoryType;
    key: string;
    value: string;
    confidence: "low" | "high";
    parentConfirmed?: boolean;
  }[];
}) => {
  const childProfile = await getChildProfile(childProfileId);
  const summaryDraft = buildSessionSummaryDraft({
    sessionStartedAt,
    sessionEndedAt,
    activitiesUsed,
    songsAttempted,
    learningMoments,
    moodSignals,
    safetyFlags,
    parentNotes,
  });

  const summary = await db.sessionSummary.create({
    data: {
      childProfileId: childProfile.id,
      sessionStartedAt: summaryDraft.sessionStartedAt,
      sessionEndedAt: summaryDraft.sessionEndedAt,
      durationBand: summaryDraft.durationBand,
      activitiesUsed: summaryDraft.activitiesUsed,
      songsAttempted: summaryDraft.songsAttempted,
      learningMoments: summaryDraft.learningMoments,
      moodSignal: summaryDraft.moodSignal,
      safetyFlag: summaryDraft.safetyFlag,
      parentNote: summaryDraft.parentNote,
    },
  });

  await promoteMemoryCandidates(childProfile.id, memoryCandidates);

  return {
    summary,
  };
};
