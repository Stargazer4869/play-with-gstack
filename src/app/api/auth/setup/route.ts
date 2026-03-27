import { db } from "@/lib/db";
import { createParentSessionToken, createSessionCookie, hashPassword } from "@/lib/auth";
import { hasParentAccount } from "@/lib/bootstrap";
import { handleRouteError, jsonError, jsonOk } from "@/lib/http";
import { authPayloadSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const payload = authPayloadSchema.parse(await request.json());

    if (await hasParentAccount()) {
      return jsonError(
        {
          error: "A parent account already exists. Please sign in instead.",
        },
        409,
      );
    }

    const parent = await db.parentUser.create({
      data: {
        email: payload.email.toLowerCase(),
        passwordHash: await hashPassword(payload.password),
        displayName: payload.displayName?.trim() || "家长",
      },
    });

    const token = await createParentSessionToken({
      parentUserId: parent.id,
      email: parent.email,
    });

    const response = jsonOk({
      parent: {
        id: parent.id,
        email: parent.email,
        displayName: parent.displayName,
      },
    });
    const cookie = createSessionCookie(token);

    response.cookies.set(cookie.name, cookie.value, cookie.options);

    return response;
  } catch (error) {
    return handleRouteError(error);
  }
}
