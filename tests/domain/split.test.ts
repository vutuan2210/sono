import { describe, expect, it } from "vitest";
import { DomainError } from "@/domain/errors";
import { itemsToExact, splitEqual, splitExact, splitPercent } from "@/domain/split";
import type { Share } from "@/domain/types";
import { makeRng, randomBasisPoints, randomGroup } from "./helpers";

const codeOf = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof DomainError ? e.code : "NOT_DOMAIN_ERROR";
  }
  return "NO_ERROR";
};
const sum = (shares: Share[]) => shares.reduce((s, x) => s + x.amount, 0);
const amountOf = (shares: Share[], userId: string) => shares.find((s) => s.userId === userId)?.amount;

describe("splitEqual", () => {
  it("ví dụ trong đề: 300.000 chia đều A, B, C → mỗi người 100.000", () => {
    const shares = splitEqual(300_000, ["A", "B", "C"], "A");
    expect(shares).toEqual([
      { userId: "A", amount: 100_000 },
      { userId: "B", amount: 100_000 },
      { userId: "C", amount: 100_000 },
    ]);
  });

  it("100.000 chia 3, người trả B tham gia → B nhận đồng dư", () => {
    const shares = splitEqual(100_000, ["A", "B", "C"], "B");
    expect(amountOf(shares, "B")).toBe(33_334);
    expect(amountOf(shares, "A")).toBe(33_333);
    expect(amountOf(shares, "C")).toBe(33_333);
  });

  it("người trả không tham gia → đồng dư theo id tăng dần", () => {
    const shares = splitEqual(100_000, ["A", "B", "C"], "D");
    expect(amountOf(shares, "A")).toBe(33_334);
    expect(amountOf(shares, "B")).toBe(33_333);
  });

  it("dư 2 đồng → hai người đầu theo thứ tự ưu tiên mỗi người nhận 1", () => {
    const shares = splitEqual(100_001, ["A", "B", "C"], "C"); // 100.001 = 3·33.333 + 2
    expect(amountOf(shares, "C")).toBe(33_334);
    expect(amountOf(shares, "A")).toBe(33_334);
    expect(amountOf(shares, "B")).toBe(33_333);
    expect(sum(shares)).toBe(100_001);
  });

  it("T bằng đúng số người → mỗi người 1 ₫", () => {
    const shares = splitEqual(3, ["a", "b", "c"], "a");
    expect(shares.map((s) => s.amount)).toEqual([1, 1, 1]);
  });

  it("T nhỏ hơn số người → lỗi", () => {
    expect(codeOf(() => splitEqual(2, ["a", "b", "c"], "a"))).toBe("TOTAL_LESS_THAN_PARTICIPANTS");
  });

  it("chỉ một người tham gia thì người đó chịu cả bill", () => {
    expect(splitEqual(50_000, ["a"], "b")).toEqual([{ userId: "a", amount: 50_000 }]);
  });

  it.each([0, -1, 1.5, 1_000_000_001])("từ chối tổng tiền %d", (total) => {
    expect(codeOf(() => splitEqual(total, ["a", "b"], "a"))).toBe("INVALID_AMOUNT");
  });
});

describe("splitExact", () => {
  it("ví dụ trong đề: bill 250.000, A ăn 80.000, B 70.000, C 100.000", () => {
    const shares = splitExact(250_000, [
      { userId: "A", amount: 80_000 },
      { userId: "B", amount: 70_000 },
      { userId: "C", amount: 100_000 },
    ]);
    expect(shares.map((s) => s.amount)).toEqual([80_000, 70_000, 100_000]);
  });

  it("tổng các phần lệch → SHARE_SUM_MISMATCH", () => {
    const inputs = [
      { userId: "A", amount: 100_000 },
      { userId: "B", amount: 190_000 },
    ];
    expect(codeOf(() => splitExact(300_000, inputs))).toBe("SHARE_SUM_MISMATCH");
  });

  it("phần chia 0, âm hoặc lẻ → INVALID_AMOUNT", () => {
    for (const bad of [0, -10, 0.5]) {
      const inputs = [
        { userId: "A", amount: bad },
        { userId: "B", amount: 1000 },
      ];
      expect(codeOf(() => splitExact(1000 + bad, inputs))).toBe("INVALID_AMOUNT");
    }
  });

  it("một người xuất hiện hai lần → lỗi", () => {
    const inputs = [
      { userId: "A", amount: 500 },
      { userId: "A", amount: 500 },
    ];
    expect(codeOf(() => splitExact(1000, inputs))).toBe("DUPLICATE_PARTICIPANT");
  });

  it("danh sách rỗng → lỗi", () => {
    expect(codeOf(() => splitExact(1000, []))).toBe("NO_PARTICIPANTS");
  });
});

