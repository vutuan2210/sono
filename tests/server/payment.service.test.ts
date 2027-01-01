import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { todayInVietnam } from "@/lib/dates";
import type { BillInput } from "@/schemas/bill";
import { prisma } from "@/server/db";
import { generateInviteCode } from "@/server/groups/invite-code";
import { getBalances } from "@/server/services/balance.service";
import { createBill, deleteBill } from "@/server/services/bill.service";
import { leaveGroup } from "@/server/services/membership.service";
import { createPayment, deletePayment, getPayment, listPayments, updatePayment } from "@/server/services/payment.service";

/** Chạy trên DB thật. Mỗi lần chạy tạo dữ liệu riêng (tiền tố `tag`) và chỉ xóa đúng dữ liệu đó. */
const tag = `pt${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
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
const today = todayInVietnam();
const exact = (payerId: string, to: string, amount: number): BillInput => ({
  title: "Nợ",
  description: null,
  occurredAt: today,
  totalAmount: amount,
  payerId,
  splitType: "EXACT",
  participants: [{ userId: to, amount }],
});
const pay = (from: string, to: string, amount: number) => ({ fromUserId: from, toUserId: to, amount, note: null, confirmOverpayment: true });
const netOf = async (viewer: string, gid: string) => Object.fromEntries((await getBalances(viewer, gid)).members.map((m) => [m.userId, m.net]));

let A: string, B: string, C: string, D: string, X: string, outsider: string;
beforeAll(async () => {
  [A, B, C, D, X, outsider] = await Promise.all(["A", "B", "C", "D", "X", "out"].map(mkUser));
});
afterAll(async () => {
  await prisma.payment.deleteMany({ where: { groupId: { in: groupIds } } });
  await prisma.bill.deleteMany({ where: { groupId: { in: groupIds } } });
  await prisma.groupMember.deleteMany({ where: { groupId: { in: groupIds } } });
  await prisma.group.deleteMany({ where: { id: { in: groupIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.$disconnect();
});

describe("sổ nợ: ví dụ #4 trong đề (B nợ A 50k, C nợ A 30k, A nợ D 20k)", () => {
  it("số dư ròng và gợi ý tham lam đúng 3 giao dịch, A không làm trung gian", async () => {
    const gid = await mkGroup([A, B, C, D]);
    await createBill(A, gid, exact(A, B, 50000));
    await createBill(A, gid, exact(A, C, 30000));
    await createBill(D, gid, exact(D, A, 20000));
    const bal = await getBalances(B, gid);
    const net = Object.fromEntries(bal.members.map((m) => [m.userId, m.net]));
    expect(net).toEqual({ [A]: 60000, [B]: -50000, [C]: -30000, [D]: 20000 });
    expect(Object.values(net).reduce((s, v) => s + v, 0)).toBe(0);
    expect(bal.transfers).toEqual(
      expect.arrayContaining([
        { fromUserId: B, toUserId: A, amount: 50000 },
        { fromUserId: C, toUserId: A, amount: 10000 },
        { fromUserId: C, toUserId: D, amount: 20000 },
      ]),
    );
    expect(bal.transfers).toHaveLength(3);
    expect(bal.me.net).toBe(-50000);
    expect(bal.me.owes).toEqual([{ userId: A, name: "A", amount: 50000 }]);
    expect(bal.me.owedBy).toEqual([]);
    expect(bal.totalSpent).toBe(100000);
    const b = bal.members.find((m) => m.userId === A)!;
    expect(b.net).toBe(b.paid - b.consumed + b.sent - b.received);
  });

  it("phần riêng của từng người (me.owes, me.owedBy) luôn khớp danh sách gợi ý và số dư, kể cả khi lệch nợ theo cặp", async () => {
    const gid = await mkGroup([A, B, C, D]);
    await createBill(A, gid, exact(A, B, 50000));
    await createBill(A, gid, exact(A, C, 30000));
    await createBill(D, gid, exact(D, A, 20000));
    await createPayment(B, gid, { fromUserId: B, toUserId: A, amount: 15000, note: null }); // B trả bớt, số dư đổi tiếp
    for (const viewer of [A, B, C, D]) {
      const bal = await getBalances(viewer, gid);
      const sumOwes = bal.me.owes.reduce((s, o) => s + o.amount, 0);
      const sumOwedBy = bal.me.owedBy.reduce((s, o) => s + o.amount, 0);
      // Người nợ (net < 0) chỉ xuất hiện ở phía trả, người được nợ chỉ ở phía nhận: tổng khớp đúng số dư.
      expect(sumOwes - sumOwedBy).toBe(-bal.me.net);
      if (bal.me.net < 0) expect(sumOwedBy).toBe(0);
      if (bal.me.net > 0) expect(sumOwes).toBe(0);
      // Mỗi dòng ở đầu sổ nợ phải có đúng một dòng tương ứng trong "Để cả nhóm hết nợ".
      for (const o of bal.me.owes) expect(bal.transfers).toContainEqual({ fromUserId: viewer, toUserId: o.userId, amount: o.amount });
      for (const o of bal.me.owedBy) expect(bal.transfers).toContainEqual({ fromUserId: o.userId, toUserId: viewer, amount: o.amount });
    }
    // C nợ A 30.000 theo cặp, nhưng gợi ý tham lam chia thành A 10.000 và D 20.000: đầu sổ nợ theo gợi ý, không theo cặp.
    const c = await getBalances(C, gid);
    expect(c.me.owes.map((o) => [o.userId, o.amount]).sort()).toEqual([[A, 10000], [D, 20000]].sort());
  });

  it("xóa bill thì sổ nợ tính lại ngay (tiêu chí M4.3)", async () => {
    const gid = await mkGroup([A, B]);
    const bill = await createBill(A, gid, exact(A, B, 40000));
    expect((await netOf(A, gid))[B]).toBe(-40000);
    await deleteBill(A, bill.id);
    expect((await netOf(A, gid))[B] ?? 0).toBe(0);
  });
});

describe("thanh toán", () => {
  let gid: string;
  beforeAll(async () => {
    gid = await mkGroup([A, B, C, D]);
    await createBill(A, gid, exact(A, B, 50000)); // B nợ A 50.000
  });

  it("người chuyển ghi khoản trả 50.000: số dư về 0 ngay, không cảnh báo", async () => {
    const r = await createPayment(B, gid, pay(B, A, 50000));
    expect(r.warnings).toEqual([]);
    expect(r.payment).toMatchObject({ amount: 50000, canEdit: true, canDelete: true, paidAt: today });
    const net = await netOf(B, gid);
    expect(net[B]).toBe(0);
    expect(net[A]).toBe(0);
    await deletePayment(B, r.payment.id); // trả lại trạng thái cho các test sau
    expect((await netOf(B, gid))[B]).toBe(-50000);
  });

  it("Q8: người thứ ba 403; người chuyển, người nhận, trưởng nhóm được", async () => {
    expect(await code(createPayment(C, gid, pay(B, A, 1000)))).toBe("FORBIDDEN");
    for (const actor of [B, A]) {
      const r = await createPayment(actor, gid, pay(B, A, 1000));
      await deletePayment(actor === B ? B : A, r.payment.id);
    }
    // A là trưởng nhóm; D là thành viên thường nhưng không dính cặp C→B
    expect(await code(createPayment(D, gid, pay(C, B, 1000)))).toBe("FORBIDDEN");
    const r = await createPayment(A, gid, pay(C, B, 1000)); // trưởng nhóm ghi hộ hai người khác
    await deletePayment(A, r.payment.id);
  });

  it("từ chối: chính mình với mình (422), người ngoài nhóm (404), người đã rời (422)", async () => {
    expect(await code(createPayment(B, gid, pay(B, B, 1000)))).toBe("SELF_PAYMENT");
    expect(await code(createPayment(outsider, gid, pay(B, A, 1000)))).toBe("NOT_FOUND");
    expect(await code(createPayment(A, gid, pay(B, outsider, 1000)))).toBe("NOT_ACTIVE_MEMBER");
  });

  it("trả dư chưa xác nhận: 409 và KHÔNG ghi gì; có xác nhận thì ghi", async () => {
    const before = await netOf(B, gid);
    const unconfirmed = { fromUserId: B, toUserId: A, amount: 70000, note: null }; // B chỉ nợ 50.000
    expect(await code(createPayment(B, gid, unconfirmed))).toBe("OVERPAYMENT_NOT_CONFIRMED");
    expect(await code(createPayment(B, gid, { ...unconfirmed, confirmOverpayment: false }))).toBe("OVERPAYMENT_NOT_CONFIRMED");
    expect(await netOf(B, gid)).toEqual(before); // không có khoản nào lọt vào
    const ok = await createPayment(B, gid, { ...unconfirmed, confirmOverpayment: true });
    expect(ok.warnings.map((w) => w.code)).toEqual(["OVERPAYMENT"]);
    // Trả đúng số nợ thì không cần xác nhận.
    await deletePayment(B, ok.payment.id);
    const exact = await createPayment(B, gid, { fromUserId: B, toUserId: A, amount: 50000, note: null });
    expect(exact.warnings).toEqual([]);
    // Sửa thành số lớn hơn nợ cũng phải xác nhận.
    expect(await code(updatePayment(B, exact.payment.id, { fromUserId: B, toUserId: A, amount: 90000, note: null, version: exact.payment.version }))).toBe("OVERPAYMENT_NOT_CONFIRMED");
    await deletePayment(B, exact.payment.id);
  });

  it("cảnh báo trả dư (Q6): chỉ khi vượt số đang nợ, vẫn ghi, chiều nợ đảo lại", async () => {
    const ok = await createPayment(B, gid, pay(B, A, 50000));
    expect(ok.warnings).toEqual([]);
    const over = await createPayment(B, gid, pay(B, A, 10000)); // B đã hết nợ, trả thêm 10.000
    expect(over.warnings.map((w) => w.code)).toEqual(["OVERPAYMENT"]);
    const net = await netOf(B, gid);
    expect(net[B]).toBe(10000); // giờ A nợ B
    expect(net[A]).toBe(-10000);
    await deletePayment(B, over.payment.id);
    await deletePayment(B, ok.payment.id);
  });

  it("sửa khoản: không báo trả dư giả (bỏ chính khoản đang sửa khỏi phép tính), version cũ 409", async () => {
    const r = await createPayment(B, gid, pay(B, A, 50000));
    const edit = await updatePayment(B, r.payment.id, { ...pay(B, A, 50000), note: "đổi ghi chú", version: r.payment.version });
    expect(edit.warnings).toEqual([]); // nếu tính cả khoản này thì B đã hết nợ và sẽ báo nhầm
    expect(edit.payment.version).toBe(1);
    expect(await code(updatePayment(B, r.payment.id, { ...pay(B, A, 50000), version: 0 }))).toBe("STALE_VERSION");
    const over = await updatePayment(B, r.payment.id, { ...pay(B, A, 60000), version: 1 });
    expect(over.warnings.map((w) => w.code)).toEqual(["OVERPAYMENT"]);
    await deletePayment(B, r.payment.id);
  });

  it("sửa: người tạo không sửa được khoản thành của hai người khác (Q8 với cặp mới)", async () => {
    const r = await createPayment(B, gid, pay(B, A, 5000));
    expect(await code(updatePayment(B, r.payment.id, { ...pay(C, D, 5000), version: 0 }))).toBe("FORBIDDEN");
    expect(await code(updatePayment(A, r.payment.id, { ...pay(C, D, 5000), version: 0 }))).toBe("OK"); // trưởng nhóm thì được
    await deletePayment(A, r.payment.id);
  });

  it("xóa: người nhận xóa được, người thứ ba 403, xóa hai lần 409, xóa xong sổ nợ lùi lại", async () => {
    const r = await createPayment(B, gid, pay(B, C, 3000)); // B tạo, C là người nhận
    expect(await code(deletePayment(D, r.payment.id))).toBe("FORBIDDEN");
    expect((await getPayment(C, r.payment.id)).canEdit).toBe(false); // người nhận không sửa được...
    expect((await getPayment(C, r.payment.id)).canDelete).toBe(true); // ...nhưng xóa được
    expect(await code(updatePayment(C, r.payment.id, { ...pay(B, C, 3000), version: 0 }))).toBe("FORBIDDEN");
    await deletePayment(C, r.payment.id);
    expect(await code(deletePayment(C, r.payment.id))).toBe("ALREADY_DELETED");
    expect(await code(getPayment(C, r.payment.id))).toBe("NOT_FOUND");
  });

  it("danh sách: mới nhất trước, lọc theo người, người ngoài 404", async () => {
    const one = await createPayment(B, gid, pay(B, A, 1000));
    const two = await createPayment(A, gid, pay(C, D, 2000));
    const all = await listPayments(A, gid, { page: 1, pageSize: 20 });
    expect(all.total).toBeGreaterThanOrEqual(2);
    const only = await listPayments(A, gid, { page: 1, pageSize: 20, userId: C });
    expect(only.items.map((i) => i.id)).toEqual([two.payment.id]);
    expect(await code(listPayments(outsider, gid, { page: 1, pageSize: 20 }))).toBe("NOT_FOUND");
    await deletePayment(B, one.payment.id);
    await deletePayment(A, two.payment.id);
  });

  it("BR8: có người đã rời thì chỉ sửa ghi chú, ngày; đổi tiền và xóa đều 409", async () => {
    const g = await mkGroup([A, B, C]);
    const r = await createPayment(A, g, pay(B, C, 7000));
    await prisma.groupMember.update({ where: { groupId_userId: { groupId: g, userId: C } }, data: { leftAt: new Date() } });
    expect((await getPayment(A, r.payment.id)).canDelete).toBe(false);
    const note = await updatePayment(A, r.payment.id, { ...pay(B, C, 7000), note: "chỉ đổi ghi chú", version: 0 });
    expect(note.payment.note).toBe("chỉ đổi ghi chú");
    expect(await code(updatePayment(A, r.payment.id, { ...pay(B, C, 8000), version: 1 }))).toBe("PAYMENT_LOCKED_INACTIVE_MEMBER");
    expect(await code(deletePayment(A, r.payment.id))).toBe("PAYMENT_LOCKED_INACTIVE_MEMBER");
  });
});

describe("đua: ghi thanh toán cùng lúc với rời nhóm", () => {
  it("người đã rời luôn có số dư = 0, bên nào commit trước cũng vậy", async () => {
    for (let round = 0; round < 6; round++) {
      const g = await mkGroup([A, B, X]);
      const [leave, payment] = await Promise.all([
        code(leaveGroup(X, g)),
        code(createPayment(A, g, pay(X, A, 1000))), // A (trưởng nhóm) ghi khoản X trả A
      ]);
      const left = (await prisma.groupMember.findUniqueOrThrow({ where: { groupId_userId: { groupId: g, userId: X } } })).leftAt !== null;
      const net = await netOf(A, g);
      if (left) expect(net[X] ?? 0).toBe(0); // đã rời thì không được dính khoản nào
      // đúng một trong hai kết cục hợp lệ:
      expect([`${leave}/${payment}`]).toSatisfy(([s]: string[]) => s === "OK/NOT_ACTIVE_MEMBER" || s === "BALANCE_NOT_ZERO/OK");
    }
  });
});
