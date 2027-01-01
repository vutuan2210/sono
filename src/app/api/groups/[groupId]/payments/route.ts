import { createPaymentSchema, listPaymentsQuery } from "@/schemas/payment";
import { handler, parseJson } from "@/server/http";
import { requireUser } from "@/server/services/access";
import { createPayment, listPayments } from "@/server/services/payment.service";

export const GET = handler(async (req, ctx: RouteContext<"/api/groups/[groupId]/payments">) => {
  const { user } = await requireUser();
  const { groupId } = await ctx.params;
  const query = listPaymentsQuery.parse(Object.fromEntries(new URL(req.url).searchParams));
  return Response.json(await listPayments(user.id, groupId, query));
});

export const POST = handler(async (req, ctx: RouteContext<"/api/groups/[groupId]/payments">) => {
  const { user } = await requireUser();
  const { groupId } = await ctx.params;
  const input = await parseJson(req, createPaymentSchema);
  return Response.json(await createPayment(user.id, groupId, input), { status: 201 });
});