describe("splitPercent", () => {
  it("chia chẵn 50/30/20 của 200.000", () => {
    const shares = splitPercent(
      200_000,
      [
        { userId: "A", bp: 5000 },
        { userId: "B", bp: 3000 },
        { userId: "C", bp: 2000 },
      ],
      "A",
    );
    expect(shares.map((s) => s.amount)).toEqual([100_000, 60_000, 40_000]);
  });

  it("33,33% / 33,33% / 33,34% của 125.000: phần lẻ hòa nhau thì người trả nhận trước", () => {
    const inputs = [
      { userId: "A", bp: 3333 },
      { userId: "B", bp: 3333 },
      { userId: "C", bp: 3334 },
    ];
    const shares = splitPercent(125_000, inputs, "A");
    expect(shares).toEqual([
      { userId: "A", amount: 41_663 },
      { userId: "B", amount: 41_662 },
      { userId: "C", amount: 41_675 },
    ]);
    expect(sum(shares)).toBe(125_000);
  });

  it("tổng tỷ lệ khác 100% → PERCENT_SUM_NOT_100", () => {
    const inputs = [
      { userId: "A", bp: 5000 },
      { userId: "B", bp: 4000 },
    ];
    expect(codeOf(() => splitPercent(100_000, inputs, "A"))).toBe("PERCENT_SUM_NOT_100");
  });

  it("tỷ lệ 0% hoặc không nguyên → lỗi", () => {
    expect(
      codeOf(() =>
        splitPercent(
          100_000,
          [
            { userId: "A", bp: 0 },
            { userId: "B", bp: 10_000 },
          ],
          "A",
        ),
      ),
    ).toBe("PERCENT_SUM_NOT_100");
  });

  it("tổng tiền quá nhỏ làm ai đó bị 0 ₫ → ZERO_SHARE", () => {
    const inputs = [
      { userId: "A", bp: 9999 },
      { userId: "B", bp: 1 },
    ];
    expect(codeOf(() => splitPercent(10, inputs, "A"))).toBe("ZERO_SHARE");
  });
});

describe("itemsToExact (chia theo món)", () => {
  it("cộng dồn theo từng người, đủ tổng", () => {
    const shares = itemsToExact(
      [
        { amount: 100_000, userIds: ["A", "B"] },
        { amount: 50_000, userIds: ["B", "C"] },
      ],
      "A",
    );
    expect(shares).toEqual([
      { userId: "A", amount: 50_000 },
      { userId: "B", amount: 75_000 },
      { userId: "C", amount: 25_000 },
    ]);
    expect(sum(shares)).toBe(150_000);
  });

  it("món lẻ đồng: phần dư theo từng món, người trả được ưu tiên", () => {
    const shares = itemsToExact([{ amount: 100, userIds: ["A", "B", "C"] }], "C");
    expect(amountOf(shares, "C")).toBe(34);
    expect(sum(shares)).toBe(100);
  });

  it("không có món nào, hoặc món không ai tick → lỗi", () => {
    expect(codeOf(() => itemsToExact([], "A"))).toBe("NO_PARTICIPANTS");
    expect(codeOf(() => itemsToExact([{ amount: 1000, userIds: [] }], "A"))).toBe("NO_PARTICIPANTS");
  });
});

describe("tính chất với 2000 ca ngẫu nhiên (seed cố định)", () => {
  it("splitEqual: tổng đúng T, mọi phần ≥ 1, lệch tối đa 1 ₫, không phụ thuộc thứ tự đầu vào", () => {
    const rng = makeRng(2026);
    for (let k = 0; k < 2000; k++) {
      const group = randomGroup(rng);
      const total = rng.int(group.length, k % 10 === 0 ? 1_000_000_000 : 5_000_000);
      const payer = rng.pick(["u1", "u2", "u9", "zz"]);
      const shares = splitEqual(total, group, payer);
      expect(sum(shares)).toBe(total);
      const amounts = shares.map((s) => s.amount);
      expect(Math.min(...amounts)).toBeGreaterThanOrEqual(1);
      expect(Math.max(...amounts) - Math.min(...amounts)).toBeLessThanOrEqual(1);
      expect(splitEqual(total, rng.shuffle(group), payer)).toEqual(shares);
    }
  });

  it("splitPercent: tổng đúng T, mọi phần ≥ 1, lệch khỏi giá trị chính xác dưới 1 ₫", () => {
    const rng = makeRng(7);
    for (let k = 0; k < 2000; k++) {
      const group = randomGroup(rng);
      const bps = randomBasisPoints(rng, group.length);
      const inputs = group.map((userId, i) => ({ userId, bp: bps[i] }));
      const total = rng.int(10_000, k % 10 === 0 ? 1_000_000_000 : 5_000_000);
      const payer = rng.pick(group);
      const shares = splitPercent(total, inputs, payer);
      expect(sum(shares)).toBe(total);
      for (const s of shares) {
        const exact = (total * inputs.find((i) => i.userId === s.userId)!.bp) / 10_000;
        expect(s.amount).toBeGreaterThanOrEqual(1);
        expect(Math.abs(s.amount - exact)).toBeLessThan(1);
      }
      expect(splitPercent(total, rng.shuffle(inputs), payer)).toEqual(shares);
    }
  });

  it("itemsToExact: tổng đúng tổng các món, mọi phần ≥ 1", () => {
    const rng = makeRng(99);
    for (let k = 0; k < 2000; k++) {
      const payer = rng.pick(["u1", "u2", "zz"]);
      const items = Array.from({ length: rng.int(1, 6) }, () => {
        const userIds = randomGroup(rng, 5);
        return { amount: rng.int(userIds.length, 500_000), userIds };
      });
      const shares = itemsToExact(items, payer);
      expect(sum(shares)).toBe(items.reduce((s, i) => s + i.amount, 0));
      expect(shares.every((s) => s.amount >= 1)).toBe(true);
    }
  });
});
