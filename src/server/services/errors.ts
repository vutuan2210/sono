import { DomainError } from "@/domain/errors";

/** Lỗi nghiệp vụ có mã ổn định, được http.ts chuyển thành JSON `{ error: { code, message, fields } }`. */
export type ErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "INVALID_CREDENTIALS"
  | "FORBIDDEN"
  | "BAD_ORIGIN"
  | "NOT_FOUND"
  | "EMAIL_TAKEN"
  | "BALANCE_NOT_ZERO"
  | "OWNER_MUST_TRANSFER"
  | "BILL_LOCKED_INACTIVE_MEMBER"
  | "PAYMENT_LOCKED_INACTIVE_MEMBER"
  | "OVERPAYMENT_NOT_CONFIRMED"
  | "ALREADY_DELETED"
  | "STALE_VERSION"
  | "FILE_TOO_LARGE"
  | "UNSUPPORTED_TYPE"
  | "SHARE_SUM_MISMATCH"
  | "PERCENT_SUM_NOT_100"
  | "TOTAL_LESS_THAN_PARTICIPANTS"
  | "INVALID_AMOUNT"
  | "NO_PARTICIPANTS"
  | "DUPLICATE_PARTICIPANT"
  | "ZERO_SHARE"
  | "NOT_ACTIVE_MEMBER"
  | "SELF_PAYMENT"
  | "WRONG_PASSWORD"
  | "CANNOT_REMOVE_OWNER"
  | "RATE_LIMITED"
  | "INTERNAL";

const STATUS: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  INVALID_CREDENTIALS: 401,
  FORBIDDEN: 403,
  BAD_ORIGIN: 403,
  NOT_FOUND: 404,
  EMAIL_TAKEN: 409,
  BALANCE_NOT_ZERO: 409,
  OWNER_MUST_TRANSFER: 409,
  BILL_LOCKED_INACTIVE_MEMBER: 409,
  PAYMENT_LOCKED_INACTIVE_MEMBER: 409,
  OVERPAYMENT_NOT_CONFIRMED: 409,
  ALREADY_DELETED: 409,
  STALE_VERSION: 409,
  FILE_TOO_LARGE: 413,
  UNSUPPORTED_TYPE: 415,
  SHARE_SUM_MISMATCH: 422,
  PERCENT_SUM_NOT_100: 422,
  TOTAL_LESS_THAN_PARTICIPANTS: 422,
  INVALID_AMOUNT: 422,
  NO_PARTICIPANTS: 422,
  DUPLICATE_PARTICIPANT: 422,
  ZERO_SHARE: 422,
  NOT_ACTIVE_MEMBER: 422,
  SELF_PAYMENT: 422,
  WRONG_PASSWORD: 422,
  CANNOT_REMOVE_OWNER: 422,
  RATE_LIMITED: 429,
  INTERNAL: 500,
};

export class AppError extends Error {
  readonly status: number;
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly fields?: Record<string, string>,
    readonly headers?: Record<string, string>,
  ) {
    super(message);
    this.name = "AppError";
    this.status = STATUS[code];
  }
}

export const notFound = () => new AppError("NOT_FOUND", "Không tìm thấy.");
export const forbidden = (message = "Bạn không có quyền làm việc này.") => new AppError("FORBIDDEN", message);

/** Lỗi 429 kèm header `Retry-After` (số giây phải chờ). Dùng chung cho đăng nhập, đổi mật khẩu và mã mời. */
export function rateLimited(seconds: number): AppError {
  const minutes = Math.ceil(seconds / 60);
  return new AppError(
    "RATE_LIMITED",
    `Bạn đã thử sai quá nhiều lần. Hãy thử lại sau khoảng ${minutes} phút.`,
    undefined,
    { "Retry-After": String(seconds) },
  );
}

/**
 * Đổi lỗi của lớp tính toán (`DomainError`) thành `AppError`. Đây là chỗ DUY NHẤT làm việc này (bảng ở api-specification.md §1).
 * `BALANCE_MISMATCH` nghĩa là dữ liệu đã lưu bị hỏng, người dùng không sửa được bằng cách nhập lại, nên là 500 và ghi log.
 * Lỗi khác (không phải DomainError) được trả nguyên để nơi gọi ném tiếp.
 */
export function fromDomainError(err: unknown): unknown {
  if (!(err instanceof DomainError)) return err;
  if (err.code === "BALANCE_MISMATCH") {
    console.error("[domain] BALANCE_MISMATCH", err.message);
    return new AppError("INTERNAL", "Có lỗi xảy ra phía máy chủ. Thử lại sau.");
  }
  // Lỗi chia tiền gắn vào ô "participants" để form hiện ngay dưới danh sách người tham gia.
  const field = err.code === "INVALID_AMOUNT" ? "totalAmount" : "participants";
  return new AppError(err.code, err.message, { [field]: err.message });
}
