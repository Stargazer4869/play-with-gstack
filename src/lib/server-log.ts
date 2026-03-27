const debugEnabled =
  process.env.NODE_ENV !== "production" ||
  ["1", "true", "yes", "on"].includes(
    (process.env.APP_DEBUG ?? "").toLowerCase(),
  );

const formatMeta = (meta?: Record<string, unknown>) => {
  if (!meta) {
    return "";
  }

  try {
    return ` ${JSON.stringify(meta)}`;
  } catch {
    return " [unserializable-meta]";
  }
};

const formatError = (error: unknown) => {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack,
    };
  }

  return {
    value: String(error),
  };
};

export const logInfo = (scope: string, message: string, meta?: Record<string, unknown>) => {
  if (!debugEnabled) {
    return;
  }

  console.info(`[snow-stage][${scope}] ${message}${formatMeta(meta)}`);
};

export const logWarn = (scope: string, message: string, meta?: Record<string, unknown>) => {
  console.warn(`[snow-stage][${scope}] ${message}${formatMeta(meta)}`);
};

export const logError = (
  scope: string,
  message: string,
  error?: unknown,
  meta?: Record<string, unknown>,
) => {
  const payload = {
    ...(meta ?? {}),
    ...(error ? { error: formatError(error) } : {}),
  };

  console.error(`[snow-stage][${scope}] ${message}${formatMeta(payload)}`);
};
