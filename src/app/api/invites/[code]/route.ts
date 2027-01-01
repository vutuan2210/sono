import { handler } from "@/server/http";
import { requireUser } from "@/server/services/access";
import { previewInvite } from "@/server/services/group.service";

/** Xem trước nhóm. Chỉ đọc, không ghi gì. */
export const GET = handler(async (_req, ctx: RouteContext<"/api/invites/[code]">) => {
  const { user } = await requireUser();
  const { code } = await ctx.params;
  return Response.json(await previewInvite(user.id, code));
});
