import "server-only";
import type { Prisma } from "@prisma/client";
import { computeNet } from "@/domain/balance";
import { simplifyDebts } from "@/domain/settle";
import { prisma } from "../db";
import { requireMember } from "./access";
import { fromDomainError } from "./errors";

/** Dữ liệu thô của nhóm: chỉ bill và thanh toán CHƯA xóa, mọi người (kể cả người đã rời). */
async function loadLedger(db: Prisma.TransactionClient, groupId: string, excludePaymentId?: string) {
  const [bills, payments] = await Promise.all([
    db.bill.findMany({
      where: { groupId, deletedAt: null },
      select: { payerId: true, totalAmount: true, shares: { select: { userId: true, amount: true } } },
    }),
    db.payment.findMany({
      where: { groupId, deletedAt: null, ...(excludePaymentId ? { id: { not: excludePaymentId } } : {}) },
      select: { fromUserId: true, toUserId: true, amount: true },
    }),
  ]);
  return { bills, payments };
}

/**
 * Số dư ròng của MỌI người từng có liên quan trong nhóm (kể cả người đã rời). Hàm lõi dùng chung cho:
 * sổ nợ, cảnh báo trả dư, và kiểm "số dư = 0" khi rời nhóm, xóa thành viên, xóa nhóm.
 * Truyền `tx` khi đang trong transaction đã khóa nhóm, để số đọc ra không bị bill mới chen vào.
 * `excludePaymentId`: bỏ một thanh toán ra khỏi phép tính (dùng khi sửa, để tính "số dư trước khi có khoản này").
 * Tổng số dư khác 0 nghĩa là dữ liệu hỏng: `computeNet` ném BALANCE_MISMATCH và ta trả 500, không che giấu.
 */
export async function groupNet(db: Prisma.TransactionClient, groupId: string, excludePaymentId?: string): Promise<Map<string, number>> {
  const { bills, payments } = await loadLedger(db, groupId, excludePaymentId);
  try {
    return computeNet(bills, payments);
  } catch (err) {
    throw fromDomainError(err);
  }
}

/** Sổ nợ của nhóm: số dư từng người, gợi ý "để cả nhóm hết nợ" (tham lam, Q7), và phần riêng của người xem. */
export async function getBalances(userId: string, groupId: string) {
  await requireMember(userId, groupId);
  const [{ bills, payments }, members] = await Promise.all([
    loadLedger(prisma, groupId),
    prisma.groupMember.findMany({
      where: { groupId },
      orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
      select: { userId: true, leftAt: true, user: { select: { name: true } } },
    }),
  ]);

  let net: Map<string, number>;
  try {
    net = computeNet(bills, payments);
  } catch (err) {
    throw fromDomainError(err);
  }

  // Bốn con số đằng sau `net`, để người dùng thấy số dư từ đâu ra: net = paid - consumed + sent - received.
  const sums = new Map<string, { paid: number; consumed: number; sent: number; received: number }>();
  const of = (id: string) => sums.get(id) ?? sums.set(id, { paid: 0, consumed: 0, sent: 0, received: 0 }).get(id)!;
  for (const b of bills) {
    of(b.payerId).paid += b.totalAmount;
    for (const s of b.shares) of(s.userId).consumed += s.amount;
  }
  for (const p of payments) {
    of(p.fromUserId).sent += p.amount;
    of(p.toUserId).received += p.amount;
  }

  const transfers = simplifyDebts(net).map((t) => ({ fromUserId: t.from, toUserId: t.to, amount: t.amount }));
  const names = new Map(members.map((m) => [m.userId, m.user.name]));
  const mine = net.get(userId) ?? 0;
  return {
    members: members.map((m) => ({
      userId: m.userId,
      name: m.user.name,
      isActive: m.leftAt === null,
      ...of(m.userId),
      net: net.get(m.userId) ?? 0,
    })),
    transfers,
    totalSpent: bills.reduce((s, b) => s + b.totalAmount, 0),
    me: {
      net: mine,
      owes: transfers.filter((t) => t.fromUserId === userId).map((t) => ({ userId: t.toUserId, name: names.get(t.toUserId) ?? "", amount: t.amount })),
      owedBy: transfers.filter((t) => t.toUserId === userId).map((t) => ({ userId: t.fromUserId, name: names.get(t.fromUserId) ?? "", amount: t.amount })),
    },
  };
}
export type Balances = Awaited<ReturnType<typeof getBalances>>;
