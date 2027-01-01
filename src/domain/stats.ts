import { DomainError } from "./errors";
import { compareId, fmt } from "./money";
import type { Share, UserId } from "./types";

/** Phần của bill mà thống kê cần biết. `occurredAt` là chuỗi `YYYY-MM-DD` (cột DATE, không có múi giờ). */
export interface StatBill {
  payerId: UserId;
  totalAmount: number;
  occurredAt: string;
  shares: Share[];
  /** Khác null/undefined nghĩa là bill đã xóa mềm, không được tính. */
  deletedAt?: Date | null;
}

export interface MonthStat {
  month: string; // YYYY-MM
  total: number;
  billCount: number;
}

export interface MemberStat {
  userId: UserId;
  /** Tổng tiền các bill người này đã trả (ứng trước). */
  paid: number;
  /** Tổng các phần người này phải chịu ("đã tiêu"). */
  consumed: number;
}

export interface Stats {
  totalSpent: number;
  billCount: number;
  byMonth: MonthStat[];
  byMember: MemberStat[];
  /** Người trả nhiều nhất trong khoảng; null nếu chưa có bill. */
  topPayer: { userId: UserId; paid: number } | null;
}

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** `2027-01` có phải một tháng hợp lệ không. */
export const isMonth = (value: string): boolean => MONTH.test(value);

/** Cộng `n` tháng (n âm là lùi) vào `YYYY-MM`. Làm bằng số nguyên, không qua Date nên không lệch múi giờ. */
export function addMonths(month: string, n: number): string {
  const total = Number(month.slice(0, 4)) * 12 + (Number(month.slice(5, 7)) - 1) + n;
  const y = Math.floor(total / 12);
  const m = total - y * 12 + 1;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}`;
}

/** Mọi tháng từ `from` đến `to`, gồm cả hai đầu. `from` sau `to` thì rỗng. */
export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let m = from; m <= to; m = addMonths(m, 1)) out.push(m); // so sánh chuỗi đúng vì YYYY-MM cùng độ dài
  return out;
}

/**
 * Thống kê chi tiêu của một nhóm trong các tháng `months`:
 * - `totalSpent`: tổng tiền các bill (KHÔNG cộng thanh toán: chuyển tiền trả nợ không phải chi tiêu).
 * - `byMonth`: mỗi tháng một dòng, tháng không có bill vẫn hiện 0 để biểu đồ liền mạch.
 * - `byMember`: đã trả và đã tiêu của từng người, sắp theo đã trả giảm dần, bằng nhau thì theo userId.
 * Bill đã xóa mềm hoặc nằm ngoài `months` bị bỏ qua. Luôn assert Σ đã trả = Σ đã tiêu = tổng.
 */
export function computeStats(bills: StatBill[], months: string[]): Stats {
  const inRange = new Set(months);
  const byMonth = new Map<string, MonthStat>(months.map((month) => [month, { month, total: 0, billCount: 0 }]));
  const members = new Map<UserId, MemberStat>();
  const of = (userId: UserId) => members.get(userId) ?? members.set(userId, { userId, paid: 0, consumed: 0 }).get(userId)!;

  let totalSpent = 0;
  let billCount = 0;
  for (const bill of bills) {
    if (bill.deletedAt != null) continue;
    const month = bill.occurredAt.slice(0, 7);
    if (!inRange.has(month)) continue;
    const sum = bill.shares.reduce((s, x) => s + x.amount, 0);
    if (sum !== bill.totalAmount) {
      throw new DomainError("SHARE_SUM_MISMATCH", `Tổng các phần (${fmt(sum)}) khác tổng bill (${fmt(bill.totalAmount)}).`);
    }
    const m = byMonth.get(month)!;
    m.total += bill.totalAmount;
    m.billCount += 1;
    totalSpent += bill.totalAmount;
    billCount += 1;
    of(bill.payerId).paid += bill.totalAmount;
    for (const s of bill.shares) of(s.userId).consumed += s.amount;
  }

  const byMember = [...members.values()].sort((a, b) => b.paid - a.paid || compareId(a.userId, b.userId));
  const paidSum = byMember.reduce((s, x) => s + x.paid, 0);
  const consumedSum = byMember.reduce((s, x) => s + x.consumed, 0);
  if (paidSum !== totalSpent || consumedSum !== totalSpent) {
    throw new DomainError("BALANCE_MISMATCH", `Đã trả (${fmt(paidSum)}), đã tiêu (${fmt(consumedSum)}) và tổng (${fmt(totalSpent)}) phải bằng nhau.`);
  }

  const top = byMember[0];
  return {
    totalSpent,
    billCount,
    byMonth: months.map((m) => byMonth.get(m)!),
    byMember,
    topPayer: top && top.paid > 0 ? { userId: top.userId, paid: top.paid } : null,
  };
}
