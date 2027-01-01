import { transferOwnershipSchema } from "@/schemas/group";
import { handler, parseJson } from "@/server/http";
import { requireUser } from "@/server/services/access";
import { transferOwnership } from "@/server/services/membership.service";

export const POST = handler(async (req, ctx: RouteContext<"/api/groups/[groupId]/transfer-ownership">) => {
  const { user } = await requireUser();
  const { groupId } = await ctx.params;
  const input = await parseJson(req, transferOwnershipSchema);
  await transferOwnership(user.id, groupId, input.userId);
  return new Response(null, { status: 204 });
});
