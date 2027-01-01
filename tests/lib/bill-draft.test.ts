import { describe, expect, it } from "vitest";
import { buildParticipants, computePreview, parseMoneyInput, parsePercentInput, type BillDraft } from "@/lib/bill-draft";
import type { BillInput } from "@/schemas/bill";
import { computeShares } from "@/server/services/bill.service";

// Bộ sinh số giả ngẫu nhiên có seed cố định (mulberry32): chạy lại luôn ra đúng các ca cũ.
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ids = ["u1", "u2", "u3", "u4", "u5", "u6"];
const draft = (over: Partial<BillDraft>): BillDraft => ({ totalAmount: 100_000, payerId: "u1", splitType: "EQUAL", selected: ["u1", "u2", "u3"], exact: {}, percent: {}, ...over });

/** Dựng đúng thứ server nhận được từ bản nháp, rồi cho server tính. */
function serverShares(d: BillDraft) {
  const input = { title: "x", description: null, occurredAt: "2026-01-01", totalAmount: d.totalAmount!, payerId: d.payerId, splitType: d.splitType, participants: buildParticipants(d) } as BillInput;
  return Object.fromEntries(computeShares(input).map((s) => [s.userId, s.amount]));
}

describe("parse ô nhập", () => {
  it("tiền: bỏ dấu chấm, khoảng trắng, chữ; rỗng thì null", () => {
    expect(parseMoneyInput("300.000")).toBe(300_000);
    expect(parseMoneyInput(" 1 234 ₫")).toBe(1234);
    expect(parseMoneyInput("")).toBeNull();
    expect(parseMoneyInput("abc")).toBeNull();
  });
  it("phần trăm: nhận dấu phẩy và dấu chấm; chuỗi lạ là NaN", () => {
    expect(parsePercentInput("33,33")).toBe(33.33);
    expect(parsePercentInput("33.33")).toBe(33.33);
    expect(parsePercentInput("50")).toBe(50);
    expect(parsePercentInput("")).toBeNaN();
    expect(parsePercentInput("1,2,3")).toBeNaN();
    expect(parsePercentInput("-5")).toBeNaN();
  });
});

describe("computePreview: các trạng thái", () => {
  it("chưa có số tiền hoặc chưa chọn ai thì chỉ nhắc, chưa cho lưu", () => {
    expect(computePreview(draft({ totalAmount: null })).ok).toBe(false);
    expect(computePreview(draft({ selected: [] })).ok).toBe(false);
  });
  it("chia đều 100.000 cho 3 người, bob trả: khớp ví dụ trong tài liệu", () => {
    const p = computePreview(draft({ payerId: "u2" }));
    expect(p.shares).toEqual({ u1: 33_333, u2: 33_334, u3: 33_333 });
    expect(p.ok).toBe(true);
  });
  it("EXACT báo rõ còn thiếu hay đang thừa bao nhiêu", () => {
    const base = draft({ splitType: "EXACT", totalAmount: 300_000, selected: ["u1", "u2", "u3"] });
    const thieu = computePreview({ ...base, exact: { u1: "100.000", u2: "100.000", u3: "90.000" } });
    expect(thieu.ok).toBe(false);
    expect(thieu.message).toContain("thiếu");
    expect(thieu.message).toContain("10.000");
    const thua = computePreview({ ...base, exact: { u1: "100.000", u2: "100.000", u3: "110.000" } });
    expect(thua.message).toContain("thừa");
    const dung = computePreview({ ...base, exact: { u1: "100.000", u2: "100.000", u3: "100.000" } });
    expect(dung.ok).toBe(true);
  });
  it("PERCENT: tổng khác 100% thì báo thiếu/thừa; 33,33 + 33,33 + 33,34 thì ổn", () => {
    const base = draft({ splitType: "PERCENT" });
    expect(computePreview({ ...base, percent: { u1: "50", u2: "40", u3: "5" } }).message).toContain("thiếu");
    expect(computePreview({ ...base, percent: { u1: "50", u2: "40", u3: "20" } }).message).toContain("thừa");
    const ok = computePreview({ ...base, percent: { u1: "33,33", u2: "33,33", u3: "33,34" } });
    expect(ok.ok).toBe(true);
    expect(Object.values(ok.shares).reduce((a, b) => a + b, 0)).toBe(100_000);
  });
});

describe("xem trước khớp server tới từng đồng (2000 ca ngẫu nhiên, seed cố định)", () => {
  it("chia đều", () => {
    const r = rng(1);
    for (let i = 0; i < 700; i++) {
      const n = 1 + Math.floor(r() * 6);
      const selected = ids.slice(0, n);
      const d = draft({ totalAmount: n + Math.floor(r() * 5_000_000), payerId: ids[Math.floor(r() * 6)], selected });
      const p = computePreview(d);
      expect(p.ok).toBe(true);
      expect(p.shares).toEqual(serverShares(d));
    }
  });
  it("theo số tiền", () => {
    const r = rng(2);
    for (let i = 0; i < 600; i++) {
      const n = 1 + Math.floor(r() * 6);
      const selected = ids.slice(0, n);
      const amounts = selected.map(() => 1 + Math.floor(r() * 400_000));
      const total = amounts.reduce((a, b) => a + b, 0);
      const d = draft({ splitType: "EXACT", totalAmount: total, payerId: "u1", selected, exact: Object.fromEntries(selected.map((id, k) => [id, String(amounts[k])])) });
      const p = computePreview(d);
      expect(p.ok).toBe(true);
      expect(p.shares).toEqual(serverShares(d));
    }
  });
  it("theo phần trăm", () => {
    const r = rng(3);
    for (let i = 0; i < 700; i++) {
      const n = 1 + Math.floor(r() * 6);
      const selected = ids.slice(0, n);
      // Chia 10.000 bp ngẫu nhiên thành n phần, mỗi phần ≥ 1.
      const cuts = Array.from({ length: n - 1 }, () => 1 + Math.floor(r() * 9_998)).sort((a, b) => a - b);
      const bps = [...cuts, 10_000].map((c, k, arr) => c - (k === 0 ? 0 : arr[k - 1]));
      if (bps.some((b) => b < 1)) continue;
      const pct = Object.fromEntries(selected.map((id, k) => [id, (bps[k] / 100).toFixed(2).replace(".", ",")]));
      const d = draft({ splitType: "PERCENT", totalAmount: n + Math.floor(r() * 3_000_000) + 1000, payerId: ids[Math.floor(r() * 6)], selected, percent: pct });
      const p = computePreview(d);
      if (!p.ok) continue; // tổng tiền quá nhỏ làm có người bị 0 ₫: cả hai phía cùng từ chối
      expect(p.shares).toEqual(serverShares(d));
    }
  });
});
