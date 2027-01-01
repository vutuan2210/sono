import { DomainError } from "./errors";
import { compareId, fmt } from "./money";
import type { BillLike, PaymentLike, UserId } from "./types";

/** Số dư của mọi người trong nhóm phải cộng lại đúng bằng 0, nếu không thì dữ liệu hỏng. */
export function assertBalanced(net: Map<UserId, number>): void {
  let sum = 0;
  for (const v of net.values()) sum += v;
  if (sum !== 0) {
    throw new DomainError("BALANCE_MISMATCH", `Tổng số dư là ${fmt(sum)}, phải bằng 0.`);
  }
}

/**
 * Số dư ròng của từng người:
 *   net(u) = Σ bill u trả − Σ phần u chịu + Σ tiền u đã chuyển đi − Σ tiền u đã nhận
 * net > 0: người khác đang nợ u. net < 0: u đang nợ người khác. Tổng toàn nhóm luôn 0.
 * Bill và thanh toán đã xóa mềm (deletedAt) không được tính.
 * Kết quả sắp theo userId để cùng dữ liệu vào luôn ra cùng thứ tự.
 */
export function computeNet(bills: BillLike[], payments: PaymentLike[]): Map<UserId, number> {
  const net = new Map<UserId, number>();
  const add = (userId: UserId, delta: number) => net.set(userId, (net.get(userId) ?? 0) + delta);

  for (const bill of bills) {
    if (bill.deletedAt != null) continue;
    const sum = bill.shares.reduce((s, x) => s + x.amount, 0);
    if (sum !== bill.totalAmount) {
      throw new DomainError(
        "SHARE_SUM_MISMATCH",
        `Tổng các phần (${fmt(sum)}) khác tổng bill (${fmt(bill.totalAmount)}).`,
      );
    }
    add(bill.payerId, bill.totalAmount);
    for (const share of bill.shares) add(share.userId, -share.amount);
  }

  for (const p of payments) {
    if (p.deletedAt != null) continue;
    add(p.fromUserId, p.amount);
    add(p.toUserId, -p.amount);
  }

  assertBalanced(net);
  return new Map([...net].sort(([a], [b]) => compareId(a, b)));
}
