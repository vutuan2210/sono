import { updateGroupSchema } from "@/schemas/group";
import { handler, parseJson } from "@/server/http";
import { requireUser } from "@/server/services/access";
import { getGroup, updateGroup } from "@/server/services/group.service";
import { deleteGroup } from "@/server/services/membership.service";

export const GET = handler(async (_req, ctx: RouteContext<"/api/groups/[groupId]">) => {
  const { user } = await requireUser();
  const { groupId } = await ctx.params;
  return Response.json(await getGroup(user.id, groupId));
});

export const PATCH = handler(async (req, ctx: RouteContext<"/api/groups/[groupId]">) => {
  const { user } = await requireUser();
  const { groupId } = await ctx.params;
  const input = await parseJson(req, updateGroupSchema);
  return Response.json({ group: await updateGroup(user.id, groupId, input) });
});

export const DELETE = handler(async (_req, ctx: RouteContext<"/api/groups/[groupId]">) => {
  const { user } = await requireUser();
  const { groupId } = await ctx.params;
  await deleteGroup(user.id, groupId);
  return new Response(null, { status: 204 });
});
