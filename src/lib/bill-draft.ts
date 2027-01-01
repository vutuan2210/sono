import { splitEqual, splitPercent } from "@/domain/split";
import { formatVnd } from "@/lib/format-vnd";
import { percentToBp } from "@/schemas/bill";

/**
 * Logic của form bill, viết thành hàm thuần để test được và để phần XEM TRƯỚC dùng đúng các hàm chia tiền của server
 * (`domain/split.ts`). Cùng một đoạn code chạy ở hai nơi nên số trên màn hình khớp số server lưu, tới từng đồng.
 */

export type SplitType = "EQUAL" | "EXACT" | "PERCENT";

export interface BillDraft {
  totalAmount: number | null;
  payerId: string;
  splitType: SplitType;
  /** Những người tham gia bill. Dùng cho cả ba kiểu chia. */
  selected: string[];
  /** Số tiền nhập tay của từng người (chỉ chữ số, kiểu EXACT). */
  exact: Record<string, string>;
  /** Phần trăm nhập tay của từng người (chuỗi như "33,33", kiểu PERCENT). */
  percent: Record<string, string>;
}

export interface Preview {
  /** Phần chia của từng người đã được tính. Rỗng khi chưa đủ dữ liệu. */
  shares: Record<string, number>;
  /** true khi có thể gửi lên server. */
  ok: boolean;
  /** Câu nói rõ chuyện gì đang thiếu hoặc lệch. Rỗng khi chưa có gì để nói. */
  message: string;
  tone: "idle" | "ok" | "warn";
}

/** "300.000" → 300000. Bỏ mọi ký tự không phải chữ số. Rỗng thì null. */
export function parseMoneyInput(raw: string): number | null {
  const digits = raw.replace(/\D/g, "");
  if (digits === "") return null;
  const n = Number(digits);
  return Number.isSafeInteger(n) ? n : null;
}

/** "33,33" hoặc "33.33" → 33.33. Không đọc được thì NaN. */
export function parsePercentInput(raw: string): number {
  const s = raw.trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : Number.NaN;
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const idle = (message: string): Preview => ({ shares: {}, ok: false, message, tone: "idle" });

export function computePreview(d: BillDraft): Preview {
  const total = d.totalAmount;
  if (total === null || total < 1 || total > 1_000_000_000) return idle("Nhập số tiền của bill để xem cách chia.");
  if (d.selected.length === 0) return idle("Chọn ít nhất một người tham gia.");

  if (d.splitType === "EQUAL") {
    if (total < d.selected.length) {
      return { shares: {}, ok: false, tone: "warn", message: `Tổng tiền ${formatVnd(total)} nhỏ hơn số người (${d.selected.length}), không chia đều được.` };
    }
    return done(splitEqual(total, d.selected, d.payerId), total);
  }

  if (d.splitType === "EXACT") {
    const amounts = d.selected.map((id) => parseMoneyInput(d.exact[id] ?? "") ?? 0);
    const shares = Object.fromEntries(d.selected.map((id, i) => [id, amounts[i]]));
    const diff = total - sum(amounts);
    if (amounts.some((a) => a < 1)) return { shares, ok: false, tone: "warn", message: "Mỗi người tham gia cần một số tiền lớn hơn 0." };
    if (diff > 0) return { shares, ok: false, tone: "warn", message: `Còn thiếu ${formatVnd(diff)} chưa chia cho ai.` };
    if (diff < 0) return { shares, ok: false, tone: "warn", message: `Đang thừa ${formatVnd(-diff)} so với tổng bill.` };
    return { shares, ok: true, tone: "ok", message: `Đã chia ${formatVnd(total)} / ${formatVnd(total)}` };
  }

  // PERCENT
  const pcts = d.selected.map((id) => parsePercentInput(d.percent[id] ?? ""));
  if (pcts.some((p) => !Number.isFinite(p) || p <= 0 || p > 100 || Math.abs(p * 100 - Math.round(p * 100)) > 1e-6)) {
    return idle("Nhập tỷ lệ phần trăm cho từng người (lớn hơn 0, tối đa 2 chữ số thập phân).");
  }
  const bps = pcts.map(percentToBp);
  const bpSum = sum(bps);
  if (bpSum !== 10_000) {
    const left = (10_000 - bpSum) / 100;
    const msg = left > 0 ? `Tổng tỷ lệ là ${(bpSum / 100).toLocaleString("vi-VN")}%, còn thiếu ${left.toLocaleString("vi-VN")}%.` : `Tổng tỷ lệ là ${(bpSum / 100).toLocaleString("vi-VN")}%, đang thừa ${(-left).toLocaleString("vi-VN")}%.`;
    return { shares: {}, ok: false, tone: "warn", message: msg };
  }
  try {
    return done(
      splitPercent(total, d.selected.map((userId, i) => ({ userId, bp: bps[i] })), d.payerId),
      total,
    );
  } catch {
    return { shares: {}, ok: false, tone: "warn", message: "Tổng tiền quá nhỏ để chia theo tỷ lệ này: có người bị chia ra 0 ₫." };
  }
}

function done(shares: { userId: string; amount: number }[], total: number): Preview {
  return { shares: Object.fromEntries(shares.map((s) => [s.userId, s.amount])), ok: true, tone: "ok", message: `Đã chia ${formatVnd(total)} / ${formatVnd(total)}` };
}

/** Phần thân gửi lên API (chưa kèm tên, ngày, ghi chú). `participants` theo thứ tự trong `selected`. */
export function buildParticipants(d: BillDraft) {
  if (d.splitType === "EQUAL") return d.selected.map((userId) => ({ userId }));
  if (d.splitType === "EXACT") return d.selected.map((userId) => ({ userId, amount: parseMoneyInput(d.exact[userId] ?? "") ?? 0 }));
  return d.selected.map((userId) => ({ userId, percent: parsePercentInput(d.percent[userId] ?? "") }));
}
