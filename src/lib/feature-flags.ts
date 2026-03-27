const readBoolean = (value: string | undefined, fallback: boolean) => {
  if (value == null) {
    return fallback;
  }

  return !["0", "false", "no", "off"].includes(value.toLowerCase());
};

export const featureFlags = {
  calmMode: readBoolean(process.env.FEATURE_CALM_MODE, true),
  duetMode: readBoolean(process.env.FEATURE_DUET_MODE, true),
  memoryWrites: readBoolean(process.env.FEATURE_MEMORY_WRITES, true),
  parentJournal: readBoolean(process.env.FEATURE_PARENT_JOURNAL, true),
};
