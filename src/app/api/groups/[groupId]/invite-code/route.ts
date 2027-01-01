import { handler } from "@/server/http";
import { requireUser } from "@/server/services/access";
import { regenerateInviteCode } from "@/server/services/group.service";

export const POST = handler(async (_req, ctx: RouteContext<"/api/groups/[groupId]/invite-code">) => {
  const { user } = await requireUser();
  const { groupId } = await ctx.params;
  return Response.json(await regenerateInviteCode(user.id, groupId));
});
