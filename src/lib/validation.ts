import { z } from "zod";

export const authPayloadSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(72),
  displayName: z.string().trim().min(1).max(40).optional(),
});

export const startTurnSchema = z.object({
  childProfileId: z.string().min(1),
});

export const submitTextSchema = z.object({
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
  inputText: z.string().trim().min(1).max(500),
});

export const enterSingSchema = z.object({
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
  songTitle: z.string().trim().min(1).max(80),
  duetEnabled: z.boolean().default(false),
});

export const enterCalmSchema = z.object({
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
});

export const memoryCandidateSchema = z.object({
  type: z.enum(["SONG", "GREETING", "TOPIC"]),
  key: z.string().min(1).max(100),
  value: z.string().min(1).max(180),
  confidence: z.enum(["low", "high"]),
  parentConfirmed: z.boolean().optional(),
});

export const endSessionSchema = z.object({
  childProfileId: z.string().min(1),
  sessionStartedAt: z.string().datetime(),
  sessionEndedAt: z.string().datetime(),
  activitiesUsed: z.array(z.enum(["talk", "sing", "calm"])).default([]),
  songsAttempted: z.array(z.string().trim().min(1).max(80)).default([]),
  learningMoments: z.array(z.string().trim().min(1).max(120)).default([]),
  moodSignals: z
    .array(z.enum(["HAPPY", "CALM", "SHY", "FRUSTRATED", "SAD", "UNCLEAR"]))
    .default([]),
  safetyFlags: z
    .array(z.enum(["NONE", "GENTLE_REDIRECT_USED", "PARENT_REVIEW_SUGGESTED"]))
    .default([]),
  parentNotes: z.array(z.string().trim().min(1).max(200)).default([]),
  memoryCandidates: z.array(memoryCandidateSchema).default([]),
});

export const clearMemorySchema = z.object({
  childProfileId: z.string().min(1),
});
