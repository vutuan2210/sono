import { describe, expect, it } from "vitest";
import { assertBalanced, computeNet } from "@/domain/balance";
import { DomainError } from "@/domain/errors";
import { splitEqual } from "@/domain/split";
import type { BillLike, PaymentLike } from "@/domain/types";
import { makeRng, randomGroup } from "./helpers";

const codeOf = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof DomainError ? e.code : "NOT_DOMAIN_ERROR";
  }
  return "NO_ERROR";
};
const obj = (m: Map<string, number>) => Object.fromEntries(m);

// Ví dụ 1 trong đề: bill 300.000, A trả, chia đều A, B, C.
const bill300: BillLike = {
  payerId: "A",
  totalAmount: 300_000,
  shares: [
    { userId: "A", amount: 100_000 },
    { userId: "B", amount: 100_000 },
    { userId: "C", amount: 100_000 },
  ],
};

// Ví dụ 2 trong đề: bill 250.000, A trả toàn bộ, A ăn 80.000, B 70.000, C 100.000.
const bill250: BillLike = {
  payerId: "A",
  totalAmount: 250_000,
  shares: [
    { userId: "A", amount: 80_000 },
    { userId: "B", amount: 70_000 },
    { userId: "C", amount: 100_000 },
  ],
};

describe("computeNet: các ví dụ trong đề", () => {
  it("ví dụ 1: A ứng trước 200.000, B và C mỗi người nợ 100.000", () => {
    expect(obj(computeNet([bill300], []))).toEqual({ A: 200_000, B: -100_000, C: -100_000 });
  });

  it("ví dụ 2: B nợ 70.000, C nợ 100.000, A được nợ 170.000", () => {
    expect(obj(computeNet([bill250], []))).toEqual({ A: 170_000, B: -70_000, C: -100_000 });
  });

  it("ví dụ 3: B chuyển A 50.000 → khoản B nợ A giảm đúng 50.000, bill gốc không đổi", () => {
    const pay: PaymentLike = { fromUserId: "B", toUserId: "A", amount: 50_000 };
    expect(obj(computeNet([bill300], [pay]))).toEqual({ A: 150_000, B: -50_000, C: -100_000 });
    expect(bill300.shares[1].amount).toBe(100_000);
  });
});

describe("computeNet: các trường hợp khác", () => {
  it("cộng cả nhiều bill của nhiều người trả", () => {
    const other: BillLike = { payerId: "B", totalAmount: 90_000, shares: [{ userId: "C", amount: 90_000 }] };
    // A +200k, B −100k +90k = −10k, C −100k −90k = −190k
    expect(obj(computeNet([bill300, other], []))).toEqual({ A: 200_000, B: -10_000, C: -190_000 });
  });

  it("trả dư: B chuyển A nhiều hơn đang nợ thì chiều nợ đảo lại", () => {
    const pay: PaymentLike = { fromUserId: "B", toUserId: "A", amount: 130_000 };
    const net = computeNet([bill300], [pay]);
    expect(net.get("B")).toBe(30_000); // B giờ là người được nợ
    expect(net.get("A")).toBe(70_000);
  });

  it("bill và thanh toán đã xóa mềm không được tính", () => {
    const deletedBill = { ...bill250, deletedAt: new Date() };
    const deletedPay: PaymentLike = { fromUserId: "B", toUserId: "A", amount: 999, deletedAt: new Date() };
    expect(obj(computeNet([bill300, deletedBill], [deletedPay]))).toEqual({
      A: 200_000,
      B: -100_000,
      C: -100_000,
    });
  });

  it("không có dữ liệu thì số dư rỗng", () => {
    expect(computeNet([], []).size).toBe(0);
  });

  it("tổng các phần khác tổng bill → SHARE_SUM_MISMATCH", () => {
    const broken: BillLike = { ...bill300, totalAmount: 300_001 };
    expect(codeOf(() => computeNet([broken], []))).toBe("SHARE_SUM_MISMATCH");
  });

  it("kết quả sắp theo userId", () => {
    expect([...computeNet([bill250], []).keys()]).toEqual(["A", "B", "C"]);
  });
});

describe("assertBalanced", () => {
  it("tổng khác 0 → BALANCE_MISMATCH", () => {
    expect(codeOf(() => assertBalanced(new Map([["A", 100]])))).toBe("BALANCE_MISMATCH");
  });
  it("tổng bằng 0 thì cho qua", () => {
    expect(codeOf(() => assertBalanced(new Map([["A", 100], ["B", -100]])))).toBe("NO_ERROR");
  });
});

describe("tính chất với 2000 nhóm ngẫu nhiên (seed cố định)", () => {
  it("tổng số dư luôn bằng 0 và không phụ thuộc thứ tự bill", () => {
    const rng = makeRng(31337);
    for (let k = 0; k < 2000; k++) {
      const members = randomGroup(rng);
      const bills: BillLike[] = Array.from({ length: rng.int(0, 6) }, () => {
        const participants = rng.shuffle(members).slice(0, rng.int(1, members.length));
        const total = rng.int(participants.length, 2_000_000);
        const payerId = rng.pick(members);
        return { payerId, totalAmount: total, shares: splitEqual(total, participants, payerId) };
      });
      const payments: PaymentLike[] = Array.from({ length: rng.int(0, 4) }, () => ({
        fromUserId: rng.pick(members),
        toUserId: rng.pick(members),
        amount: rng.int(1, 500_000),
      })).filter((p) => p.fromUserId !== p.toUserId);

      const net = computeNet(bills, payments);
      expect([...net.values()].reduce((s, v) => s + v, 0)).toBe(0);
      expect(obj(computeNet(rng.shuffle(bills), rng.shuffle(payments)))).toEqual(obj(net));
    }
  });
});
