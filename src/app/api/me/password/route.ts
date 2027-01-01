import { changePasswordSchema } from "@/schemas/auth";
import { handler, parseJson } from "@/server/http";
import { requireUser } from "@/server/services/access";
import { changePassword } from "@/server/services/auth.service";

export const POST = handler(async (req) => {
  const { user, sessionId } = await requireUser();
  const input = await parseJson(req, changePasswordSchema);
  await changePassword(user.id, sessionId, input);
  return new Response(null, { status: 204 });
});
