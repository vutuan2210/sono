import { clearSessionCookie, readSessionToken } from "@/server/auth/session";
import { handler } from "@/server/http";
import { requireUser } from "@/server/services/access";
import { logout } from "@/server/services/auth.service";

export const POST = handler(async () => {
  await requireUser();
  await logout(await readSessionToken());
  await clearSessionCookie();
  return new Response(null, { status: 204 });
});
