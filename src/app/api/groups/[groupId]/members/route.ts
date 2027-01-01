import { handler } from "@/server/http";
import { requireUser } from "@/server/services/access";
import { listMembers } from "@/server/services/group.service";

export const GET = handler(async (req, ctx: RouteContext<"/api/groups/[groupId]/members">) => {
  const { user } = await requireUser();
  const { groupId } = await ctx.params;
  const includeLeft = new URL(req.url).searchParams.get("includeLeft") === "true";
  return Response.json(await listMembers(user.id, groupId, includeLeft));
});
