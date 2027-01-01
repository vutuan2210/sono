import { createBillSchema, listBillsQuery } from "@/schemas/bill";
import { handler, parseJson } from "@/server/http";
import { requireUser } from "@/server/services/access";
import { createBill, listBills } from "@/server/services/bill.service";

export const GET = handler(async (req, ctx: RouteContext<"/api/groups/[groupId]/bills">) => {
  const { user } = await requireUser();
  const { groupId } = await ctx.params;
  const query = listBillsQuery.parse(Object.fromEntries(new URL(req.url).searchParams));
  return Response.json(await listBills(user.id, groupId, query));
});

export const POST = handler(async (req, ctx: RouteContext<"/api/groups/[groupId]/bills">) => {
  const { user } = await requireUser();
  const { groupId } = await ctx.params;
  const input = await parseJson(req, createBillSchema);
  return Response.json({ bill: await createBill(user.id, groupId, input) }, { status: 201 });
});
