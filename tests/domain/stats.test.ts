import { describe, expect, it } from "vitest";
import { DomainError } from "@/domain/errors";
import { addMonths, computeStats, isMonth, monthsBetween, type StatBill } from "@/domain/stats";

const bill = (payerId: string, occurredAt: string, shares: Record<string, number>, extra: Partial<StatBill> = {}): StatBill => ({
  payerId,
  occurredAt,
  totalAmount: Object.values(shares).reduce((s, v) => s + v, 0),
  shares: Object.entries(shares).map(([userId, amount]) => ({ userId, amount })),
  ...extra,
});

describe("tháng", () => {
  it("isMonth chỉ nhận YYYY-MM có thật", () => {
    for (const ok of ["2027-01", "2026-12", "0999-07"]) expect(isMonth(ok)).toBe(true);
    for (const bad of ["2027-13", "2027-00", "2027-1", "27-01", "2027-01-05", "", "abc"]) expect(isMonth(bad), bad).toBe(false);
  });

  it("addMonths qua ranh giới năm, cả hai chiều", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2027-01", -1)).toBe("2026-12");
    expect(addMonths("2027-01", -5)).toBe("2026-08");
    expect(addMonths("2027-03", 12)).toBe("2028-03");
    expect(addMonths("2027-05", 0)).toBe("2027-05");
  });

  it("monthsBetween gồm hai đầu, rỗng nếu from sau to", () => {
    expect(monthsBetween("2026-11", "2027-02")).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
    expect(monthsBetween("2027-01", "2027-01")).toEqual(["2027-01"]);
    expect(monthsBetween("2027-02", "2027-01")).toEqual([]);
  });
});

describe("computeStats", () => {
  const months = ["2026-11", "2026-12", "2027-01"];

  it("ví dụ tính tay: tổng, theo tháng (tháng trống = 0), đã trả và đã tiêu", () => {
    const bills = [
      bill("A", "2026-11-30", { A: 100000, B: 100000, C: 100000 }), // A trả 300.000, ngày cuối tháng 11
      bill("B", "2026-12-01", { A: 50000, B: 50000 }), // B trả 100.000, ngày đầu tháng 12
      bill("A", "2027-01-15", { A: 40000, C: 60000 }), // A trả 100.000
    ];
    const s = computeStats(bills, months);
    expect(s.totalSpent).toBe(500000);
    expect(s.billCount).toBe(3);
    expect(s.byMonth).toEqual([
      { month: "2026-11", total: 300000, billCount: 1 },
      { month: "2026-12", total: 100000, billCount: 1 },
      { month: "2027-01", total: 100000, billCount: 1 },
    ]);
    // A trả 300k + 100k = 400k, tiêu 100k + 50k + 40k = 190k. B trả 100k, tiêu 100k + 50k = 150k. C trả 0, tiêu 100k + 60k = 160k.
    expect(s.byMember).toEqual([
      { userId: "A", paid: 400000, consumed: 190000 },
      { userId: "B", paid: 100000, consumed: 150000 },
      { userId: "C", paid: 0, consumed: 160000 },
    ]);
    expect(s.topPayer).toEqual({ userId: "A", paid: 400000 });
  });

  it("bill ngoài khoảng và bill đã xóa mềm không được tính; tháng không có bill vẫn là 0", () => {
    const bills = [
      bill("A", "2026-10-31", { A: 10000, B: 10000 }), // ngay trước khoảng
      bill("A", "2027-02-01", { A: 10000, B: 10000 }), // ngay sau khoảng
      bill("A", "2026-12-10", { A: 5000, B: 5000 }, { deletedAt: new Date() }),
      bill("B", "2026-12-20", { A: 30000, B: 30000 }),
    ];
    const s = computeStats(bills, months);
    expect(s.totalSpent).toBe(60000);
    expect(s.byMonth.map((m) => m.total)).toEqual([0, 60000, 0]);
    expect(s.byMember.map((m) => m.userId)).toEqual(["B", "A"]);
  });

  it("không có bill: tổng 0, không có người trả nhiều nhất", () => {
    const s = computeStats([], months);
    expect(s).toEqual({ totalSpent: 0, billCount: 0, byMonth: months.map((month) => ({ month, total: 0, billCount: 0 })), byMember: [], topPayer: null });
  });

  it("bằng nhau thì sắp theo userId tăng dần (kết quả cố định)", () => {
    const s = computeStats([bill("Z", "2027-01-01", { Z: 1000, A: 1000 }), bill("A", "2027-01-02", { Z: 1000, A: 1000 })], months);
    expect(s.byMember.map((m) => m.userId)).toEqual(["A", "Z"]);
    expect(s.topPayer?.userId).toBe("A");
  });

  it("đảo thứ tự bill thì kết quả không đổi", () => {
    const bills = [bill("A", "2026-11-05", { A: 7000, B: 3000 }), bill("B", "2026-12-05", { A: 2000, B: 8000 }), bill("C", "2027-01-05", { A: 1000, C: 9000 })];
    expect(computeStats([...bills].reverse(), months)).toEqual(computeStats(bills, months));
  });

  it("tổng các phần khác tổng bill thì báo lỗi (dữ liệu hỏng)", () => {
    const bad: StatBill = { payerId: "A", occurredAt: "2027-01-01", totalAmount: 100, shares: [{ userId: "A", amount: 60 }] };
    expect(() => computeStats([bad], months)).toThrow(DomainError);
  });

  it("2000 ca ngẫu nhiên: Σ đã trả = Σ đã tiêu = tổng = Σ các tháng", () => {
    let seed = 12345;
    const rnd = (n: number) => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n);
    const users = ["A", "B", "C", "D"];
    for (let i = 0; i < 2000; i++) {
      const list: StatBill[] = [];
      for (let k = rnd(6); k >= 0; k--) {
        const part = users.filter(() => rnd(2) === 0);
        const who = part.length ? part : ["A"];
        const shares: Record<string, number> = {};
        for (const u of who) shares[u] = 1 + rnd(50000);
        list.push(bill(users[rnd(4)], `${months[rnd(3)]}-${String(1 + rnd(28)).padStart(2, "0")}`, shares));
      }
      const s = computeStats(list, months);
      expect(s.byMember.reduce((x, m) => x + m.paid, 0)).toBe(s.totalSpent);
      expect(s.byMember.reduce((x, m) => x + m.consumed, 0)).toBe(s.totalSpent);
      expect(s.byMonth.reduce((x, m) => x + m.total, 0)).toBe(s.totalSpent);
    }
  });
});
