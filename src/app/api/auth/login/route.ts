import { db } from "@/lib/db";
import {
  createParentSessionToken,
  createSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { handleRouteError, jsonError, jsonOk } from "@/lib/http";
import { authPayloadSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const payload = authPayloadSchema.parse(await request.json());
    const parent = await db.parentUser.findUnique({
      where: {
        email: payload.email.toLowerCase(),
      },
    });

    if (!parent) {
      return jsonError(
        {
          error: "No parent account found for that email.",
        },
        401,
      );
    }

    const validPassword = await verifyPassword(payload.password, parent.passwordHash);

    if (!validPassword) {
      return jsonError(
        {
          error: "Incorrect password.",
        },
        401,
      );
    }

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
