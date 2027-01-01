import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { todayInVietnam } from "@/lib/dates";
import { prisma } from "@/server/db";
import { generateInviteCode } from "@/server/groups/invite-code";
import { getBalances } from "@/server/services/balance.service";
import { createBill } from "@/server/services/bill.service";
import { getGroup, joinByInvite, listMyGroups } from "@/server/services/group.service";
import { deleteGroup, leaveGroup, removeMember, transferOwnership } from "@/server/services/membership.service";
import { createPayment } from "@/server/services/payment.service";

const tag = `mt${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const userIds: string[] = [];
const groupIds: string[] = [];
const code = async (p: Promise<unknown>) => p.then(() => "OK", (e: { code?: string }) => e.code ?? "?");
const msg = async (p: Promise<unknown>) => p.then(() => "", (e: { message?: string }) => e.message ?? "");

async function mkUser(name: string) {
  const u = await prisma.user.create({ data: { email: `${tag}-${name.toLowerCase()}@example.com`, name, passwordHash: "x" } });
  userIds.push(u.id);
  return u.id;
}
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
  return { gid: g.id, inviteCode: g.inviteCode };
}
/** `debtor` nợ `creditor` số tiền `amount` (bill EXACT do creditor trả). */
const owe = (gid: string, creditor: string, debtor: string, amount: number) =>
  createBill(creditor, gid, {
    title: "Nợ",
    description: null,
    occurredAt: todayInVietnam(),
    totalAmount: amount,
    payerId: creditor,
    splitType: "EXACT",
    participants: [{ userId: debtor, amount }],
  });
const roles = async (gid: string) => Object.fromEntries((await prisma.groupMember.findMany({ where: { groupId: gid } })).map((m) => [m.userId, m.role + (m.leftAt ? "(left)" : "")]));

let O: string, M: string, N: string, outsider: string;
beforeAll(async () => {
  [O, M, N, outsider] = await Promise.all(["O", "M", "N", "out"].map(mkUser));
});
afterAll(async () => {
  await prisma.payment.deleteMany({ where: { groupId: { in: groupIds } } });
  await prisma.bill.deleteMany({ where: { groupId: { in: groupIds } } });
  await prisma.groupMember.deleteMany({ where: { groupId: { in: groupIds } } });
  await prisma.group.deleteMany({ where: { id: { in: groupIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.$disconnect();
});

describe("rời nhóm", () => {
  it("còn nợ thì 409 nói rõ số tiền; trả hết thì rời được; rồi nhóm là 404 với họ", async () => {
    const { gid } = await mkGroup([O, M, N]);
    await owe(gid, O, M, 50000);
    const m = await msg(leaveGroup(M, gid));
    expect(await code(leaveGroup(M, gid))).toBe("BALANCE_NOT_ZERO");
    expect(m).toContain("50.000");
    expect(m).toContain("Bạn đang nợ");
    expect(await code(leaveGroup(O, gid))).toBe("OWNER_MUST_TRANSFER"); // O là trưởng nhóm (và cũng đang được nợ)
    await createPayment(M, gid, { fromUserId: M, toUserId: O, amount: 50000, note: null });
    await leaveGroup(M, gid);
    expect(await code(getGroup(M, gid))).toBe("NOT_FOUND");
    expect((await listMyGroups(M)).some((g) => g.id === gid)).toBe(false);
    expect((await getBalances(O, gid)).members.find((x) => x.userId === M)).toMatchObject({ isActive: false, net: 0 });
  });

  it("được nợ cũng không rời được (số dư khác 0 theo cả hai chiều)", async () => {
    const { gid } = await mkGroup([O, M]);
    await owe(gid, M, O, 1000);
    const m = await msg(leaveGroup(M, gid));
    expect(m).toContain("Nhóm đang nợ bạn");
  });

  it("trưởng nhóm đứng một mình: từ chối và gợi ý xóa nhóm", async () => {
    const { gid } = await mkGroup([O]);
    expect(await code(leaveGroup(O, gid))).toBe("OWNER_MUST_TRANSFER");
    expect(await msg(leaveGroup(O, gid))).toContain("xóa nhóm");
  });

  it("vào lại bằng mã mời: kích hoạt lại với vai trò thành viên (BR13)", async () => {
    const { gid, inviteCode } = await mkGroup([O, M]);
    await leaveGroup(M, gid);
    await joinByInvite(M, inviteCode);
    expect((await roles(gid))[M]).toBe("MEMBER");
  });
});

describe("xóa thành viên", () => {
  it("chỉ trưởng nhóm (403); không xóa chính mình (422); còn nợ 409; hết nợ thì xóa được", async () => {
    const { gid } = await mkGroup([O, M, N]);
    await owe(gid, O, M, 20000);
    expect(await code(removeMember(N, gid, M))).toBe("FORBIDDEN");
    expect(await code(removeMember(O, gid, O))).toBe("CANNOT_REMOVE_OWNER");
    expect(await code(removeMember(O, gid, M))).toBe("BALANCE_NOT_ZERO");
    expect(await code(removeMember(O, gid, outsider))).toBe("NOT_FOUND");
    await removeMember(O, gid, N); // N không dính gì
    expect((await roles(gid))[N]).toBe("MEMBER(left)");
    expect(await code(removeMember(outsider, gid, M))).toBe("NOT_FOUND");
  });
});

describe("chuyển quyền", () => {
  it("sau khi chuyển vẫn đúng một trưởng nhóm; trưởng nhóm cũ thành thành viên và rời được", async () => {
    const { gid } = await mkGroup([O, M, N]);
    expect(await code(transferOwnership(M, gid, N))).toBe("FORBIDDEN");
    expect(await code(transferOwnership(O, gid, O))).toBe("NOT_ACTIVE_MEMBER");
    expect(await code(transferOwnership(O, gid, outsider))).toBe("NOT_ACTIVE_MEMBER");
    await transferOwnership(O, gid, M);
    const r = await roles(gid);
    expect(r[M]).toBe("OWNER");
    expect(r[O]).toBe("MEMBER");
    expect(Object.values(r).filter((x) => x === "OWNER")).toHaveLength(1);
    await leaveGroup(O, gid); // không còn là trưởng nhóm, số dư 0
    expect((await roles(gid))[O]).toBe("MEMBER(left)");
  });
});

describe("xóa nhóm", () => {
  it("thành viên thường 403; còn nợ 409; hết nợ thì xóa mềm, nhóm là 404 với mọi người, mã mời ngừng dùng", async () => {
    const { gid, inviteCode } = await mkGroup([O, M]);
    await owe(gid, O, M, 9000);
    expect(await code(deleteGroup(M, gid))).toBe("FORBIDDEN");
    expect(await code(deleteGroup(O, gid))).toBe("BALANCE_NOT_ZERO");
    await createPayment(O, gid, { fromUserId: M, toUserId: O, amount: 9000, note: null });
    await deleteGroup(O, gid);
    expect(await code(getGroup(O, gid))).toBe("NOT_FOUND");
    expect(await code(getGroup(M, gid))).toBe("NOT_FOUND");
    expect(await code(joinByInvite(outsider, inviteCode))).toBe("NOT_FOUND");
    expect((await listMyGroups(O)).some((g) => g.id === gid)).toBe(false);
    expect((await prisma.group.findUniqueOrThrow({ where: { id: gid } })).deletedAt).not.toBeNull(); // xóa mềm: dữ liệu còn
    expect(await code(createBill(O, gid, { title: "x", description: null, occurredAt: todayInVietnam(), totalAmount: 1000, payerId: O, splitType: "EQUAL", participants: [{ userId: O }] }))).toBe("NOT_FOUND");
  });
});
