import { describe, expect, it } from "vitest";
import { computeNet } from "@/domain/balance";
import { DomainError } from "@/domain/errors";
import { pairwiseDebts, pairwiseForBill, simplifyDebts } from "@/domain/settle";
import { splitEqual } from "@/domain/split";
import type { BillLike, PaymentLike, Transfer } from "@/domain/types";
import { makeRng, randomGroup } from "./helpers";

const codeOf = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof DomainError ? e.code : "NOT_DOMAIN_ERROR";
  }
  return "NO_ERROR";
};

/** Áp dụng các giao dịch lên số dư: người trả tăng, người nhận giảm. Hết nợ thì mọi người về 0. */
function applyTransfers(net: Map<string, number>, transfers: Transfer[]): Map<string, number> {
  const after = new Map(net);
  for (const t of transfers) {
    after.set(t.from, (after.get(t.from) ?? 0) + t.amount);
    after.set(t.to, (after.get(t.to) ?? 0) - t.amount);
  }
  return after;
}

// Ví dụ "gợi ý tối ưu" trong đề: B nợ A 50k, C nợ A 30k, A nợ D 20k. Dựng bằng ba bill.
const bills: BillLike[] = [
  { payerId: "A", totalAmount: 50_000, shares: [{ userId: "B", amount: 50_000 }] },
  { payerId: "A", totalAmount: 30_000, shares: [{ userId: "C", amount: 30_000 }] },
  { payerId: "D", totalAmount: 20_000, shares: [{ userId: "A", amount: 20_000 }] },
];

describe("simplifyDebts (tham lam): ví dụ trong đề", () => {
  const net = computeNet(bills, []);

  it("số dư ròng: A +60k, B −50k, C −30k, D +20k", () => {
    expect(Object.fromEntries(net)).toEqual({ A: 60_000, B: -50_000, C: -30_000, D: 20_000 });
  });

  it("ra 3 giao dịch B→A 50k, C→A 10k, C→D 20k, và A không làm trung gian", () => {
    const transfers = simplifyDebts(net);
    expect(transfers).toEqual([
      { from: "B", to: "A", amount: 50_000 },
      { from: "C", to: "A", amount: 10_000 },
      { from: "C", to: "D", amount: 20_000 },
    ]);
    // A chỉ nhận, không chuyển cho ai.
    expect(transfers.some((t) => t.from === "A")).toBe(false);
  });

  it("làm theo hết các gợi ý thì mọi người về 0", () => {
    const after = applyTransfers(net, simplifyDebts(net));
    expect([...after.values()].every((v) => v === 0)).toBe(true);
  });
});

describe("simplifyDebts: các trường hợp khác", () => {
  it("không ai nợ ai thì không có giao dịch", () => {
    expect(simplifyDebts(new Map())).toEqual([]);
    expect(simplifyDebts(new Map([["A", 0], ["B", 0]]))).toEqual([]);
  });

  it("hai người: một giao dịch đúng số tiền", () => {
    expect(simplifyDebts(new Map([["A", 70_000], ["B", -70_000]]))).toEqual([
      { from: "B", to: "A", amount: 70_000 },
    ]);
  });

  it("một con nợ trả cho nhiều chủ nợ, chủ nợ lớn nhất trước", () => {
    const net = new Map([["A", 30_000], ["B", 70_000], ["C", -100_000]]);
    expect(simplifyDebts(net)).toEqual([
      { from: "C", to: "B", amount: 70_000 },
      { from: "C", to: "A", amount: 30_000 },
    ]);
  });

  it("số dư bằng nhau thì thứ tự theo userId (cố định)", () => {
    const net = new Map([["B", 50], ["A", 50], ["D", -50], ["C", -50]]);
    expect(simplifyDebts(net)).toEqual([
      { from: "C", to: "A", amount: 50 },
      { from: "D", to: "B", amount: 50 },
    ]);
  });

  it("tổng số dư khác 0 → BALANCE_MISMATCH", () => {
    expect(codeOf(() => simplifyDebts(new Map([["A", 10]])))).toBe("BALANCE_MISMATCH");
  });
});

describe("pairwiseForBill", () => {
  it("ví dụ 2 trong đề: B nợ A 70.000, C nợ A 100.000, A không nợ ai", () => {
    const transfers = pairwiseForBill({
      payerId: "A",
      shares: [
        { userId: "A", amount: 80_000 },
        { userId: "B", amount: 70_000 },
        { userId: "C", amount: 100_000 },
      ],
    });
    expect(transfers).toEqual([
      { from: "C", to: "A", amount: 100_000 },
      { from: "B", to: "A", amount: 70_000 },
    ]);
  });

  it("người trả không tham gia vẫn được các phần còn lại nợ", () => {
    expect(pairwiseForBill(bills[0])).toEqual([{ from: "B", to: "A", amount: 50_000 }]);
  });
});

