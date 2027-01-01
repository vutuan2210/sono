import { handler } from "@/server/http";
import { requireUser } from "@/server/services/access";
import { getBalances } from "@/server/services/balance.service";

export const GET = handler(async (_req, ctx: RouteContext<"/api/groups/[groupId]/balances">) => {
  const { user } = await requireUser();
  const { groupId } = await ctx.params;
  return Response.json(await getBalances(user.id, groupId));
});
