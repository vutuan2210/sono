import { handler } from "@/server/http";
import { requireUser } from "@/server/services/access";
import { leaveGroup } from "@/server/services/membership.service";

export const POST = handler(async (_req, ctx: RouteContext<"/api/groups/[groupId]/leave">) => {
  const { user } = await requireUser();
  const { groupId } = await ctx.params;
  await leaveGroup(user.id, groupId);
  return new Response(null, { status: 204 });
});
