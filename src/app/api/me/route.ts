import { updateProfileSchema } from "@/schemas/auth";
import { handler, parseJson } from "@/server/http";
import { requireUser } from "@/server/services/access";
import { updateProfile } from "@/server/services/auth.service";

export const PATCH = handler(async (req) => {
  const { user } = await requireUser();
  const input = await parseJson(req, updateProfileSchema);
  return Response.json({ user: await updateProfile(user.id, input) });
});
