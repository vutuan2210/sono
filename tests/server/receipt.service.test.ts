import { existsSync, readdirSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { todayInVietnam } from "@/lib/dates";
import { prisma } from "@/server/db";
import { generateInviteCode } from "@/server/groups/invite-code";
import { createBill, deleteBill } from "@/server/services/bill.service";
import { deleteReceipt, getReceipt, setReceipt } from "@/server/services/receipt.service";

/** Test chạy trên DB thật và một thư mục ảnh tạm (UPLOAD_DIR trỏ vào thư mục tạm, xóa khi xong). */
const tag = `rc${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const userIds: string[] = [];
const groupIds: string[] = [];
let dir = "";
const files = () => (existsSync(path.join(dir, "receipts")) ? readdirSync(path.join(dir, "receipts")) : []);

const png = (color: string) => sharp({ create: { width: 120, height: 80, channels: 3, background: color } }).png().toBuffer();
const code = async (p: Promise<unknown>) => p.then(() => "OK", (e: { code?: string }) => e.code ?? "?");

let owner: string, creator: string, other: string, outsider: string, gid: string, billId: string;

async function mkUser(name: string) {
  const u = await prisma.user.create({ data: { email: `${tag}-${name}@example.com`, name, passwordHash: "x" } });
  userIds.push(u.id);
  return u.id;
}

beforeAll(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "receipts-"));
  process.env.UPLOAD_DIR = dir;
  [owner, creator, other, outsider] = await Promise.all(["owner", "creator", "other", "outsider"].map(mkUser));
  const g = await prisma.group.create({
    data: {
      name: `${tag} group`,
      inviteCode: generateInviteCode(),
      createdById: owner,
      members: { create: [owner, creator, other].map((userId, i) => ({ userId, role: i === 0 ? ("OWNER" as const) : ("MEMBER" as const) })) },
    },
  });
  gid = g.id;
  groupIds.push(gid);
  const bill = await createBill(creator, gid, {
    title: "Lẩu",
    description: null,
    occurredAt: todayInVietnam(),
    totalAmount: 300000,
    payerId: creator,
    splitType: "EQUAL",
    participants: [owner, creator, other].map((userId) => ({ userId })),
  });
  billId = bill.id;
});

afterAll(async () => {
  await prisma.bill.deleteMany({ where: { groupId: { in: groupIds } } });
  await prisma.groupMember.deleteMany({ where: { groupId: { in: groupIds } } });
  await prisma.group.deleteMany({ where: { id: { in: groupIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.$disconnect();
  await rm(dir, { recursive: true, force: true });
});

describe("receipt.service", () => {
  it("chưa có ảnh thì xem là 404", async () => {
    expect(await code(getReceipt(creator, billId))).toBe("NOT_FOUND");
  });

  it("người tạo tải ảnh lên, mọi thành viên xem được, ảnh lưu là WebP", async () => {
    const res = await setReceipt(creator, billId, await png("#c81e1e"));
    expect(res.receiptUrl).toBe(`/api/bills/${billId}/receipt`);
    expect(files()).toHaveLength(1);
    for (const u of [creator, owner, other]) {
      const { data } = await getReceipt(u, billId);
      expect((await sharp(data).metadata()).format).toBe("webp");
    }
    const bill = await prisma.bill.findUniqueOrThrow({ where: { id: billId } });
    expect(bill.receiptPath).toMatch(/^[0-9a-f-]{36}\.webp$/);
    expect(bill.version).toBe(0); // ảnh không làm đổi version của bill
  });

  it("người ngoài nhóm: 404 cho cả xem, tải lên, xóa (không lộ bill có tồn tại)", async () => {
    expect(await code(getReceipt(outsider, billId))).toBe("NOT_FOUND");
    expect(await code(setReceipt(outsider, billId, await png("#000")))).toBe("NOT_FOUND");
    expect(await code(deleteReceipt(outsider, billId))).toBe("NOT_FOUND");
  });

  it("thành viên thường không phải người tạo: xem được, nhưng tải lên và xóa bị 403", async () => {
    expect(await code(getReceipt(other, billId))).toBe("OK");
    expect(await code(setReceipt(other, billId, await png("#000")))).toBe("FORBIDDEN");
    expect(await code(deleteReceipt(other, billId))).toBe("FORBIDDEN");
    expect(files()).toHaveLength(1); // lần bị từ chối không để lại file mồ côi
  });

  it("thay ảnh: file cũ bị xóa khỏi ổ đĩa, chỉ còn một file", async () => {
    const before = files()[0];
    await setReceipt(owner, billId, await png("#1e1ec8")); // trưởng nhóm cũng đổi được
    expect(files()).toHaveLength(1);
    expect(files()[0]).not.toBe(before);
  });

  it("file không hợp lệ bị từ chối và không để lại file", async () => {
    const n = files().length;
    expect(await code(setReceipt(creator, billId, new TextEncoder().encode("<svg/>")))).toBe("UNSUPPORTED_TYPE");
    expect(await code(setReceipt(creator, billId, new Uint8Array(5 * 1024 * 1024 + 1)))).toBe("FILE_TOO_LARGE");
    expect(files()).toHaveLength(n);
  });

  it("tên file trong DB bị sửa thành đường dẫn lạ (../) thì không đọc được, trả 404", async () => {
    const good = (await prisma.bill.findUniqueOrThrow({ where: { id: billId } })).receiptPath;
    await prisma.bill.update({ where: { id: billId }, data: { receiptPath: "../../../.env" } });
    expect(await code(getReceipt(creator, billId))).toBe("NOT_FOUND");
    await prisma.bill.update({ where: { id: billId }, data: { receiptPath: good } });
  });

  it("xóa ảnh: DB về null, file mất; xóa lần nữa vẫn không lỗi", async () => {
    await deleteReceipt(creator, billId);
    expect(files()).toHaveLength(0);
    expect((await prisma.bill.findUniqueOrThrow({ where: { id: billId } })).receiptPath).toBeNull();
    expect(await code(deleteReceipt(creator, billId))).toBe("OK");
    expect(await code(getReceipt(creator, billId))).toBe("NOT_FOUND");
  });

  it("bill đã xóa mềm thì mọi thao tác ảnh đều 404", async () => {
    await setReceipt(creator, billId, await png("#222"));
    await deleteBill(creator, billId);
    expect(await code(getReceipt(creator, billId))).toBe("NOT_FOUND");
    expect(await code(setReceipt(creator, billId, await png("#333")))).toBe("NOT_FOUND");
  });
});
