import { createGroupSchema } from "@/schemas/group";
import { handler, parseJson } from "@/server/http";
import { requireUser } from "@/server/services/access";
import { createGroup, listMyGroups } from "@/server/services/group.service";

export const GET = handler(async () => {
  const { user } = await requireUser();
  return Response.json(await listMyGroups(user.id));
});

export const POST = handler(async (req) => {
  const { user } = await requireUser();
  const input = await parseJson(req, createGroupSchema);
  return Response.json({ group: await createGroup(user.id, input) }, { status: 201 });
});
