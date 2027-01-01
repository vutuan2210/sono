import { handler } from "@/server/http";
import { requireUser } from "@/server/services/access";
import { removeMember } from "@/server/services/membership.service";

export const DELETE = handler(async (_req, ctx: RouteContext<"/api/groups/[groupId]/members/[userId]">) => {
  const { user } = await requireUser();
  const { groupId, userId } = await ctx.params;
  await removeMember(user.id, groupId, userId);
  return new Response(null, { status: 204 });
});
