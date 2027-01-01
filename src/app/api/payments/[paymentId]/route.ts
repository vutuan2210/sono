import { updatePaymentSchema } from "@/schemas/payment";
import { handler, parseJson } from "@/server/http";
import { requireUser } from "@/server/services/access";
import { deletePayment, getPayment, updatePayment } from "@/server/services/payment.service";

export const GET = handler(async (_req, ctx: RouteContext<"/api/payments/[paymentId]">) => {
  const { user } = await requireUser();
  const { paymentId } = await ctx.params;
  return Response.json({ payment: await getPayment(user.id, paymentId) });
});

export const PUT = handler(async (req, ctx: RouteContext<"/api/payments/[paymentId]">) => {
  const { user } = await requireUser();
  const { paymentId } = await ctx.params;
  const input = await parseJson(req, updatePaymentSchema);
  return Response.json(await updatePayment(user.id, paymentId, input));
});

export const DELETE = handler(async (_req, ctx: RouteContext<"/api/payments/[paymentId]">) => {
  const { user } = await requireUser();
  const { paymentId } = await ctx.params;
  await deletePayment(user.id, paymentId);
  return new Response(null, { status: 204 });
});
