import { db } from "@/lib/db";
import {
  DEFAULT_CHILD_NAME,
  DEFAULT_SONG_CHOICES,
  FEATURED_LEARNING_PROMPTS,
} from "@/lib/companion-config";
import { featureFlags } from "@/lib/feature-flags";
import { getPromotedMemories } from "@/lib/ritual-memory";

export type StageBootstrap = {
  childProfile: {
    id: string;
    displayName: string;
    primaryLanguage: string;
    defaultGreeting: string;
  };
  parentExists: boolean;
  featuredSongs: string[];
  learningPrompts: string[];
  featureFlags: typeof featureFlags;
};

export const ensureDefaultChildProfile = async () => {
  const existing = await db.childProfile.findFirst({
    orderBy: {
      createdAt: "asc",
    },
  });

  if (existing) {
    return existing;
  }

  return db.childProfile.create({
    data: {
      displayName: DEFAULT_CHILD_NAME,
      primaryLanguage: "zh-CN",
      defaultGreeting: "你好呀，我们今天想聊天，还是一起唱歌呢？",
    },
  });
};

export const hasParentAccount = async () => {
  const count = await db.parentUser.count();
  return count > 0;
};

export const getStageBootstrap = async (): Promise<StageBootstrap> => {
  const childProfile = await ensureDefaultChildProfile();
  const ritualMemories = await getPromotedMemories(childProfile.id);

  return {
    childProfile: {
      id: childProfile.id,
      displayName: childProfile.displayName,
      primaryLanguage: childProfile.primaryLanguage,
      defaultGreeting: childProfile.defaultGreeting,
    },
    parentExists: await hasParentAccount(),
    featuredSongs: [...new Set([...ritualMemories.songs, ...DEFAULT_SONG_CHOICES])].slice(
      0,
      5,
    ),
    learningPrompts: FEATURED_LEARNING_PROMPTS,
    featureFlags,
  };
};

export type JournalEntry = Awaited<ReturnType<typeof getJournalEntries>>[number];
export type SettingsSnapshot = Awaited<ReturnType<typeof getSettingsSnapshot>>;

export const getJournalEntries = async () => {
  const childProfile = await ensureDefaultChildProfile();

  return db.sessionSummary.findMany({
    where: {
      childProfileId: childProfile.id,
    },
    orderBy: {
      sessionStartedAt: "desc",
    },
    take: 30,
  });
};

export const getSettingsSnapshot = async () => {
  const childProfile = await ensureDefaultChildProfile();
  const ritualMemories = await db.ritualMemory.findMany({
    where: {
      childProfileId: childProfile.id,
    },
    orderBy: [{ promotedAt: "desc" }, { updatedAt: "desc" }],
  });

  return {
    childProfile,
    ritualMemories,
  };
};
