import { DomainError } from "./errors";
import { assertMoney, assertUnique, compareId, fmt, priorityOrder } from "./money";
import type { Share, UserId } from "./types";

const BP_TOTAL = 10_000; // 100% = 10.000 basis point

const byUserId = (a: Share, b: Share) => compareId(a.userId, b.userId);

/**
 * Chia đều. Mỗi người floor(T/n); phần dư r đồng được cộng thêm 1 ₫ cho r người đầu
 * theo `priorityOrder` (người trả trước). Kết quả sắp theo userId.
 * Ví dụ: 100.000 chia A, B, C, B trả → B 33.334, A 33.333, C 33.333.
 */
export function splitEqual(total: number, participantIds: UserId[], payerId: UserId): Share[] {
  assertMoney(total, "Tổng tiền");
  const order = priorityOrder(participantIds, payerId);
  const n = order.length;
  if (total < n) {
    throw new DomainError(
      "TOTAL_LESS_THAN_PARTICIPANTS",
      `Tổng tiền ${fmt(total)} nhỏ hơn số người tham gia (${n}), không thể chia đều.`,
    );
  }
  const base = Math.floor(total / n);
  const extra = total - base * n;
  return order.map((userId, i) => ({ userId, amount: base + (i < extra ? 1 : 0) })).sort(byUserId);
}

/** Chia theo số tiền nhập tay. Mỗi phần ≥ 1 và tổng phải đúng bằng T. */
export function splitExact(total: number, inputs: Share[]): Share[] {
  assertMoney(total, "Tổng tiền");
  if (inputs.length === 0) throw new DomainError("NO_PARTICIPANTS", "Cần ít nhất một người tham gia.");
  assertUnique(inputs.map((i) => i.userId));
  for (const { amount } of inputs) assertMoney(amount, "Phần chia");
  const sum = inputs.reduce((s, i) => s + i.amount, 0);
  if (sum !== total) {
    throw new DomainError(
      "SHARE_SUM_MISMATCH",
      `Tổng các phần (${fmt(sum)}) khác tổng bill (${fmt(total)}).`,
    );
  }
  return inputs.map(({ userId, amount }) => ({ userId, amount })).sort(byUserId);
}

/**
 * Chia theo phần trăm, phương pháp "phần dư lớn nhất" (largest remainder).
 * `bp` là basis point (1% = 100 bp), tổng bắt buộc đúng 10.000.
 * Bước 1: mỗi người nhận floor(T·bp/10000). Bước 2: số đồng còn dư được phát, mỗi người 1 ₫,
 * cho những người có phần lẻ lớn nhất; hòa thì theo `priorityOrder`.
 * Số nguyên lớn nhất là T·bp ≤ 1e9·1e4 = 1e13 < 2^53 nên tính chính xác.
 */
export function splitPercent(total: number, inputs: { userId: UserId; bp: number }[], payerId: UserId): Share[] {
  assertMoney(total, "Tổng tiền");
  const order = priorityOrder(
    inputs.map((i) => i.userId),
    payerId,
  );
  for (const { bp } of inputs) {
    if (!Number.isInteger(bp) || bp < 1 || bp > BP_TOTAL) {
      throw new DomainError("PERCENT_SUM_NOT_100", "Mỗi người phải có tỷ lệ lớn hơn 0% và không quá 100%.");
    }
  }
  const bpSum = inputs.reduce((s, i) => s + i.bp, 0);
  if (bpSum !== BP_TOTAL) {
    throw new DomainError(
      "PERCENT_SUM_NOT_100",
      `Tổng tỷ lệ là ${(bpSum / 100).toFixed(2)}%, phải đúng 100%.`,
    );
  }

  const rows = inputs.map(({ userId, bp }) => {
    const raw = total * bp;
    return { userId, floor: Math.floor(raw / BP_TOTAL), rem: raw % BP_TOTAL, rank: order.indexOf(userId) };
  });
  let leftover = total - rows.reduce((s, r) => s + r.floor, 0);
  // Người có phần lẻ lớn nhất nhận trước; bằng nhau thì theo thứ tự ưu tiên.
  const receivers = [...rows].sort((a, b) => b.rem - a.rem || a.rank - b.rank);
  const extra = new Map<UserId, number>();
  for (const r of receivers) {
    if (leftover === 0) break;
    extra.set(r.userId, 1);
    leftover -= 1;
  }

  const shares = rows.map((r) => ({ userId: r.userId, amount: r.floor + (extra.get(r.userId) ?? 0) }));
  if (shares.some((s) => s.amount < 1)) {
    throw new DomainError(
      "ZERO_SHARE",
      `Tổng tiền ${fmt(total)} quá nhỏ để chia theo tỷ lệ này: có người bị chia ra 0 ₫.`,
    );
  }
  return shares.sort(byUserId);
}

/**
 * Chia theo món: mỗi món chia đều cho những người tick, phần dư ưu tiên người trả,
 * rồi cộng dồn theo từng người. Kết quả là phần chia theo số tiền (EXACT).
 */
export function itemsToExact(items: { amount: number; userIds: UserId[] }[], payerId: UserId): Share[] {
  if (items.length === 0) throw new DomainError("NO_PARTICIPANTS", "Cần ít nhất một món.");
  const totals = new Map<UserId, number>();
  for (const item of items) {
    for (const { userId, amount } of splitEqual(item.amount, item.userIds, payerId)) {
      totals.set(userId, (totals.get(userId) ?? 0) + amount);
    }
  }
  return [...totals].map(([userId, amount]) => ({ userId, amount })).sort(byUserId);
}
