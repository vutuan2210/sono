import { updateBillSchema } from "@/schemas/bill";
import { handler, parseJson } from "@/server/http";
import { requireUser } from "@/server/services/access";
import { deleteBill, getBill, updateBill } from "@/server/services/bill.service";

export const GET = handler(async (_req, ctx: RouteContext<"/api/bills/[billId]">) => {
  const { user } = await requireUser();
  const { billId } = await ctx.params;
  return Response.json({ bill: await getBill(user.id, billId) });
});

export const PUT = handler(async (req, ctx: RouteContext<"/api/bills/[billId]">) => {
  const { user } = await requireUser();
  const { billId } = await ctx.params;
  const input = await parseJson(req, updateBillSchema);
  return Response.json({ bill: await updateBill(user.id, billId, input) });
});

export const DELETE = handler(async (_req, ctx: RouteContext<"/api/bills/[billId]">) => {
  const { user } = await requireUser();
  const { billId } = await ctx.params;
  await deleteBill(user.id, billId);
  return new Response(null, { status: 204 });
});
