import { statsQuery } from "@/schemas/stats";
import { handler } from "@/server/http";
import { requireUser } from "@/server/services/access";
import { getGroupStats } from "@/server/services/stats.service";

export const GET = handler(async (req, ctx: RouteContext<"/api/groups/[groupId]/stats">) => {
  const { user } = await requireUser();
  const { groupId } = await ctx.params;
  const range = statsQuery.parse(Object.fromEntries(new URL(req.url).searchParams));
  return Response.json(await getGroupStats(user.id, groupId, range));
});
