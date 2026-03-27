import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { logError, logWarn } from "@/lib/server-log";

type ErrorPayload = {
  error: string;
  details?: unknown;
};

export const jsonOk = <T>(data: T, init?: ResponseInit) =>
  NextResponse.json(data, init);

export const jsonError = (
  payload: ErrorPayload,
  status: number,
  init?: ResponseInit,
) =>
  NextResponse.json(payload, {
    status,
    ...init,
  });

export const handleRouteError = (error: unknown) => {
  if (error instanceof ZodError) {
    logWarn("route", "Request validation failed.", {
      details: error.flatten(),
    });

    return jsonError(
      {
        error: "Invalid request payload.",
        details: error.flatten(),
      },
      400,
    );
  }

  if (error instanceof Error && error.message === "UNAUTHORIZED") {
    logWarn("route", "Unauthorized parent action blocked.");

    return jsonError(
      {
        error: "Parent authentication required.",
      },
      401,
    );
  }

  logError("route", "Unhandled route error.", error);

  return jsonError(
    {
      error: "Unexpected server error.",
    },
    500,
  );
};
