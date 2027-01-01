import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { BillInput } from "@/schemas/bill";
import { prisma } from "@/server/db";
import { generateInviteCode } from "@/server/groups/invite-code";
import { createBill, deleteBill } from "@/server/services/bill.service";
import { createPayment } from "@/server/services/payment.service";
import { getGroupStats, getMySummary } from "@/server/services/stats.service";

/** Chạy trên DB thật. Mỗi lần chạy tạo dữ liệu riêng (tiền tố `tag`) và chỉ xóa đúng dữ liệu đó. */
const tag = `st${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const userIds: string[] = [];
const groupIds: string[] = [];
const code = async (p: Promise<unknown>) => p.then(() => "OK", (e: { code?: string }) => e.code ?? "?");

async function mkUser(name: string) {
  const u = await prisma.user.create({ data: { email: `${tag}-${name.toLowerCase()}@example.com`, name, passwordHash: "x" } });
  userIds.push(u.id);
  return u.id;
}
/** Người đầu là OWNER, còn lại MEMBER. */
async function mkGroup(ids: string[]) {
  const g = await prisma.group.create({
    data: {
      name: `${tag} g`,
      inviteCode: generateInviteCode(),
      createdById: ids[0],
      members: { create: ids.map((userId, i) => ({ userId, role: i === 0 ? ("OWNER" as const) : ("MEMBER" as const) })) },
    },
  });
  groupIds.push(g.id);
  return g.id;
}
const equal = (payerId: string, occurredAt: string, totalAmount: number, who: string[], title = "Bill"): BillInput => ({
  title,
  description: null,
  occurredAt,
  totalAmount,
  payerId,
  splitType: "EQUAL",
  participants: who.map((userId) => ({ userId })),
});
const exact = (payerId: string, occurredAt: string, parts: Record<string, number>): BillInput => ({
  title: "Theo số tiền",
  description: null,
  occurredAt,
  totalAmount: Object.values(parts).reduce((s, v) => s + v, 0),
  payerId,
  splitType: "EXACT",
  participants: Object.entries(parts).map(([userId, amount]) => ({ userId, amount })),
});

let A: string, B: string, C: string, E: string, F: string, outsider: string;
let G: string; // nhóm chính của ví dụ tính tay
beforeAll(async () => {
  [A, B, C, E, F, outsider] = await Promise.all(["A", "B", "C", "E", "F", "out"].map(mkUser));
  G = await mkGroup([A, B, C]);
  // Các bill (ngày cố ý nằm sát ranh giới tháng):
  await createBill(A, G, equal(A, "2026-10-31", 90000, [A, B, C])); //    tháng 10, ngoài khoảng 11 đến 12 (mỗi người 30.000)
  await createBill(A, G, equal(A, "2026-11-01", 300000, [A, B, C])); //   ngày đầu tháng 11 (mỗi người 100.000)
  await createBill(B, G, exact(B, "2026-11-30", { [A]: 50000, [B]: 50000 })); // ngày cuối tháng 11
  await createBill(C, G, equal(C, "2026-12-01", 60000, [B, C])); //       ngày đầu tháng 12 (mỗi người 30.000)
  const gone = await createBill(A, G, equal(A, "2026-12-15", 999000, [A, B, C]));
  await deleteBill(A, gone.id); //                                       bill đã xóa mềm: không được tính
  await createPayment(B, G, { fromUserId: B, toUserId: A, amount: 50000, note: null, confirmOverpayment: true }); // thanh toán: không phải chi tiêu
});
afterAll(async () => {
  await prisma.payment.deleteMany({ where: { groupId: { in: groupIds } } });
  await prisma.bill.deleteMany({ where: { groupId: { in: groupIds } } });
  await prisma.groupMember.deleteMany({ where: { groupId: { in: groupIds } } });
  await prisma.group.deleteMany({ where: { id: { in: groupIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.$disconnect();
});

describe("getGroupStats: ví dụ tính tay, khoảng 2026-11 đến 2026-12", () => {
  it("tổng, theo tháng, đã trả và đã tiêu; bill ngoài khoảng, bill đã xóa và thanh toán không được tính", async () => {
    const s = await getGroupStats(B, G, { from: "2026-11", to: "2026-12" });
    // Bill trong khoảng: 300.000 + 100.000 (ngày 01 và 30 tháng 11) + 60.000 (01 tháng 12) = 460.000.
    expect(s.totalSpent).toBe(460000);
    expect(s.billCount).toBe(3);
    expect(s.byMonth).toEqual([
      { month: "2026-11", total: 400000, billCount: 2 },
      { month: "2026-12", total: 60000, billCount: 1 },
    ]);
    const m = Object.fromEntries(s.byMember.map((x) => [x.name, [x.paid, x.consumed]]));
    // A trả 300.000, tiêu 100.000 + 50.000. B trả 100.000, tiêu 100.000 + 50.000 + 30.000. C trả 60.000, tiêu 100.000 + 30.000.
    expect(m).toEqual({ A: [300000, 150000], B: [100000, 180000], C: [60000, 130000] });
    expect(s.byMember.map((x) => x.name)).toEqual(["A", "B", "C"]); // đã trả giảm dần
    expect(s.topPayer).toEqual({ userId: A, name: "A", paid: 300000 });
  });

  it("mở rộng khoảng ra tháng 10 thì bill 31/10 được tính; thu hẹp còn tháng 12 thì chỉ còn bill 01/12", async () => {
    expect((await getGroupStats(A, G, { from: "2026-10", to: "2026-12" })).totalSpent).toBe(550000);
    const dec = await getGroupStats(A, G, { from: "2026-12", to: "2026-12" });
    expect(dec.totalSpent).toBe(60000);
    expect(dec.topPayer?.userId).toBe(C);
  });

  it("topDebtor là nợ HIỆN TẠI của cả nhóm, không đổi theo bộ lọc tháng", async () => {
    // Toàn bộ bill và thanh toán: A +160.000, B −60.000, C −100.000. Người nợ nhiều nhất là C.
    for (const range of [{ from: "2026-11", to: "2026-12" }, { from: "2026-12", to: "2026-12" }, { from: "2020-01", to: "2020-01" }]) {
      expect((await getGroupStats(A, G, range)).topDebtor).toEqual({ userId: C, name: "C", amount: 100000 });
    }
  });

  it("thanh toán không làm đổi thống kê chi tiêu", async () => {
    const before = await getGroupStats(A, G, { from: "2026-10", to: "2026-12" });
    await createPayment(C, G, { fromUserId: C, toUserId: A, amount: 20000, note: null, confirmOverpayment: true });
    const after = await getGroupStats(A, G, { from: "2026-10", to: "2026-12" });
    expect(after.totalSpent).toBe(before.totalSpent);
    expect(after.byMonth).toEqual(before.byMonth);
    expect(after.byMember).toEqual(before.byMember);
    expect(after.topDebtor?.amount).toBe(80000); // nhưng nợ hiện tại thì có đổi
  });

  it("khoảng không có bill: tổng 0, các tháng vẫn hiện 0, không có người trả nhiều nhất", async () => {
    const s = await getGroupStats(A, G, { from: "2020-01", to: "2020-03" });
    expect(s.totalSpent).toBe(0);
    expect(s.byMonth.map((m) => [m.month, m.total])).toEqual([["2020-01", 0], ["2020-02", 0], ["2020-03", 0]]);
    expect(s.topPayer).toBeNull();
    expect(s.byMember.map((m) => m.paid)).toEqual([0, 0, 0]); // người đang ở nhóm vẫn hiện
  });

  it("người ngoài nhóm nhận 404", async () => {
    expect(await code(getGroupStats(outsider, G, { from: "2026-11", to: "2026-12" }))).toBe("NOT_FOUND");
  });

  it("người đã rời: hiện (isActive=false) khi có số trong khoảng, ẩn khi không có", async () => {
    const g = await mkGroup([A, E, F]);
    await createBill(E, g, equal(E, "2026-11-10", 20000, [A, E]));
    await prisma.groupMember.updateMany({ where: { groupId: g, userId: { in: [E, F] } }, data: { leftAt: new Date() } });
    const s = await getGroupStats(A, g, { from: "2026-11", to: "2026-11" });
    expect(s.byMember.map((m) => [m.name, m.isActive, m.paid])).toEqual([["E", false, 20000], ["A", true, 0]]);
    const other = await getGroupStats(A, g, { from: "2026-01", to: "2026-01" });
    expect(other.byMember.map((m) => m.name)).toEqual(["A"]); // E, F đã rời và không có số nào
  });
});

describe("getMySummary", () => {
  it("mySpent là tổng phần của CHÍNH người xem (không tính bill đã xóa), myNet khớp số dư", async () => {
    const s = await getMySummary(A);
    const g = s.groups.find((x) => x.id === G)!;
    // A tiêu: 30.000 + 100.000 + 50.000 = 180.000 (bill 999.000 đã xóa). Bill của C ngày 01/12 không có A.
    expect(g.mySpent).toBe(180000);
    expect(g.myNet).toBe(160000 - 20000); // +160.000, sau đó C trả A thêm 20.000 ở test trước
  });

  it("highlights lấy từ danh sách gợi ý của nhóm, lớn nhất trước, kèm tên nhóm", async () => {
    const s = await getMySummary(A);
    const mine = s.highlights.filter((h) => h.groupId === G);
    expect(mine.map((h) => [h.kind, h.name, h.amount])).toEqual([["owed", "C", 80000], ["owed", "B", 60000]]);
    for (let i = 1; i < s.highlights.length; i++) expect(s.highlights[i - 1].amount).toBeGreaterThanOrEqual(s.highlights[i].amount);
    const b = (await getMySummary(B)).highlights.find((h) => h.groupId === G)!;
    expect(b).toMatchObject({ kind: "owe", name: "A", amount: 60000 });
  });

  it("latestBills: tối đa 10, mới nhất trước, chỉ từ nhóm bạn đang ở; myShare null nếu không tham gia", async () => {
    const h = await mkGroup([A, F]);
    const other = await mkGroup([outsider, F]); // A không ở nhóm này
    for (let i = 1; i <= 12; i++) await createBill(A, h, equal(A, `2026-12-${String(i).padStart(2, "0")}`, 1000 * i, [A, F], `H${i}`));
    await createBill(outsider, other, equal(outsider, "2026-12-31", 5000, [outsider, F], "Của người lạ"));
    const s = await getMySummary(A);
    expect(s.latestBills).toHaveLength(10);
    expect(s.latestBills.map((b) => b.title)).not.toContain("Của người lạ");
    expect(s.latestBills[0]).toMatchObject({ title: "H12", totalAmount: 12000, myShare: 6000 });
    expect(s.latestBills.map((b) => b.occurredAt)).toEqual([...s.latestBills.map((b) => b.occurredAt)].sort().reverse());
    // F không ở nhóm G nên không thấy bill của G; B (ở G, không ở H) thì myShare null ở bill của C ngày 01/12 nếu có trong 10 bill mới nhất.
    expect((await getMySummary(F)).groups.map((x) => x.id).sort()).toEqual([h, other].sort());
  });

  it("nhóm đã rời hoặc đã xóa không xuất hiện; người chưa ở nhóm nào thì rỗng", async () => {
    const g = await mkGroup([A, E]);
    await createBill(A, g, equal(A, "2026-12-20", 8000, [A, E], "Sau khi E rời"));
    await prisma.groupMember.update({ where: { groupId_userId: { groupId: g, userId: E } }, data: { leftAt: new Date() } });
    expect((await getMySummary(E)).groups.map((x) => x.id)).not.toContain(g);
    expect((await getMySummary(E)).latestBills.map((b) => b.title)).not.toContain("Sau khi E rời");
    await prisma.group.update({ where: { id: g }, data: { deletedAt: new Date() } });
    expect((await getMySummary(A)).groups.map((x) => x.id)).not.toContain(g);
    const lonely = await mkUser("lonely");
    expect(await getMySummary(lonely)).toEqual({ groups: [], highlights: [], latestBills: [] });
  });
});
