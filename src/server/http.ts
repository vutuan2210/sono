import "server-only";
import { ZodError, type ZodType } from "zod";
import { AppError } from "./services/errors";

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Chống CSRF: request ghi phải có header Origin trùng host đang phục vụ.
 * Cookie phiên là SameSite=Lax, đây là lớp thứ hai.
 */
export function assertSameOrigin(req: Request): void {
  if (!MUTATING.has(req.method)) return;
  const origin = req.headers.get("origin");
  // Chạy local, không có reverse proxy, nên không tin x-forwarded-host.
  const host = req.headers.get("host");
  let originHost: string | null = null;
  try {
    originHost = origin ? new URL(origin).host : null;
  } catch {
    originHost = null;
  }
  if (!originHost || !host || originHost !== host) {
    throw new AppError("BAD_ORIGIN", "Yêu cầu không hợp lệ.");
  }
}

/**
 * Next dùng lỗi đặc biệt để điều khiển luồng: redirect(), notFound(), và "dừng prerender vì đang đọc cookies()".
 * Các lỗi này có `digest`. Phải ném lại cho Next xử lý; nếu bắt rồi đổi thành 500 thì làm hỏng luồng của Next
 * (ví dụ lúc build, route GET đọc cookies bị ghi log "unhandled error" sai).
 */
export function isNextControlError(err: unknown): boolean {
  const digest = (err as { digest?: unknown } | null)?.digest;
  return (
    typeof digest === "string" &&
    (digest.startsWith("NEXT_") || digest === "HANGING_PROMISE_REJECTION" || digest === "DYNAMIC_SERVER_USAGE")
  );
}

export function errorResponse(err: unknown): Response {
  if (isNextControlError(err)) throw err;
  if (err instanceof AppError) {
    return Response.json(
      { error: { code: err.code, message: err.message, ...(err.fields ? { fields: err.fields } : {}) } },
      { status: err.status, headers: err.headers },
    );
  }
  if (err instanceof ZodError) {
    return errorResponse(validationError(err));
  }
  console.error("[api] unhandled error", err);
  return Response.json(
    { error: { code: "INTERNAL", message: "Có lỗi xảy ra phía máy chủ. Thử lại sau." } },
    { status: 500 },
  );
}

export function validationError(err: ZodError): AppError {
  const fields: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "_";
    fields[key] ??= issue.message;
  }
  return new AppError("VALIDATION_ERROR", "Dữ liệu gửi lên không hợp lệ.", fields);
}

/**
 * Đọc body JSON và validate bằng schema zod. Body hỏng → 400.
 * Bắt buộc `Content-Type: application/json` (architecture.md §7): không đúng thì 415 `UNSUPPORTED_TYPE`.
 * Kiểm ở đây chứ không ở `handler()` vì các route không có body (rời nhóm, tham gia nhóm...) không gửi header này.
 */
export async function parseJson<T>(req: Request, schema: ZodType<T>): Promise<T> {
  const type = (req.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase();
  if (type !== "application/json") {
    throw new AppError("UNSUPPORTED_TYPE", "Body phải gửi kèm Content-Type: application/json.");
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new AppError("VALIDATION_ERROR", "Body phải là JSON hợp lệ.");
  }
  const result = schema.safeParse(body);
  if (!result.success) throw validationError(result.error);
  return result.data;
}

/**
 * Đọc body multipart và lấy ra MỘT file ở trường `field`, không cho body vượt `maxBytes`.
 * Không gọi thẳng `req.formData()` vì nó nuốt cả body vào bộ nhớ trước khi ta kịp kiểm: ở đây đọc từng mảnh và
 * dừng ngay khi quá giới hạn (kể cả khi client không khai `Content-Length`, ví dụ gửi kiểu chunked).
 */
export async function parseUpload(req: Request, field: string, maxBytes: number): Promise<Uint8Array> {
  const tooLarge = () => new AppError("FILE_TOO_LARGE", "Ảnh lớn hơn 5 MB. Hãy chọn ảnh nhỏ hơn.");
  // Dư 64 KB cho phần đầu/đuôi của multipart (tên trường, boundary).
  const limit = maxBytes + 64 * 1024;
  const declared = Number(req.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > limit) throw tooLarge();
  const type = req.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("multipart/form-data") || !req.body) {
    throw new AppError("VALIDATION_ERROR", "Cần gửi file bằng multipart/form-data.", { [field]: "Thiếu file." });
  }

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > limit) {
      await reader.cancel();
      throw tooLarge();
    }
    chunks.push(value);
  }

  let form: FormData;
  try {
    form = await new Response(new Blob(chunks as BlobPart[]), { headers: { "content-type": type } }).formData();
  } catch {
    throw new AppError("VALIDATION_ERROR", "Body multipart không hợp lệ.", { [field]: "Thiếu file." });
  }
  const file = form.get(field);
  if (!(file instanceof File) || file.size === 0) {
    throw new AppError("VALIDATION_ERROR", "Chưa chọn file.", { [field]: "Thiếu file." });
  }
  if (file.size > maxBytes) throw tooLarge();
  return new Uint8Array(await file.arrayBuffer());
}

/**
 * Bọc mọi route handler: kiểm Origin cho request ghi, rồi chuyển lỗi thành JSON đúng định dạng.
 * Kiểm quyền KHÔNG nằm ở đây mà trong service (access.ts).
 */
export function handler<C>(fn: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    try {
      assertSameOrigin(req);
      return await fn(req, ctx);
    } catch (err) {
      return errorResponse(err);
    }
  };
}
