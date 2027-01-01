import { loginSchema } from "@/schemas/auth";
import { readSessionToken, setSessionCookie } from "@/server/auth/session";
import { handler, parseJson } from "@/server/http";
import { login } from "@/server/services/auth.service";

export const POST = handler(async (req) => {
  const input = await parseJson(req, loginSchema);
  const { user, session } = await login(input, req.headers.get("user-agent"), await readSessionToken());
  await setSessionCookie(session.token, session.expiresAt);
  return Response.json({ user });
});
