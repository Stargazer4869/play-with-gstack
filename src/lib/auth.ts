import { ParentUser } from "@prisma/client";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

import { db } from "@/lib/db";

const SESSION_COOKIE = "snow-stage-parent";
const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

type SessionPayload = {
  parentUserId: string;
  email: string;
};

const getSessionSecret = () =>
  new TextEncoder().encode(
    process.env.SESSION_SECRET ?? "dev-session-secret-change-me",
  );

export const hashPassword = async (password: string) => bcrypt.hash(password, 10);

export const verifyPassword = async (password: string, hash: string) =>
  bcrypt.compare(password, hash);

export const createParentSessionToken = async (payload: SessionPayload) =>
  new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(getSessionSecret());

export const getParentSession = async () => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) {
    return null;
  }

  try {
    const verified = await jwtVerify(token, getSessionSecret());
    return verified.payload as SessionPayload;
  } catch {
    return null;
  }
};

export const getAuthenticatedParent = async (): Promise<ParentUser | null> => {
  const session = await getParentSession();

  if (!session?.parentUserId) {
    return null;
  }

  return db.parentUser.findUnique({
    where: {
      id: session.parentUserId,
    },
  });
};

export const requireAuthenticatedParent = async (): Promise<ParentUser> => {
  const parent = await getAuthenticatedParent();

  if (!parent) {
    throw new Error("UNAUTHORIZED");
  }

  return parent;
};

export const createSessionCookie = (token: string) => ({
  name: SESSION_COOKIE,
  value: token,
  options: {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  },
});

export const clearSessionCookie = () => ({
  name: SESSION_COOKIE,
  value: "",
  options: {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  },
});
