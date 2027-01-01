import { handler, parseUpload } from "@/server/http";
import { requireUser } from "@/server/services/access";
import { deleteReceipt, getReceipt, setReceipt } from "@/server/services/receipt.service";
import { MAX_UPLOAD_BYTES } from "@/server/storage/image";

export const GET = handler(async (req, ctx: RouteContext<"/api/bills/[billId]/receipt">) => {
  const { user } = await requireUser();
  const { billId } = await ctx.params;
  const { data, etag } = await getReceipt(user.id, billId);
  // Quyền đã kiểm xong ở trên; ETag chỉ để trình duyệt khỏi tải lại ảnh chưa đổi (tên file đổi mỗi lần upload).
  const headers = {
    ETag: etag,
    "Cache-Control": "private, no-cache",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'",
  };
  if (req.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });
  return new Response(new Uint8Array(data), { headers: { ...headers, "Content-Type": "image/webp" } });
});

export const POST = handler(async (req, ctx: RouteContext<"/api/bills/[billId]/receipt">) => {
  const { user } = await requireUser();
  const { billId } = await ctx.params;
  const file = await parseUpload(req, "file", MAX_UPLOAD_BYTES);
  return Response.json(await setReceipt(user.id, billId, file));
});

export const DELETE = handler(async (_req, ctx: RouteContext<"/api/bills/[billId]/receipt">) => {
  const { user } = await requireUser();
  const { billId } = await ctx.params;
  await deleteReceipt(user.id, billId);
  return new Response(null, { status: 204 });
});
