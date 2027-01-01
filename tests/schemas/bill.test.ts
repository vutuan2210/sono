import { describe, expect, it } from "vitest";
import { addDaysYmd, isValidYmd, todayInVietnam } from "@/lib/dates";
import { createBillSchema, listBillsQuery, percentToBp, updateBillSchema } from "@/schemas/bill";

const base = {
  title: "Lẩu",
  occurredAt: todayInVietnam(),
  totalAmount: 300_000,
  payerId: "u1",
  splitType: "EQUAL" as const,
  participants: [{ userId: "u1" }, { userId: "u2" }],
};

describe("createBillSchema", () => {
  it("nhận bill chia đều hợp lệ, cắt khoảng trắng tên, ghi chú rỗng thành null", () => {
    const r = createBillSchema.parse({ ...base, title: "  Lẩu  ", description: "   " });
    expect(r.title).toBe("Lẩu");
    expect(r.description).toBeNull();
  });

  it(".strict(): từ chối khóa lạ, kể cả createdById (chỉ lấy từ phiên) và khóa lạ trong người tham gia", () => {
    expect(createBillSchema.safeParse({ ...base, createdById: "x" }).success).toBe(false);
    expect(createBillSchema.safeParse({ ...base, version: 3 }).success).toBe(false);
    expect(createBillSchema.safeParse({ ...base, participants: [{ userId: "u1", role: "OWNER" }] }).success).toBe(false);
  });

  it("mỗi kiểu chia chỉ nhận đúng trường của nó", () => {
    expect(createBillSchema.safeParse({ ...base, participants: [{ userId: "u1", amount: 5 }] }).success).toBe(false); // EQUAL không có amount
    expect(createBillSchema.safeParse({ ...base, splitType: "EXACT", participants: [{ userId: "u1" }] }).success).toBe(false);
    expect(createBillSchema.safeParse({ ...base, splitType: "EXACT", participants: [{ userId: "u1", amount: 300_000 }] }).success).toBe(true);
    expect(createBillSchema.safeParse({ ...base, splitType: "PERCENT", participants: [{ userId: "u1", percent: 100 }] }).success).toBe(true);
    expect(createBillSchema.safeParse({ ...base, splitType: "KHAC" }).success).toBe(false);
  });

  it.each([0, -5, 1.5, 1_000_000_001, Number.NaN, "300000"])("từ chối tổng tiền %s", (totalAmount) => {
    expect(createBillSchema.safeParse({ ...base, totalAmount }).success).toBe(false);
  });

  it("phần trăm: nhận tối đa 2 chữ số thập phân (kể cả 4.35 và 0.57, hai số bị lệch khi nhân 100), từ chối 3 chữ số, 0 và trên 100", () => {
    const pct = (percent: number) => createBillSchema.safeParse({ ...base, splitType: "PERCENT", participants: [{ userId: "u1", percent }] }).success;
    expect(pct(33.33)).toBe(true);
    expect(pct(4.35)).toBe(true); // 4.35*100 = 434.99999999999994
    expect(pct(0.57)).toBe(true); // 0.57*100 = 56.99999999999999
    expect(pct(0.01)).toBe(true);
    expect(pct(33.333)).toBe(false);
    expect(pct(0)).toBe(false);
    expect(pct(100.01)).toBe(false);
  });

  it("chọn ít nhất 1 và tối đa 50 người", () => {
    expect(createBillSchema.safeParse({ ...base, participants: [] }).success).toBe(false);
    const many = Array.from({ length: 51 }, (_, i) => ({ userId: `u${i}` }));
    expect(createBillSchema.safeParse({ ...base, participants: many }).success).toBe(false);
  });

  it("ngày: đúng định dạng, có thật, không quá hôm nay + 1", () => {
    const today = todayInVietnam();
    expect(createBillSchema.safeParse({ ...base, occurredAt: addDaysYmd(today, 1) }).success).toBe(true);
    expect(createBillSchema.safeParse({ ...base, occurredAt: addDaysYmd(today, 2) }).success).toBe(false);
    expect(createBillSchema.safeParse({ ...base, occurredAt: "2027-02-30" }).success).toBe(false);
    expect(createBillSchema.safeParse({ ...base, occurredAt: "7/12/2026" }).success).toBe(false);
  });
});

describe("updateBillSchema", () => {
  it("bắt buộc có version nguyên không âm", () => {
    expect(updateBillSchema.safeParse(base).success).toBe(false);
    expect(updateBillSchema.safeParse({ ...base, version: 0 }).success).toBe(true);
    expect(updateBillSchema.safeParse({ ...base, version: -1 }).success).toBe(false);
    expect(updateBillSchema.safeParse({ ...base, version: 1, createdById: "x" }).success).toBe(false);
  });
});

describe("percentToBp", () => {
  it("đổi % sang basis point, không bị lệch do số thực", () => {
    expect(percentToBp(33.33)).toBe(3333);
    expect(percentToBp(33.34)).toBe(3334);
    expect(percentToBp(0.01)).toBe(1);
    expect(percentToBp(100)).toBe(10_000);
  });
});

describe("listBillsQuery", () => {
  it("mặc định page 1, pageSize 20; ép kiểu từ chuỗi; giới hạn pageSize 100", () => {
    expect(listBillsQuery.parse({})).toEqual({ page: 1, pageSize: 20 });
    expect(listBillsQuery.parse({ page: "2", pageSize: "50" })).toEqual({ page: 2, pageSize: 50 });
    expect(listBillsQuery.safeParse({ pageSize: "101" }).success).toBe(false);
    expect(listBillsQuery.safeParse({ from: "abc" }).success).toBe(false);
    expect(listBillsQuery.safeParse({ lạ: "1" }).success).toBe(false);
  });
});

describe("dates", () => {
  it("isValidYmd và addDaysYmd tính trên UTC, không lệch theo múi giờ máy", () => {
    expect(isValidYmd("2028-02-29")).toBe(true);
    expect(isValidYmd("2027-02-29")).toBe(false);
    expect(addDaysYmd("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysYmd("2027-03-01", -1)).toBe("2027-02-28");
  });
  it("todayInVietnam: 17:30 UTC ngày 31/12 đã là ngày 1/1 ở Việt Nam", () => {
    expect(todayInVietnam(new Date("2026-12-31T17:30:00Z"))).toBe("2027-01-01");
    expect(todayInVietnam(new Date("2026-12-31T16:59:00Z"))).toBe("2026-12-31");
  });
});
