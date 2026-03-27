import { MemoryType } from "@prisma/client";

import { db } from "@/lib/db";
import { featureFlags } from "@/lib/feature-flags";

export type MemoryCandidateInput = {
  type: MemoryType;
  key: string;
  value: string;
  confidence: "low" | "high";
  parentConfirmed?: boolean;
};

export const getPromotedMemories = async (childProfileId: string) => {
  const memories = await db.ritualMemory.findMany({
    where: {
      childProfileId,
      promotedAt: {
        not: null,
      },
    },
    orderBy: [{ updatedAt: "desc" }],
  });

  return {
    songs: memories
      .filter((memory) => memory.type === MemoryType.SONG)
      .map((memory) => memory.value),
    topics: memories
      .filter((memory) => memory.type === MemoryType.TOPIC)
      .map((memory) => memory.value),
    greeting:
      memories.find((memory) => memory.type === MemoryType.GREETING)?.value ?? null,
  };
};

export const clearRitualMemories = async (childProfileId: string) => {
  await db.ritualMemory.deleteMany({
    where: {
      childProfileId,
    },
  });
};

export const promoteMemoryCandidates = async (
  childProfileId: string,
  candidates: MemoryCandidateInput[],
) => {
  if (!featureFlags.memoryWrites) {
    return [];
  }

  const promoted = [];

  for (const candidate of candidates) {
    if (candidate.confidence === "low" && !candidate.parentConfirmed) {
      continue;
    }

    const existing = await db.ritualMemory.findUnique({
      where: {
        childProfileId_type_key: {
          childProfileId,
          type: candidate.type,
          key: candidate.key,
        },
      },
    });

    const nextSignalCount = (existing?.signalCount ?? 0) + 1;
    const shouldPromote = candidate.parentConfirmed || nextSignalCount >= 2;

    const record = await db.ritualMemory.upsert({
      where: {
        childProfileId_type_key: {
          childProfileId,
          type: candidate.type,
          key: candidate.key,
        },
      },
      update: {
        value: candidate.value,
        signalCount: nextSignalCount,
        promotedAt: existing?.promotedAt ?? (shouldPromote ? new Date() : null),
      },
      create: {
        childProfileId,
        type: candidate.type,
        key: candidate.key,
        value: candidate.value,
        signalCount: 1,
        promotedAt: shouldPromote ? new Date() : null,
      },
    });

    promoted.push(record);
  }

  return promoted;
};
