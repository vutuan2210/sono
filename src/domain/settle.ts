import { assertBalanced } from "./balance";
import { compareId } from "./money";
import type { BillLike, PaymentLike, Transfer, UserId } from "./types";

/** Giao dịch lớn trước; bằng nhau thì theo from, rồi to. Cố định thứ tự đầu ra. */
const byAmountDesc = (a: Transfer, b: Transfer) =>
  b.amount - a.amount || compareId(a.from, b.from) || compareId(a.to, b.to);

/**
 * Gợi ý thanh toán bằng thuật toán tham lam, tính từ số dư ròng.
 * Ghép con nợ lớn nhất với chủ nợ lớn nhất, chuyển min(nợ, có), lặp lại.
 * Mỗi bước làm ít nhất một người về 0, nên có tối đa (số người còn dư − 1) giao dịch.
 * Không bao giờ tạo nợ vòng tròn, và không để ai vừa nhận vừa trả. Cùng đầu vào cho cùng đầu ra.
 */
export function simplifyDebts(net: Map<UserId, number>): Transfer[] {
  assertBalanced(net);
  // Lớn trước, bằng nhau thì theo userId tăng dần.
  const order = (a: [UserId, number], b: [UserId, number]) => b[1] - a[1] || compareId(a[0], b[0]);
  const creditors = [...net].filter(([, v]) => v > 0).sort(order);
  const debtors = [...net]
    .filter(([, v]) => v < 0)
    .map(([id, v]): [UserId, number] => [id, -v])
    .sort(order);

  const transfers: Transfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i][1], creditors[j][1]);
    transfers.push({ from: debtors[i][0], to: creditors[j][0], amount });
    debtors[i][1] -= amount;
    creditors[j][1] -= amount;
    if (debtors[i][1] === 0) i++;
    if (creditors[j][1] === 0) j++;
  }
  return transfers;
}

/** Nợ theo cặp của riêng một bill: mỗi người tham gia (trừ người trả) nợ người trả phần của mình. */
export function pairwiseForBill(bill: Pick<BillLike, "payerId" | "shares">): Transfer[] {
  return bill.shares
    .filter((s) => s.userId !== bill.payerId)
    .map((s) => ({ from: s.userId, to: bill.payerId, amount: s.amount }))
    .sort(byAmountDesc);
}

/**
 * Nợ theo cặp của cả nhóm, có bù trừ hai chiều: nếu A nợ B 50k và B nợ A 30k thì chỉ còn A nợ B 20k.
 * Thanh toán làm giảm khoản nợ giữa đúng hai người đó; trả dư thì chiều nợ đảo lại.
 * Khác simplifyDebts: truy ngược được về từng bill, nhưng có thể sinh nợ vòng tròn.
 */
export function pairwiseDebts(bills: BillLike[], payments: PaymentLike[]): Transfer[] {
  // Khóa cặp theo thứ tự (nhỏ, lớn). Giá trị > 0: người nhỏ nợ người lớn; < 0: ngược lại.
  const pair = new Map<string, { lo: UserId; hi: UserId; value: number }>();
  const owe = (debtor: UserId, creditor: UserId, amount: number) => {
    if (debtor === creditor) return;
    const flip = compareId(debtor, creditor) > 0;
    const lo = flip ? creditor : debtor;
    const hi = flip ? debtor : creditor;
    const key = `${lo}\u0000${hi}`;
    const entry = pair.get(key) ?? { lo, hi, value: 0 };
    entry.value += flip ? -amount : amount;
    pair.set(key, entry);
  };

  for (const bill of bills) {
    if (bill.deletedAt != null) continue;
    for (const t of pairwiseForBill(bill)) owe(t.from, t.to, t.amount);
  }
  for (const p of payments) {
    if (p.deletedAt != null) continue;
    owe(p.fromUserId, p.toUserId, -p.amount); // trả tiền = giảm nợ
  }

  const out: Transfer[] = [];
  for (const { lo, hi, value } of pair.values()) {
    if (value > 0) out.push({ from: lo, to: hi, amount: value });
    else if (value < 0) out.push({ from: hi, to: lo, amount: -value });
  }
  return out.sort(byAmountDesc);
}
