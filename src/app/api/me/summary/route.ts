import { handler } from "@/server/http";
import { requireUser } from "@/server/services/access";
import { getMySummary } from "@/server/services/stats.service";

export const GET = handler(async () => {
  const { user } = await requireUser();
  return Response.json(await getMySummary(user.id));
});
