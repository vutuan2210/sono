import { registerSchema } from "@/schemas/auth";
import { setSessionCookie } from "@/server/auth/session";
import { handler, parseJson } from "@/server/http";
import { register } from "@/server/services/auth.service";

export const POST = handler(async (req) => {
  const input = await parseJson(req, registerSchema);
  const { user, session } = await register(input, req.headers.get("user-agent"));
  await setSessionCookie(session.token, session.expiresAt);
  return Response.json({ user }, { status: 201 });
});
