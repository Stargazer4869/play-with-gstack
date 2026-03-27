"use client";

import Link from "next/link";
import { startTransition, useDeferredValue, useEffect, useRef, useState } from "react";

import type { StageBootstrap } from "@/lib/bootstrap";
import type { StageState } from "@/lib/stage-machine";

type StageExperienceProps = {
  bootstrap: StageBootstrap;
  parentHref: string;
  parentLabel: string;
  parentDisplayName: string | null;
};

type MoodSignal = "HAPPY" | "CALM" | "SHY" | "FRUSTRATED" | "SAD" | "UNCLEAR";
type SafetyFlag = "NONE" | "GENTLE_REDIRECT_USED" | "PARENT_REVIEW_SUGGESTED";
type MemoryType = "SONG" | "GREETING" | "TOPIC";

type MemoryCandidate = {
  type: MemoryType;
  key: string;
  value: string;
  confidence: "low" | "high";
  parentConfirmed?: boolean;
};

type TurnResponse = {
  nextState: StageState;
  assistantText: string;
  transcriptText?: string;
  audioBase64?: string | null;
  moodSignal: MoodSignal;
  learningMoment?: string;
  parentNote?: string;
  safetyFlag: SafetyFlag;
  memoryCandidate?: MemoryCandidate | null;
  lyricPrompts?: string[];
};

type SummaryRecord = {
  id: string;
  durationBand: string;
  activitiesUsed: string[];
  songsAttempted: string[];
  learningMoments: string[];
  moodSignal: MoodSignal;
  safetyFlag: SafetyFlag;
  parentNote: string;
  sessionStartedAt: string;
  sessionEndedAt: string;
};

type SessionDraft = {
  activitiesUsed: Array<"talk" | "sing" | "calm">;
  songsAttempted: string[];
  learningMoments: string[];
  moodSignals: MoodSignal[];
  safetyFlags: SafetyFlag[];
  parentNotes: string[];
  memoryCandidates: MemoryCandidate[];
};

type TranscriptMessage = {
  id: string;
  speaker: "assistant" | "child";
  text: string;
};

const buildEmptyDraft = (): SessionDraft => ({
  activitiesUsed: [],
  songsAttempted: [],
  learningMoments: [],
  moodSignals: [],
  safetyFlags: [],
  parentNotes: [],
  memoryCandidates: [],
});

const mergeUnique = <T,>(current: T[], nextValues: T[]) => [
  ...new Set([...current, ...nextValues]),
];

const upsertCandidate = (
  candidates: MemoryCandidate[],
  nextCandidate?: MemoryCandidate | null,
) => {
  if (!nextCandidate) {
    return candidates;
  }

  const existingIndex = candidates.findIndex(
    (candidate) =>
      candidate.type === nextCandidate.type && candidate.key === nextCandidate.key,
  );

  if (existingIndex === -1) {
    return [...candidates, nextCandidate];
  }

  return candidates.map((candidate, index) =>
    index === existingIndex ? nextCandidate : candidate,
  );
};

const moodLabel: Record<MoodSignal, string> = {
  HAPPY: "开心",
  CALM: "平静",
  SHY: "害羞",
  FRUSTRATED: "有点挫败",
  SAD: "低落",
  UNCLEAR: "轻轻观察中",
};

const safetyLabel: Record<SafetyFlag, string> = {
  NONE: "顺顺利利",
  GENTLE_REDIRECT_USED: "做了温柔换题",
  PARENT_REVIEW_SUGGESTED: "建议家长回看",
};

async function postJson<TResponse>(
  url: string,
  body: Record<string, unknown>,
): Promise<TResponse> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const payload = (await response.json()) as TResponse & { error?: string };

  if (!response.ok) {
    throw new Error(payload.error || "Request failed.");
  }

  return payload;
}

