import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { todayInVietnam } from "@/lib/dates";
import type { BillInput, UpdateBillInput } from "@/schemas/bill";
import { prisma } from "@/server/db";
import { generateInviteCode } from "@/server/groups/invite-code";
import { createBill, deleteBill, getBill, listBills, updateBill } from "@/server/services/bill.service";

/**
 * Test service chạy trên DB thật (Postgres ở docker). Mỗi lần chạy tạo dữ liệu riêng (tiền tố `tag`) và xóa đi khi xong,
 * nên không đụng dữ liệu đang dùng và chạy lại bao nhiêu lần cũng được.
 */
const tag = `bt${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const userIds: string[] = [];
const groupIds: string[] = [];

async function mkUser(name: string) {
  const u = await prisma.user.create({ data: { email: `${tag}-${name}@example.com`, name, passwordHash: "x" } });
  userIds.push(u.id);
  return u.id;
}

/** Tạo nhóm: người đầu là OWNER, còn lại là MEMBER. */
async function mkGroup(memberIds: string[]) {
  const g = await prisma.group.create({
    data: {
      name: `${tag} group`,
      inviteCode: generateInviteCode(),
      createdById: memberIds[0],
      members: { create: memberIds.map((userId, i) => ({ userId, role: i === 0 ? ("OWNER" as const) : ("MEMBER" as const) })) },
    },
  });
  groupIds.push(g.id);
  return g.id;
}

const date = todayInVietnam();
const equal = (total: number, payerId: string, ids: string[]): BillInput => ({
  title: "Lẩu",
  description: null,
  occurredAt: date,
  totalAmount: total,
  payerId,
  splitType: "EQUAL",
  participants: ids.map((userId) => ({ userId })),
});

let owner: string, bob: string, carol: string, dave: string, outsider: string, gid: string;

beforeAll(async () => {
  [owner, bob, carol, dave, outsider] = await Promise.all(["owner", "bob", "carol", "dave", "outsider"].map(mkUser));
  gid = await mkGroup([owner, bob, carol, dave]);
});

afterAll(async () => {
  await prisma.bill.deleteMany({ where: { groupId: { in: groupIds } } }); // BillShare xóa theo (onDelete: Cascade)
  await prisma.groupMember.deleteMany({ where: { groupId: { in: groupIds } } });
  await prisma.group.deleteMany({ where: { id: { in: groupIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.$disconnect();
});

const asUpdate = (b: BillInput, version: number): UpdateBillInput => ({ ...b, version }) as UpdateBillInput;

describe("createBill", () => {
  it("chia đều: phần dư dồn cho người trả, tổng các phần đúng bằng tổng bill", async () => {
    // 100.000 chia 3, bob trả: bob 33.334, hai người còn lại 33.333.
    const bill = await createBill(owner, gid, equal(100_000, bob, [owner, bob, carol]));
    const by = Object.fromEntries(bill.shares.map((s) => [s.userId, s.amount]));
    expect(by).toEqual({ [owner]: 33_333, [bob]: 33_334, [carol]: 33_333 });
    expect(bill.shares.reduce((s, x) => s + x.amount, 0)).toBe(100_000);
    expect(bill.version).toBe(0);
    expect(bill.createdBy.id).toBe(owner); // lấy từ phiên, không từ client
    // Nợ theo cặp: owner và carol mỗi người nợ bob phần của mình.
    expect(bill.owesPayer).toEqual(
      expect.arrayContaining([
        { fromUserId: owner, toUserId: bob, amount: 33_333 },
        { fromUserId: carol, toUserId: bob, amount: 33_333 },
      ]),
    );
  });

  it("người trả không tham gia vẫn hợp lệ (ví dụ 2 trong đề: A trả hộ)", async () => {
    const bill = await createBill(bob, gid, {
      ...equal(250_000, owner, []),
      splitType: "EXACT",
      participants: [
        { userId: bob, amount: 70_000 },
        { userId: carol, amount: 100_000 },
        { userId: owner, amount: 80_000 },
      ],
    });
    expect(bill.owesPayer).toEqual(
      expect.arrayContaining([
        { fromUserId: bob, toUserId: owner, amount: 70_000 },
        { fromUserId: carol, toUserId: owner, amount: 100_000 },
      ]),
    );
    expect(bill.owesPayer).toHaveLength(2);
  });

  it("chia theo %: lưu phần trăm đã nhập và tổng các phần đúng bằng tổng bill", async () => {
    const bill = await createBill(owner, gid, {
      ...equal(100_000, owner, []),
      splitType: "PERCENT",
      participants: [
        { userId: owner, percent: 33.33 },
        { userId: bob, percent: 33.33 },
        { userId: carol, percent: 33.34 },
      ],
    });
    expect(bill.shares.reduce((s, x) => s + x.amount, 0)).toBe(100_000);
    expect(bill.shares.map((s) => s.percent).sort()).toEqual([33.33, 33.33, 33.34]);
  });

  it("tổng các phần lệch tổng bill thì trả 422 SHARE_SUM_MISMATCH và không ghi gì", async () => {
    const before = await prisma.bill.count({ where: { groupId: gid } });
    await expect(
      createBill(owner, gid, {
        ...equal(300_000, owner, []),
        splitType: "EXACT",
        participants: [
          { userId: owner, amount: 100_000 },
          { userId: bob, amount: 100_000 },
          { userId: carol, amount: 90_000 },
        ],
      }),
    ).rejects.toMatchObject({ code: "SHARE_SUM_MISMATCH", status: 422 });
    expect(await prisma.bill.count({ where: { groupId: gid } })).toBe(before);
  });

  it("tổng % khác 100 và tổng tiền nhỏ hơn số người đều bị từ chối", async () => {
    await expect(
      createBill(owner, gid, {
        ...equal(100_000, owner, []),
        splitType: "PERCENT",
        participants: [
          { userId: owner, percent: 50 },
          { userId: bob, percent: 40 },
        ],
      }),
    ).rejects.toMatchObject({ code: "PERCENT_SUM_NOT_100", status: 422 });
    await expect(createBill(owner, gid, equal(2, owner, [owner, bob, carol]))).rejects.toMatchObject({ code: "TOTAL_LESS_THAN_PARTICIPANTS" });
  });

  it("người trả hoặc người tham gia không ở nhóm thì 422, báo đúng dòng lỗi", async () => {
    await expect(createBill(owner, gid, equal(90_000, outsider, [owner, bob]))).rejects.toMatchObject({
      code: "NOT_ACTIVE_MEMBER",
      status: 422,
      fields: { payerId: expect.any(String) },
    });
    await expect(createBill(owner, gid, equal(90_000, owner, [owner, bob, outsider]))).rejects.toMatchObject({
      code: "NOT_ACTIVE_MEMBER",
      fields: { "participants.2.userId": expect.any(String) },
    });
  });

  it("người ngoài nhóm tạo bill nhận 404", async () => {
    await expect(createBill(outsider, gid, equal(90_000, owner, [owner, bob]))).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });
});

describe("quyền xem, sửa, xóa", () => {
  it("người ngoài nhóm xem, sửa, xóa, liệt kê đều nhận 404 (cùng lỗi với bill không tồn tại)", async () => {
    const bill = await createBill(bob, gid, equal(60_000, bob, [owner, bob]));
    await expect(getBill(outsider, bill.id)).rejects.toMatchObject({ status: 404 });
    await expect(updateBill(outsider, bill.id, asUpdate(equal(60_000, bob, [owner, bob]), 0))).rejects.toMatchObject({ status: 404 });
    await expect(deleteBill(outsider, bill.id)).rejects.toMatchObject({ status: 404 });
    await expect(listBills(outsider, gid, { page: 1, pageSize: 20 })).rejects.toMatchObject({ status: 404 });
    await expect(getBill(owner, "khong-ton-tai")).rejects.toMatchObject({ status: 404 });
  });

  it("thành viên không phải người tạo hay trưởng nhóm bị 403; người tạo và trưởng nhóm thì được", async () => {
    const bill = await createBill(bob, gid, equal(60_000, bob, [owner, bob])); // bob tạo
    const input = asUpdate({ ...equal(60_000, bob, [owner, bob]), title: "Đã sửa" }, 0);
    await expect(updateBill(carol, bill.id, input)).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
    await expect(deleteBill(carol, bill.id)).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
    expect((await getBill(carol, bill.id)).canEdit).toBe(false); // carol vẫn xem được
    expect((await getBill(bob, bill.id)).canEdit).toBe(true);
    expect((await updateBill(owner, bill.id, input)).title).toBe("Đã sửa"); // trưởng nhóm sửa bill của người khác
    await expect(deleteBill(bob, bill.id)).resolves.toBeUndefined();
  });
});

describe("sửa với version", () => {
  it("sửa thành công thì tăng version và thay toàn bộ phần chia", async () => {
    const bill = await createBill(owner, gid, equal(90_000, owner, [owner, bob, carol]));
    const next = await updateBill(owner, bill.id, asUpdate(equal(100_000, owner, [owner, bob]), bill.version));
    expect(next.version).toBe(bill.version + 1);
    expect(next.totalAmount).toBe(100_000);
    expect(next.shares.map((s) => s.userId).sort()).toEqual([owner, bob].sort());
    expect(await prisma.billShare.count({ where: { billId: bill.id } })).toBe(2); // carol bị xóa khỏi bill
  });

  it("sửa bằng version cũ thì 409 STALE_VERSION và không ghi gì", async () => {
    const bill = await createBill(owner, gid, equal(90_000, owner, [owner, bob]));
    await updateBill(owner, bill.id, asUpdate({ ...equal(90_000, owner, [owner, bob]), title: "Lần 1" }, 0));
    await expect(updateBill(owner, bill.id, asUpdate({ ...equal(90_000, owner, [owner, bob]), title: "Lần 2" }, 0))).rejects.toMatchObject({
      code: "STALE_VERSION",
      status: 409,
    });
    expect((await getBill(owner, bill.id)).title).toBe("Lần 1");
  });

  it("hai người sửa cùng lúc bằng cùng một version: đúng một người thắng, một người nhận 409", async () => {
    const bill = await createBill(owner, gid, equal(90_000, owner, [owner, bob]));
    const a = updateBill(owner, bill.id, asUpdate({ ...equal(90_000, owner, [owner, bob]), title: "A" }, 0));
    const b = updateBill(owner, bill.id, asUpdate({ ...equal(90_000, owner, [owner, bob]), title: "B" }, 0));
    const results = await Promise.allSettled([a, b]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const lost = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(lost.reason).toMatchObject({ code: "STALE_VERSION" });
    expect((await getBill(owner, bill.id)).version).toBe(1);
  });
});

describe("xóa mềm", () => {
  it("bill đã xóa biến khỏi danh sách và trang chi tiết; xóa hay sửa lần nữa báo 409 ALREADY_DELETED", async () => {
    const bill = await createBill(owner, gid, equal(90_000, owner, [owner, bob]));
    await deleteBill(owner, bill.id);
    await expect(getBill(owner, bill.id)).rejects.toMatchObject({ status: 404 });
    const list = await listBills(owner, gid, { page: 1, pageSize: 100 });
    expect(list.items.some((i) => i.id === bill.id)).toBe(false);
    await expect(deleteBill(owner, bill.id)).rejects.toMatchObject({ code: "ALREADY_DELETED", status: 409 });
    await expect(updateBill(owner, bill.id, asUpdate(equal(90_000, owner, [owner, bob]), 0))).rejects.toMatchObject({ code: "ALREADY_DELETED" });
    expect(await prisma.bill.count({ where: { id: bill.id } })).toBe(1); // vẫn còn trong DB (xóa mềm)
  });
});

describe("BR8: bill có người đã rời nhóm", () => {
  it("chỉ sửa được tên, ghi chú, ngày; đổi tiền hoặc xóa thì 409 BILL_LOCKED_INACTIVE_MEMBER", async () => {
    const g2 = await mkGroup([owner, bob, dave]);
    const bill = await createBill(owner, g2, equal(90_000, owner, [owner, bob, dave]));
    await prisma.groupMember.update({ where: { groupId_userId: { groupId: g2, userId: dave } }, data: { leftAt: new Date() } }); // dave rời nhóm

    const detail = await getBill(owner, bill.id);
    expect(detail.lockedFields).toEqual(expect.arrayContaining(["totalAmount", "payerId", "splitType", "participants"]));

    // Chỉ đổi tên: được, dù dave đã rời (không bị NOT_ACTIVE_MEMBER, vì phần chia không đổi).
    const renamed = await updateBill(owner, bill.id, asUpdate({ ...equal(90_000, owner, [owner, bob, dave]), title: "Đổi tên" }, 0));
    expect(renamed.title).toBe("Đổi tên");
    expect(renamed.version).toBe(1);

    // Đổi số tiền: bị khóa.
    await expect(updateBill(owner, bill.id, asUpdate(equal(120_000, owner, [owner, bob, dave]), 1))).rejects.toMatchObject({
      code: "BILL_LOCKED_INACTIVE_MEMBER",
      status: 409,
    });
    // Bỏ dave khỏi bill: cũng là đổi phần chia, bị khóa.
    await expect(updateBill(owner, bill.id, asUpdate(equal(90_000, owner, [owner, bob]), 1))).rejects.toMatchObject({ code: "BILL_LOCKED_INACTIVE_MEMBER" });
    // Xóa: bị khóa.
    await expect(deleteBill(owner, bill.id)).rejects.toMatchObject({ code: "BILL_LOCKED_INACTIVE_MEMBER", status: 409 });
    expect((await getBill(owner, bill.id)).totalAmount).toBe(90_000);
  });
});

describe("listBills", () => {
  it("phân trang, lọc theo ngày, và myShare là null khi bạn không tham gia", async () => {
    const g3 = await mkGroup([owner, bob, carol]);
    await createBill(owner, g3, { ...equal(60_000, owner, [owner, bob]), title: "Cũ", occurredAt: "2026-01-05" });
    await createBill(owner, g3, { ...equal(30_000, owner, [owner, bob]), title: "Mới", occurredAt: "2026-02-10" });

    const all = await listBills(carol, g3, { page: 1, pageSize: 20 });
    expect(all.total).toBe(2);
    expect(all.items.map((i) => i.title)).toEqual(["Mới", "Cũ"]); // mới nhất trước
    expect(all.items.every((i) => i.myShare === null)).toBe(true); // carol không tham gia bill nào

    const page2 = await listBills(owner, g3, { page: 2, pageSize: 1 });
    expect(page2.items.map((i) => i.title)).toEqual(["Cũ"]);
    expect(page2.items[0].myShare).toBe(30_000);

    const filtered = await listBills(owner, g3, { page: 1, pageSize: 20, from: "2026-02-01", to: "2026-02-28" });
    expect(filtered.items.map((i) => i.title)).toEqual(["Mới"]);
  });
});
