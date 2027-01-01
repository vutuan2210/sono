import { DomainError } from "./errors";
import type { UserId } from "./types";

export const MAX_AMOUNT = 1_000_000_000;

const vnd = new Intl.NumberFormat("vi-VN");
export const fmt = (n: number): string => `${vnd.format(n)}\u00A0₫`;

/** So sánh id theo thứ tự cố định, không phụ thuộc ngôn ngữ của máy (khác localeCompare). */
  export function compareId(a: UserId, b: UserId): number {
    return a < b ? -1 : a > b ? 1 : 0;
  }

/** Tiền phải là số nguyên VND trong khoảng 1..1.000.000.000. */
export function assertMoney(value: number, label = "Số tiền"): void {
  if (!Number.isInteger(value) || value < 1 || value > MAX_AMOUNT) {
    throw new DomainError(
      "INVALID_AMOUNT",
      `${label} phải là số nguyên từ 1 đến ${vnd.format(MAX_AMOUNT)} ₫.`,
    );
  }
}

export function assertUnique(ids: UserId[]): void {
  if (new Set(ids).size !== ids.length) {
    throw new DomainError("DUPLICATE_PARTICIPANT", "Một người không thể xuất hiện hai lần trong cùng bill.");
  }
}

/**
 * Thứ tự nhận phần dư khi làm tròn: người trả đứng đầu (nếu có tham gia),
 * sau đó các người còn lại theo id tăng dần.
 * Vì người trả nhận phần dư nên người nợ không phải gánh phần làm tròn,
 * và kết quả luôn cố định dù danh sách đầu vào sắp xếp thế nào.
 */
export function priorityOrder(ids: UserId[], payerId: UserId): UserId[] {
  if (ids.length === 0) {
    throw new DomainError("NO_PARTICIPANTS", "Cần ít nhất một người tham gia.");
  }
  assertUnique(ids);
  const sorted = [...ids].sort(compareId);
  return sorted.includes(payerId) ? [payerId, ...sorted.filter((id) => id !== payerId)] : sorted;
}