async function postAudio<TResponse>(url: string, formData: FormData): Promise<TResponse> {
  const response = await fetch(url, {
    method: "POST",
    body: formData,
  });

  const payload = (await response.json()) as TResponse & { error?: string };

  if (!response.ok) {
    throw new Error(payload.error || "Audio request failed.");
  }

  return payload;
}

export function StageExperience({
  bootstrap,
  parentHref,
  parentLabel,
  parentDisplayName,
}: StageExperienceProps) {
  const [stageState, setStageState] = useState<StageState>("idle");
  const [mode, setMode] = useState<"talk" | "calm">("talk");
  const [assistantText, setAssistantText] = useState(
    bootstrap.childProfile.defaultGreeting,
  );
  const [messages, setMessages] = useState<TranscriptMessage[]>([]);
  const [statusNote, setStatusNote] = useState(
    "点一下下面的大按钮，雪歌就会开始今天的小舞台。",
  );
  const [inputText, setInputText] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [songTitle, setSongTitle] = useState(bootstrap.featuredSongs[0] ?? "Let It Go");
  const [duetEnabled, setDuetEnabled] = useState(bootstrap.featureFlags.duetMode);
  const [lyricPrompts, setLyricPrompts] = useState<string[]>([]);
  const [sessionStartedAt, setSessionStartedAt] = useState<string | null>(null);
  const [draft, setDraft] = useState<SessionDraft>(buildEmptyDraft());
  const [summary, setSummary] = useState<SummaryRecord | null>(null);
  const [localSongUrl, setLocalSongUrl] = useState<string | null>(null);
  const [localSongName, setLocalSongName] = useState<string | null>(null);

  const stageStateRef = useRef<StageState>("idle");
  const sessionStartedAtRef = useRef<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const createdAudioUrlRef = useRef<string | null>(null);
  const deferredSongTitle = useDeferredValue(songTitle);

  useEffect(() => {
    stageStateRef.current = stageState;
  }, [stageState]);

  const resetForNewSession = () => {
    const nextStartedAt = new Date().toISOString();
    sessionStartedAtRef.current = nextStartedAt;

    startTransition(() => {
      setSessionStartedAt(nextStartedAt);
      setDraft(buildEmptyDraft());
      setSummary(null);
      setMessages([]);
      setLyricPrompts([]);
    });

    return nextStartedAt;
  };

  const ensureSessionStarted = () => {
    if (!sessionStartedAtRef.current || summary) {
      return resetForNewSession();
    }

    return sessionStartedAtRef.current;
  };

  const cleanupRecording = () => {
    recorderRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    audioChunksRef.current = [];
    setIsRecording(false);
  };

  const playAssistantAudio = async (text: string, audioBase64?: string | null) => {
    if (typeof window === "undefined") {
      return;
    }

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    if (audioBase64) {
      const audio = new Audio(`data:audio/mp3;base64,${audioBase64}`);
      try {
        await audio.play();
        return;
      } catch {
        // Fall back to browser speech synthesis below.
      }
    }

    if ("speechSynthesis" in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "zh-CN";
      utterance.rate = mode === "calm" ? 0.85 : 0.98;
      window.speechSynthesis.speak(utterance);
    }
  };

  const applyTurnResponse = (
    response: TurnResponse,
    options?: {
      activity?: "talk" | "sing" | "calm";
      childText?: string;
      nextMode?: "talk" | "calm";
      songValue?: string;
    },
  ) => {
    startTransition(() => {
      setStageState(response.nextState);
      setAssistantText(response.assistantText);
      if (options?.nextMode) {
        setMode(options.nextMode);
      }
      setStatusNote(
        response.safetyFlag === "NONE"
          ? response.parentNote ||
              (options?.activity === "sing"
                ? "如果手机键盘有语音输入，也可以直接对着输入框说。"
                : "如果网页录音不方便，也可以直接使用手机键盘语音输入。")
          : "雪歌刚刚把话题轻轻带回了更安全的方向。",
      );
      setMessages((current) => {
        const nextMessages = [...current];
        const childText = options?.childText ?? response.transcriptText;

        if (childText) {
          nextMessages.push({
            id: `${Date.now()}-child`,
            speaker: "child",
            text: childText,
          });
        }

        nextMessages.push({
          id: `${Date.now()}-assistant`,
          speaker: "assistant",
          text: response.assistantText,
        });

        return nextMessages.slice(-12);
      });
      setLyricPrompts(response.lyricPrompts ?? []);
      setDraft((current) => ({
        activitiesUsed: options?.activity
          ? mergeUnique(current.activitiesUsed, [options.activity])
          : current.activitiesUsed,
        songsAttempted:
          options?.songValue || response.memoryCandidate?.type === "SONG"
            ? mergeUnique(current.songsAttempted, [
                options?.songValue ?? response.memoryCandidate?.value ?? "",
              ]).filter(Boolean)
            : current.songsAttempted,
        learningMoments: response.learningMoment
          ? mergeUnique(current.learningMoments, [response.learningMoment])
          : current.learningMoments,
        moodSignals: [...current.moodSignals, response.moodSignal],
        safetyFlags: [...current.safetyFlags, response.safetyFlag],
        parentNotes: response.parentNote
          ? mergeUnique(current.parentNotes, [response.parentNote])
          : current.parentNotes,
        memoryCandidates: upsertCandidate(
          current.memoryCandidates,
          response.memoryCandidate ?? undefined,
        ),
      }));
    });

    void playAssistantAudio(response.assistantText, response.audioBase64 ?? null);
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    } else {
      cleanupRecording();
    }
  };

  useEffect(() => {
    return () => {
      cleanupRecording();

      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }

      if (createdAudioUrlRef.current) {
        URL.revokeObjectURL(createdAudioUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (!document.hidden) {
        return;
      }

      const currentStageState = stageStateRef.current;

      if (
        currentStageState === "idle" ||
        currentStageState === "summary" ||
        currentStageState === "sing" ||
        currentStageState === "duet"
      ) {
        return;
      }

      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      } else {
        cleanupRecording();
      }

      startTransition(() => {
        setStageState("idle");
        setMode("talk");
        setStatusNote("小舞台先轻轻回到开始，我们准备好了再继续。");
      });
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  const handleStartTalk = async () => {
    if (isBusy) {
      return;
    }

    ensureSessionStarted();
    setIsBusy(true);

    try {
      const response = await postJson<TurnResponse>("/api/session/start-turn", {
        childProfileId: bootstrap.childProfile.id,
      });

      applyTurnResponse(response, {
        activity: "talk",
        nextMode: "talk",
      });
    } catch (error) {
      setStatusNote(
        error instanceof Error ? error.message : "聊天入口暂时不可用，请稍后再试。",
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleSubmitText = async () => {
    if (isBusy || !inputText.trim()) {
      return;
    }

    if (!(stageState === "listening" || stageState === "responding" || stageState === "calm")) {
      setStatusNote("先点一下聊天或安静模式，再把想说的话告诉雪歌。");
      return;
    }

    setIsBusy(true);
    const nextInput = inputText.trim();
    setInputText("");

    try {
      const response = await postJson<TurnResponse>("/api/session/submit-text", {
        childProfileId: bootstrap.childProfile.id,
        currentState: stageState,
        mode,
        inputText: nextInput,
      });

      applyTurnResponse(response, {
        activity: mode === "calm" ? "calm" : "talk",
        childText: nextInput,
        nextMode: mode,
      });
    } catch (error) {
      setStatusNote(
        error instanceof Error ? error.message : "发送文字失败了，我们可以再试一次。",
      );
      setInputText(nextInput);
    } finally {
      setIsBusy(false);
    }
  };

  const handleStartRecording = async () => {
    if (isBusy || isRecording) {
      return;
    }

    if (!(stageState === "listening" || stageState === "responding" || stageState === "calm")) {
      setStatusNote("先点一下聊天或安静模式，再开始录音。");
      return;
    }

    if (
      typeof window === "undefined" ||
      !("MediaRecorder" in window) ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setStatusNote("这个浏览器暂时不支持网页录音，可以直接打字或用手机键盘语音输入。");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);

      streamRef.current = stream;
      recorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.addEventListener("dataavailable", (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      });

      recorder.addEventListener("stop", async () => {
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });

        cleanupRecording();
        setIsBusy(true);

        try {
          const formData = new FormData();
          formData.append("childProfileId", bootstrap.childProfile.id);
          formData.append("currentState", stageState);
          formData.append("mode", mode);
          formData.append("audio", new File([blob], "turn.webm", { type: blob.type }));

          const response = await postAudio<TurnResponse>("/api/session/submit-audio", formData);
          applyTurnResponse(response, {
            activity: mode === "calm" ? "calm" : "talk",
            nextMode: mode,
          });
        } catch (error) {
          setStatusNote(
            error instanceof Error
              ? error.message
              : "录音发送失败了，换成输入框也可以继续。",
          );
        } finally {
          setIsBusy(false);
        }
      });

      recorder.start();
      setIsRecording(true);
      setStatusNote("录音已经开始，再点一次就会把这一轮语音交给雪歌。");
    } catch {
      cleanupRecording();
      setStatusNote("麦克风权限没有打开，先用输入框或手机键盘语音输入也可以。");
    }
  };

  const handleToggleRecording = async () => {
    if (isRecording) {
      stopRecording();
      return;
    }

    await handleStartRecording();
  };

  const handleEnterSing = async (nextSongTitle?: string) => {
    if (isBusy) {
      return;
    }

    const chosenSong = (nextSongTitle ?? songTitle).trim();

    if (!chosenSong) {
      setStatusNote("先选一首今天想唱的歌吧。");
      return;
    }

    ensureSessionStarted();
    setIsBusy(true);

    try {
      const response = await postJson<TurnResponse>("/api/session/enter-sing", {
        childProfileId: bootstrap.childProfile.id,
        currentState: stageState === "fallback" ? "idle" : stageState,
        songTitle: chosenSong,
        duetEnabled: duetEnabled && bootstrap.featureFlags.duetMode,
      });

      applyTurnResponse(response, {
        activity: "sing",
        nextMode: "talk",
        songValue: chosenSong,
      });
    } catch (error) {
      setStatusNote(
        error instanceof Error ? error.message : "唱歌模式暂时没有打开，再试一次吧。",
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleEnterCalm = async () => {
    if (isBusy || !bootstrap.featureFlags.calmMode) {
      return;
    }

    ensureSessionStarted();
    setIsBusy(true);

    try {
      const response = await postJson<TurnResponse>("/api/session/enter-calm", {
        childProfileId: bootstrap.childProfile.id,
        currentState: stageState === "fallback" ? "idle" : stageState,
      });

      applyTurnResponse(response, {
        activity: "calm",
        nextMode: "calm",
      });
    } catch (error) {
      setStatusNote(
        error instanceof Error ? error.message : "安静模式暂时不可用，我们稍后再试。",
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleEndSession = async () => {
    const startedAt = sessionStartedAtRef.current;

    if (!startedAt) {
      setStatusNote("今天的小舞台还没有开始，先点一下聊天、唱歌或安静模式吧。");
      return;
    }

    setIsBusy(true);

    try {
      const response = await postJson<{ summary: SummaryRecord }>("/api/session/end", {
        childProfileId: bootstrap.childProfile.id,
        sessionStartedAt: startedAt,
        sessionEndedAt: new Date().toISOString(),
        activitiesUsed: draft.activitiesUsed,
        songsAttempted: draft.songsAttempted,
        learningMoments: draft.learningMoments,
        moodSignals: draft.moodSignals,
        safetyFlags: draft.safetyFlags,
        parentNotes: draft.parentNotes,
        memoryCandidates: draft.memoryCandidates,
      });

      sessionStartedAtRef.current = null;

      startTransition(() => {
        setSummary(response.summary);
        setStageState("summary");
        setStatusNote("这一轮小舞台已经轻轻收尾，家长可以在摘要里看看今天的亮点。");
      });
    } catch (error) {
      setStatusNote(
        error instanceof Error ? error.message : "结束会话时出了点小问题，请再试一次。",
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleNewSession = () => {
    sessionStartedAtRef.current = null;
    startTransition(() => {
      setStageState("idle");
      setMode("talk");
      setAssistantText(bootstrap.childProfile.defaultGreeting);
      setSessionStartedAt(null);
      setDraft(buildEmptyDraft());
      setMessages([]);
      setLyricPrompts([]);
      setSummary(null);
      setStatusNote("新的小舞台已经准备好啦。");
    });
  };

  const handleSongFileChange = (event: { target: HTMLInputElement }) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    if (createdAudioUrlRef.current) {
      URL.revokeObjectURL(createdAudioUrlRef.current);
    }

    const createdUrl = URL.createObjectURL(file);
    createdAudioUrlRef.current = createdUrl;

    setLocalSongUrl(createdUrl);
    setLocalSongName(file.name);

    const suggestedTitle = file.name.replace(/\.[^/.]+$/, "");

    if (suggestedTitle) {
      setSongTitle(suggestedTitle);
    }

    setStatusNote("本地歌曲已经载入好了，点播放键后就可以一起唱。");
  };

  const composerEnabled =
    stageState === "listening" || stageState === "responding" || stageState === "calm";

  return (
    <section className="mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-6xl flex-col gap-4 lg:grid lg:grid-cols-[1.45fr_0.95fr]">
      <div className="aurora-shell glass-panel relative overflow-hidden rounded-[2rem] p-5 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-cyan-100/70">
              private family stage
            </p>
            <h1 className="display-title mt-2 text-3xl font-extrabold sm:text-4xl">
              雪歌小舞台
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-cyan-50/78 sm:text-base">
              一个为中文小朋友准备的暖暖语音陪伴空间。先聊天，再唱歌，偶尔穿插一点小小学习。
            </p>
            <p className="mt-2 text-xs text-cyan-100/60">
              {sessionStartedAt
                ? `本轮开始于 ${new Date(sessionStartedAt).toLocaleTimeString("zh-CN")}`
                : "本轮还没开始"}
            </p>
          </div>
          <div className="flex flex-col items-end gap-2 text-right">
            <Link
              href={parentHref}
              className="rounded-full border border-white/15 bg-white/8 px-4 py-2 text-sm font-semibold text-cyan-50 transition hover:bg-white/14"
            >
              {parentLabel}
            </Link>
            <p className="text-xs text-cyan-100/65">
              {parentDisplayName ? `欢迎回来，${parentDisplayName}` : "家长摘要与设置在舞台外侧"}
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
          <div className="glass-panel relative overflow-hidden rounded-[1.75rem] border border-white/10 p-5">
            <div className="stage-ring" />
            <div className="relative flex min-h-[20rem] flex-col justify-between gap-4">
              <div className="flex items-center justify-between gap-3">
                <div className="rounded-full border border-cyan-200/20 bg-cyan-100/8 px-3 py-1 text-xs tracking-[0.2em] text-cyan-100/70">
                  {stageState.toUpperCase()}
                </div>
                <div className="rounded-full border border-amber-200/20 bg-amber-100/8 px-3 py-1 text-xs text-amber-100/80">
                  当前准备: {deferredSongTitle}
                </div>
              </div>

              <div className="mx-auto flex flex-col items-center">
                <div className="relative flex h-52 w-52 items-center justify-center rounded-full border border-white/14 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.22),transparent_36%),linear-gradient(180deg,rgba(157,232,255,0.25),rgba(255,255,255,0.08))] shadow-[0_24px_60px_rgba(8,16,34,0.45)]">
                  <div className="absolute bottom-5 h-20 w-24 rounded-[999px_999px_42px_42px] bg-gradient-to-b from-cyan-100/65 via-cyan-200/35 to-cyan-300/15" />
                  <div className="absolute top-8 h-16 w-16 rounded-full border border-white/25 bg-gradient-to-b from-white/95 to-cyan-100/50" />
                  <div className="absolute top-4 text-xs font-bold tracking-[0.35em] text-cyan-50/80">
                    雪歌
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="rounded-[1.4rem] border border-white/12 bg-slate-950/25 p-4">
                  <p className="text-xs uppercase tracking-[0.22em] text-cyan-100/60">
                    雪歌正在说
                  </p>
                  <p className="mt-2 text-lg leading-8 text-white sm:text-xl">
                    {assistantText}
                  </p>
                </div>
                <p className="text-sm leading-6 text-cyan-50/72">{statusNote}</p>
              </div>
            </div>
          </div>

          <div className="glass-panel flex flex-col rounded-[1.75rem] border border-white/10 p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="display-title text-xl font-bold">今天的小舞台进度</h2>
              <div className="rounded-full border border-white/12 px-3 py-1 text-xs text-cyan-100/75">
                主要语言 {bootstrap.childProfile.primaryLanguage}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3">
              <button
                type="button"
                onClick={handleStartTalk}
                disabled={isBusy}
                className="rounded-[1.3rem] bg-cyan-300/90 px-4 py-4 text-left text-slate-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <p className="display-title text-lg font-black">聊天</p>
                <p className="mt-1 text-sm font-medium text-slate-900/75">
                  开始一轮暖暖对话
                </p>
              </button>
              <button
                type="button"
                onClick={() => void handleEnterSing()}
                disabled={isBusy}
                className="rounded-[1.3rem] bg-amber-300/90 px-4 py-4 text-left text-slate-950 transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <p className="display-title text-lg font-black">唱歌</p>
                <p className="mt-1 text-sm font-medium text-slate-900/75">
                  进入 Frozen 风格合唱
                </p>
              </button>
              <button
                type="button"
                onClick={handleEnterCalm}
                disabled={isBusy || !bootstrap.featureFlags.calmMode}
                className="rounded-[1.3rem] bg-white/12 px-4 py-4 text-left transition hover:bg-white/18 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <p className="display-title text-lg font-black">安静</p>
                <p className="mt-1 text-sm text-cyan-50/78">慢慢呼吸，轻轻聊天</p>
              </button>
            </div>

            <div className="soft-scrollbar mt-4 flex-1 overflow-y-auto rounded-[1.4rem] border border-white/10 bg-slate-950/18 p-4">
              {messages.length === 0 ? (
                <div className="space-y-3 text-sm leading-6 text-cyan-50/70">
                  <p>聊天后会把孩子说的话和雪歌的回应留在这里，方便今天的小舞台结束时生成家长摘要。</p>
                  <p>如果手机键盘支持语音输入，也可以直接对着输入框说，这会比网页录音更稳定。</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={`rounded-[1.2rem] px-4 py-3 text-sm leading-6 ${
                        message.speaker === "assistant"
                          ? "bg-cyan-100/10 text-cyan-50"
                          : "bg-white/10 text-white"
                      }`}
                    >
                      <p className="mb-1 text-xs uppercase tracking-[0.18em] text-cyan-100/55">
                        {message.speaker === "assistant"
                          ? "雪歌"
                          : bootstrap.childProfile.displayName}
                      </p>
                      <p>{message.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="glass-panel rounded-[1.75rem] p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="display-title text-xl font-bold">说话区</h2>
            <div className="rounded-full border border-white/12 px-3 py-1 text-xs text-cyan-100/70">
              {mode === "calm" ? "calm mode" : "talk mode"}
            </div>
          </div>
          <textarea
            value={inputText}
            onChange={(event) => setInputText(event.target.value)}
            placeholder={
              composerEnabled
                ? "把想说的话告诉雪歌，也可以用手机键盘语音输入。"
                : "先点一下聊天或安静模式，再开始说。"
            }
            disabled={!composerEnabled || isBusy}
            rows={4}
            className="mt-4 w-full rounded-[1.35rem] border border-white/12 bg-slate-950/18 px-4 py-3 text-base text-white outline-none transition placeholder:text-cyan-100/35 focus:border-cyan-200/35 disabled:cursor-not-allowed disabled:opacity-60"
          />
          <div className="mt-4 grid grid-cols-[1fr_auto_auto] gap-3">
            <button
              type="button"
              onClick={() => void handleSubmitText()}
              disabled={isBusy || !composerEnabled || !inputText.trim()}
              className="rounded-full bg-cyan-300/90 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              发送这一轮
            </button>
            <button
              type="button"
              onClick={() => void handleToggleRecording()}
              disabled={isBusy || !composerEnabled}
              className="rounded-full border border-white/12 bg-white/8 px-4 py-3 text-sm font-semibold text-cyan-50 transition hover:bg-white/14 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isRecording ? "结束录音" : "网页录音"}
            </button>
            <button
              type="button"
              onClick={handleEndSession}
              disabled={isBusy}
              className="rounded-full border border-amber-200/20 bg-amber-100/10 px-4 py-3 text-sm font-semibold text-amber-50 transition hover:bg-amber-100/16 disabled:cursor-not-allowed disabled:opacity-60"
            >
              结束本轮
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {bootstrap.learningPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => setInputText(prompt)}
                className="rounded-full border border-white/10 bg-white/6 px-3 py-2 text-sm text-cyan-50/82 transition hover:bg-white/12"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>

        <div className="glass-panel rounded-[1.75rem] p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="display-title text-xl font-bold">唱歌区</h2>
            <div className="text-xs text-cyan-100/70">使用家长本地歌曲，不内置版权内容</div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {bootstrap.featuredSongs.map((featuredSong) => (
              <button
                key={featuredSong}
                type="button"
                onClick={() => {
                  setSongTitle(featuredSong);
                  void handleEnterSing(featuredSong);
                }}
                className={`rounded-full px-3 py-2 text-sm transition ${
                  songTitle === featuredSong
                    ? "bg-amber-300/90 text-slate-950"
                    : "border border-white/10 bg-white/8 text-amber-50 hover:bg-white/14"
                }`}
              >
                {featuredSong}
              </button>
            ))}
          </div>

          <input
            value={songTitle}
            onChange={(event) => setSongTitle(event.target.value)}
            className="mt-4 w-full rounded-[1.25rem] border border-white/12 bg-slate-950/18 px-4 py-3 text-base text-white outline-none transition focus:border-amber-200/40"
            placeholder="输入今天要唱的歌名"
          />

          <div className="mt-4 flex items-center justify-between gap-4 rounded-[1.25rem] border border-white/10 bg-slate-950/18 px-4 py-3">
            <label className="text-sm text-cyan-50/82">
              <span className="mr-2 font-semibold text-white">亲子对唱</span>
              {bootstrap.featureFlags.duetMode ? "爸爸妈妈可以接唱第二句" : "Milestone 1 后段开启"}
            </label>
            <button
              type="button"
              onClick={() => setDuetEnabled((current) => !current)}
              disabled={!bootstrap.featureFlags.duetMode}
              className={`rounded-full px-3 py-1 text-sm font-semibold transition ${
                duetEnabled && bootstrap.featureFlags.duetMode
                  ? "bg-amber-300/90 text-slate-950"
                  : "border border-white/12 bg-white/8 text-cyan-50/80"
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {duetEnabled ? "已打开" : "先关闭"}
            </button>
          </div>

          <label className="mt-4 flex cursor-pointer items-center justify-between rounded-[1.25rem] border border-dashed border-white/18 bg-white/6 px-4 py-3 text-sm text-cyan-50/82 transition hover:bg-white/10">
            <span>{localSongName ? `已载入 ${localSongName}` : "选择家长本地歌曲文件"}</span>
            <span className="rounded-full border border-white/12 px-3 py-1 text-xs">选择文件</span>
            <input type="file" accept="audio/*" className="hidden" onChange={handleSongFileChange} />
          </label>

          {localSongUrl ? (
            <audio controls src={localSongUrl} className="mt-4 w-full" />
          ) : null}

          <div className="mt-4 rounded-[1.25rem] border border-white/10 bg-slate-950/18 p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-amber-100/60">唱歌提示</p>
            <div className="mt-3 space-y-2 text-sm leading-6 text-cyan-50/78">
              {lyricPrompts.length > 0 ? (
                lyricPrompts.map((prompt) => <p key={prompt}>{prompt}</p>)
              ) : (
                <>
                  <p>先选一首歌，再让雪歌起拍。</p>
                  <p>本地歌曲只在你的设备上播放，服务端不会保存原始音频。</p>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="glass-panel rounded-[1.75rem] p-5">
          <h2 className="display-title text-xl font-bold">家长放心点</h2>
          <ul className="mt-4 space-y-3 text-sm leading-6 text-cyan-50/78">
            <li>原始语音默认不持久化，只保留会话摘要和少量仪式记忆。</li>
            <li>如果识别不清楚，雪歌会温柔简化，而不是装作听懂。</li>
            <li>更详细的会话摘要和记忆清理入口都放在舞台外的家长页面。</li>
          </ul>
        </div>
      </div>

      {summary ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-4 backdrop-blur-sm sm:items-center">
          <div className="glass-panel w-full max-w-xl rounded-[2rem] p-6">
            <p className="text-xs uppercase tracking-[0.24em] text-cyan-100/65">
              session-end trust view
            </p>
            <h2 className="display-title mt-2 text-2xl font-black">今天的小舞台摘要</h2>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-[1.2rem] bg-white/8 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-cyan-100/60">时长</p>
                <p className="mt-2 text-lg font-bold">{summary.durationBand}</p>
              </div>
              <div className="rounded-[1.2rem] bg-white/8 p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-cyan-100/60">情绪</p>
                <p className="mt-2 text-lg font-bold">{moodLabel[summary.moodSignal]}</p>
              </div>
            </div>

            <div className="mt-4 space-y-3 rounded-[1.2rem] bg-white/8 p-4 text-sm leading-6 text-cyan-50/82">
              <p>
                <span className="font-semibold text-white">活动:</span>{" "}
                {summary.activitiesUsed.length > 0 ? summary.activitiesUsed.join(" / ") : "轻松闲聊"}
              </p>
              <p>
                <span className="font-semibold text-white">唱到的歌:</span>{" "}
                {summary.songsAttempted.length > 0 ? summary.songsAttempted.join("、") : "今天还没有正式唱起来"}
              </p>
              <p>
                <span className="font-semibold text-white">学习瞬间:</span>{" "}
                {summary.learningMoments.length > 0
                  ? summary.learningMoments.join("；")
                  : "以陪伴和聊天为主"}
              </p>
              <p>
                <span className="font-semibold text-white">家长备注:</span> {summary.parentNote}
              </p>
              <p>
                <span className="font-semibold text-white">安全状态:</span>{" "}
                {safetyLabel[summary.safetyFlag]}
              </p>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleNewSession}
                className="rounded-full bg-cyan-300/90 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-cyan-200"
              >
                开始新一轮
              </button>
              <Link
                href={parentHref}
                className="rounded-full border border-white/12 bg-white/8 px-4 py-3 text-sm font-semibold text-cyan-50 transition hover:bg-white/14"
              >
                打开{parentLabel}
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
