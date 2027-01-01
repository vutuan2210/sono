import { handler } from "@/server/http";
import { requireUser } from "@/server/services/access";
import { joinByInvite } from "@/server/services/group.service";

export const POST = handler(async (_req, ctx: RouteContext<"/api/invites/[code]/join">) => {
  const { user } = await requireUser();
  const { code } = await ctx.params;
  return Response.json(await joinByInvite(user.id, code));
});
