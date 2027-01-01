/**
 * Lỗi của lớp tính toán. Cố tình KHÔNG dùng AppError (server/services/errors.ts):
 * domain là code thuần, không được biết gì về HTTP hay server.
 * Service ở tầng trên sẽ đổi DomainError thành lỗi 422 trả cho người dùng.
 */
export type DomainErrorCode =
  | "INVALID_AMOUNT" //                 số tiền không phải số nguyên trong 1..1.000.000.000
  | "NO_PARTICIPANTS" //                danh sách người tham gia (hoặc danh sách món) rỗng
  | "DUPLICATE_PARTICIPANT" //          một người xuất hiện hai lần
  | "TOTAL_LESS_THAN_PARTICIPANTS" //   chia đều nhưng tổng tiền < số người
  | "SHARE_SUM_MISMATCH" //             tổng các phần khác tổng bill
  | "PERCENT_SUM_NOT_100" //            tổng phần trăm khác 100%
  | "ZERO_SHARE" //                     có người bị chia ra 0 ₫ (không cho phép)
  | "BALANCE_MISMATCH"; //              tổng số dư khác 0: dữ liệu đầu vào hỏng

export class DomainError extends Error {
  constructor(
    readonly code: DomainErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "DomainError";
  }
}
