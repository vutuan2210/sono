import { handler } from "@/server/http";
import { requireUser } from "@/server/services/access";

export const GET = handler(async () => {
  const { user } = await requireUser();
  return Response.json({ user });
});
