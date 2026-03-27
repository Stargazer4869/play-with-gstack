import { MemoryType, MoodSignal } from "@prisma/client";
import OpenAI from "openai";
import { z } from "zod";

import { buildSystemPrompt, fallbackPhrases } from "@/lib/companion-config";
import { logError, logInfo, logWarn } from "@/lib/server-log";

const replySchema = z.object({
  spokenText: z.string().min(1).max(240),
  moodSignal: z.enum(["HAPPY", "CALM", "SHY", "FRUSTRATED", "SAD", "UNCLEAR"]),
  learningMoment: z.string().max(120).optional().nullable(),
  parentNote: z.string().max(200).optional().nullable(),
  memoryCandidate: z
    .object({
      type: z.enum(["TOPIC", "GREETING"]),
      key: z.string().min(1).max(100),
      value: z.string().min(1).max(180),
      confidence: z.enum(["low", "high"]),
    })
    .nullable()
    .optional(),
});

export type CompanionReply = {
  spokenText: string;
  moodSignal: MoodSignal;
  learningMoment?: string;
  parentNote?: string;
  memoryCandidate?:
    | {
        type: MemoryType;
        key: string;
        value: string;
        confidence: "low" | "high";
      }
    | null;
};

const getClient = () => {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    logWarn("openai", "OPENAI_API_KEY is not configured. Falling back to deterministic reply.");
    return null;
  }

  return new OpenAI({
    apiKey,
    baseURL: process.env.OPENAI_BASE_URL || undefined,
  });
};

const chatModel = process.env.OPENAI_CHAT_MODEL ?? "gpt-4o-mini";
const transcriptionModel = process.env.OPENAI_TRANSCRIPTION_MODEL ?? "whisper-1";
const ttsModel = process.env.OPENAI_TTS_MODEL ?? "gpt-4o-mini-tts";
const ttsVoice = process.env.OPENAI_TTS_VOICE ?? "nova";

const extractJsonObject = (raw: string) => {
  const firstBrace = raw.indexOf("{");
  const lastBrace = raw.lastIndexOf("}");

  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error("No JSON object found in model response");
  }

  return JSON.parse(raw.slice(firstBrace, lastBrace + 1));
};

export const transcribeAudio = async (file: File) => {
  const client = getClient();

  if (!client) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  logInfo("openai", "Starting audio transcription.", {
    model: transcriptionModel,
    mimeType: file.type || "unknown",
    size: file.size,
  });

  const result = await client.audio.transcriptions.create({
    file,
    model: transcriptionModel,
  });

  return result.text.trim();
};

export const generateCompanionReply = async ({
  childName,
  mode,
  userText,
  ritualMemories,
}: {
  childName: string;
  mode: "talk" | "calm";
  userText: string;
  ritualMemories: {
    songs: string[];
    topics: string[];
    greeting?: string | null;
  };
}): Promise<CompanionReply | null> => {
  const client = getClient();

  if (!client) {
    return null;
  }

  logInfo("openai", "Starting companion chat completion.", {
    model: chatModel,
    mode,
    hasBaseUrl: Boolean(process.env.OPENAI_BASE_URL),
    inputLength: userText.length,
  });

  try {
    const completion = await client.chat.completions.create({
      model: chatModel,
      temperature: mode === "calm" ? 0.4 : 0.8,
      response_format: {
        type: "json_object",
      },
      messages: [
        {
          role: "system",
          content: buildSystemPrompt({
            childName,
            mode,
            ritualMemories,
          }),
        },
        {
          role: "user",
          content: userText,
        },
      ],
    });

    const rawContent = completion.choices[0]?.message?.content ?? "";
    logInfo("openai", "Companion chat completion returned content.", {
      rawPreview: rawContent.slice(0, 240),
    });
    const parsed = replySchema.parse(extractJsonObject(rawContent));

    return {
      spokenText: parsed.spokenText,
      moodSignal: MoodSignal[parsed.moodSignal],
      learningMoment: parsed.learningMoment ?? undefined,
      parentNote: parsed.parentNote ?? undefined,
      memoryCandidate: parsed.memoryCandidate
        ? {
            ...parsed.memoryCandidate,
            type: MemoryType[parsed.memoryCandidate.type],
          }
        : null,
    };
  } catch (error) {
    logError("openai", "Companion chat completion failed.", error, {
      model: chatModel,
      mode,
      hasBaseUrl: Boolean(process.env.OPENAI_BASE_URL),
      inputPreview: userText.slice(0, 120),
    });
    throw error;
  }
};

export const synthesizeSpeech = async (input: string) => {
  const client = getClient();

  if (!client) {
    return null;
  }

  try {
    const response = await client.audio.speech.create({
      model: ttsModel,
      voice: ttsVoice,
      input,
      response_format: "mp3",
    });

    return Buffer.from(await response.arrayBuffer()).toString("base64");
  } catch (error) {
    logError("openai", "Speech synthesis failed.", error, {
      model: ttsModel,
      voice: ttsVoice,
      inputPreview: input.slice(0, 120),
    });
    throw error;
  }
};

export const buildDeterministicFallback = ({
  mode,
}: {
  mode: "talk" | "calm";
}): CompanionReply => ({
  spokenText:
    mode === "calm"
      ? fallbackPhrases.calm[0]
      : fallbackPhrases.talk[0],
  moodSignal: mode === "calm" ? MoodSignal.CALM : MoodSignal.HAPPY,
  learningMoment:
    mode === "talk" ? "通过轻松交流继续建立语言熟悉感" : undefined,
  parentNote:
    mode === "talk"
      ? "本轮对话使用了安全降级回复。"
      : "本轮安静模式使用了安全降级回复。",
  memoryCandidate: null,
});