describe("pairwiseDebts (theo cặp)", () => {
  it("ví dụ trong đề: giữ nguyên B→A 50k, C→A 30k, A→D 20k (3 giao dịch, truy ngược về bill)", () => {
    expect(pairwiseDebts(bills, [])).toEqual([
      { from: "B", to: "A", amount: 50_000 },
      { from: "C", to: "A", amount: 30_000 },
      { from: "A", to: "D", amount: 20_000 },
    ]);
  });

  it("bù trừ hai chiều: A nợ B 50k, B nợ A 30k → chỉ còn A nợ B 20k", () => {
    const two: BillLike[] = [
      { payerId: "B", totalAmount: 50_000, shares: [{ userId: "A", amount: 50_000 }] },
      { payerId: "A", totalAmount: 30_000, shares: [{ userId: "B", amount: 30_000 }] },
    ];
    expect(pairwiseDebts(two, [])).toEqual([{ from: "A", to: "B", amount: 20_000 }]);
  });

  it("ví dụ 3 trong đề: B chuyển A 50.000 → khoản B nợ A giảm đúng 50.000", () => {
    const bill: BillLike = {
      payerId: "A",
      totalAmount: 300_000,
      shares: [
        { userId: "A", amount: 100_000 },
        { userId: "B", amount: 100_000 },
        { userId: "C", amount: 100_000 },
      ],
    };
    const pay: PaymentLike = { fromUserId: "B", toUserId: "A", amount: 50_000 };
    expect(pairwiseDebts([bill], [pay])).toEqual([
      { from: "C", to: "A", amount: 100_000 },
      { from: "B", to: "A", amount: 50_000 },
    ]);
  });

  it("trả dư thì chiều nợ đảo lại", () => {
    const bill: BillLike = { payerId: "A", totalAmount: 100_000, shares: [{ userId: "B", amount: 100_000 }] };
    const pay: PaymentLike = { fromUserId: "B", toUserId: "A", amount: 150_000 };
    expect(pairwiseDebts([bill], [pay])).toEqual([{ from: "A", to: "B", amount: 50_000 }]);
  });

  it("trả đủ thì khoản nợ biến mất", () => {
    const bill: BillLike = { payerId: "A", totalAmount: 100_000, shares: [{ userId: "B", amount: 100_000 }] };
    const pay: PaymentLike = { fromUserId: "B", toUserId: "A", amount: 100_000 };
    expect(pairwiseDebts([bill], [pay])).toEqual([]);
  });

  it("bỏ qua bill và thanh toán đã xóa mềm", () => {
    const gone = bills.map((b) => ({ ...b, deletedAt: new Date() }));
    const pay: PaymentLike = { fromUserId: "B", toUserId: "A", amount: 1, deletedAt: new Date() };
    expect(pairwiseDebts(gone, [pay])).toEqual([]);
  });
});

describe("tính chất với 2000 nhóm ngẫu nhiên (seed cố định)", () => {
  function randomWorld(seed: number) {
    const rng = makeRng(seed);
    const members = randomGroup(rng);
    const billList: BillLike[] = Array.from({ length: rng.int(0, 6) }, () => {
      const participants = rng.shuffle(members).slice(0, rng.int(1, members.length));
      const total = rng.int(participants.length, 2_000_000);
      const payerId = rng.pick(members);
      return { payerId, totalAmount: total, shares: splitEqual(total, participants, payerId) };
    });
    const paymentList: PaymentLike[] = Array.from({ length: rng.int(0, 4) }, () => ({
      fromUserId: rng.pick(members),
      toUserId: rng.pick(members),
      amount: rng.int(1, 500_000),
    })).filter((p) => p.fromUserId !== p.toUserId);
    return { rng, billList, paymentList };
  }

  it("simplifyDebts: làm theo hết thì mọi người về 0, tối đa n−1 giao dịch, mỗi giao dịch dương", () => {
    for (let k = 0; k < 2000; k++) {
      const { billList, paymentList } = randomWorld(1000 + k);
      const net = computeNet(billList, paymentList);
      const transfers = simplifyDebts(net);

      const after = applyTransfers(net, transfers);
      expect([...after.values()].every((v) => v === 0)).toBe(true);

      const nonZero = [...net.values()].filter((v) => v !== 0).length;
      expect(transfers.length).toBeLessThanOrEqual(Math.max(0, nonZero - 1));
      expect(transfers.every((t) => t.amount > 0 && t.from !== t.to)).toBe(true);

      // Người đã được nợ thì không bao giờ phải chuyển tiền đi, và ngược lại.
      const creditors = new Set([...net].filter(([, v]) => v > 0).map(([id]) => id));
      expect(transfers.every((t) => !creditors.has(t.from))).toBe(true);
    }
  });

  it("simplifyDebts: cùng đầu vào cho cùng đầu ra, kể cả khi đảo thứ tự dữ liệu", () => {
    for (let k = 0; k < 500; k++) {
      const { rng, billList, paymentList } = randomWorld(5000 + k);
      const a = simplifyDebts(computeNet(billList, paymentList));
      const b = simplifyDebts(computeNet(rng.shuffle(billList), rng.shuffle(paymentList)));
      expect(b).toEqual(a);
    }
  });

  it("pairwiseDebts: số dư suy ra từ các khoản nợ theo cặp trùng với computeNet", () => {
    for (let k = 0; k < 2000; k++) {
      const { billList, paymentList } = randomWorld(9000 + k);
      const net = computeNet(billList, paymentList);
      const derived = new Map<string, number>();
      for (const t of pairwiseDebts(billList, paymentList)) {
        expect(t.amount).toBeGreaterThan(0);
        derived.set(t.from, (derived.get(t.from) ?? 0) - t.amount);
        derived.set(t.to, (derived.get(t.to) ?? 0) + t.amount);
      }
      for (const [id, v] of net) expect(derived.get(id) ?? 0).toBe(v);
    }
  });
});
