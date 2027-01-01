import "server-only";
import type { GroupMember, Prisma } from "@prisma/client";
import { pairwiseForBill } from "@/domain/settle";
import { splitEqual, splitExact, splitPercent } from "@/domain/split";
import { dateToYmd, ymdToDate } from "@/lib/dates";
import { percentToBp, type BillInput, type ListBillsQuery, type UpdateBillInput } from "@/schemas/bill";
import { prisma } from "../db";
import { lockGroup, requireMember } from "./access";
import { AppError, forbidden, fromDomainError, notFound } from "./errors";

/** Các trường tiền. Bill có người đã rời nhóm thì KHÔNG được đổi những trường này (BR8). */
const MONEY_FIELDS = ["totalAmount", "payerId", "splitType", "participants"] as const;

const BILL_INCLUDE = {
  payer: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true } },
  shares: { include: { user: { select: { name: true } } }, orderBy: { userId: "asc" } },
} satisfies Prisma.BillInclude;
type BillRow = Prisma.BillGetPayload<{ include: typeof BILL_INCLUDE }>;

interface ShareRow {
  userId: string;
  amount: number;
  percentBp: number | null;
}

/**
 * Tính phần chia của từng người bằng hàm thuần ở `domain/`. Lỗi của domain (tổng lệch, % khác 100...) được đổi thành 422.
 * Chỉ bill chia theo % mới lưu `percentBp` (phần trăm người dùng đã nhập); hai kiểu còn lại lưu null.
 */
export function computeShares(input: BillInput): ShareRow[] {
  try {
    switch (input.splitType) {
      case "EQUAL":
        return splitEqual(
          input.totalAmount,
          input.participants.map((p) => p.userId),
          input.payerId,
        ).map((s) => ({ ...s, percentBp: null }));
      case "EXACT":
        return splitExact(
          input.totalAmount,
          input.participants.map((p) => ({ userId: p.userId, amount: p.amount })),
        ).map((s) => ({ ...s, percentBp: null }));
      case "PERCENT": {
        const inputs = input.participants.map((p) => ({ userId: p.userId, bp: percentToBp(p.percent) }));
        const bpOf = new Map(inputs.map((i) => [i.userId, i.bp]));
        return splitPercent(input.totalAmount, inputs, input.payerId).map((s) => ({ ...s, percentBp: bpOf.get(s.userId) ?? null }));
      }
    }
  } catch (err) {
    throw fromDomainError(err);
  }
}

/**
 * Người trả và mọi người tham gia phải ĐANG ở nhóm. Dùng `findMany` một lần (không gọi `requireMember` từng người,
 * vì hàm đó trả 404 còn ở đây cần 422 kèm tên ô lỗi để form tô đỏ đúng dòng).
 */
async function assertActiveMembers(tx: Prisma.TransactionClient, groupId: string, input: BillInput): Promise<void> {
  const ids = [...new Set([input.payerId, ...input.participants.map((p) => p.userId)])];
  const active = await tx.groupMember.findMany({ where: { groupId, userId: { in: ids }, leftAt: null }, select: { userId: true } });
  const ok = new Set(active.map((m) => m.userId));
  if (!ok.has(input.payerId)) {
    throw new AppError("NOT_ACTIVE_MEMBER", "Người trả tiền không còn trong nhóm.", { payerId: "Người này không còn trong nhóm." });
  }
  const idx = input.participants.findIndex((p) => !ok.has(p.userId));
  if (idx >= 0) {
    throw new AppError("NOT_ACTIVE_MEMBER", "Có người tham gia không còn trong nhóm.", {
      [`participants.${idx}.userId`]: "Người này không còn trong nhóm.",
    });
  }
}

/** Những người có liên quan tới bill (người trả và người chịu phần) mà đã rời nhóm. Khác rỗng nghĩa là bill bị khóa tiền (BR8). */
async function departedMembers(db: Prisma.TransactionClient, bill: Pick<BillRow, "groupId" | "payerId" | "shares">): Promise<string[]> {
  const ids = [...new Set([bill.payerId, ...bill.shares.map((s) => s.userId)])];
  const gone = await db.groupMember.findMany({ where: { groupId: bill.groupId, userId: { in: ids }, leftAt: { not: null } }, select: { userId: true } });
  return gone.map((m) => m.userId);
}

/** Người tạo bill hoặc trưởng nhóm mới được sửa, xóa (quyền "C/O" trong api-specification §2.3). */
export const canModify = (member: Pick<GroupMember, "role">, bill: Pick<BillRow, "createdById">, userId: string) =>
  member.role === "OWNER" || bill.createdById === userId;

function toDetail(bill: BillRow, canEdit: boolean, departed: string[]) {
  const locked = departed.length > 0;
  return {
    id: bill.id,
    groupId: bill.groupId,
    title: bill.title,
    description: bill.description,
    totalAmount: bill.totalAmount,
    occurredAt: dateToYmd(bill.occurredAt),
    splitType: bill.splitType,
    payer: bill.payer,
    createdBy: bill.createdBy,
    createdAt: bill.createdAt.toISOString(),
    updatedAt: bill.updatedAt.toISOString(),
    hasReceipt: bill.receiptPath !== null,
    version: bill.version,
    shares: bill.shares.map((s) => ({
      userId: s.userId,
      name: s.user.name,
      amount: s.amount,
      ...(s.percentBp === null ? {} : { percent: s.percentBp / 100 }),
    })),
    // Nợ theo cặp trong phạm vi bill này: mỗi người chịu phần (trừ người trả) nợ người trả đúng phần của mình.
    owesPayer: pairwiseForBill({ payerId: bill.payerId, shares: bill.shares }).map((t) => ({
      fromUserId: t.from,
      toUserId: t.to,
      amount: t.amount,
    })),
    canEdit,
    ...(locked ? { lockedFields: [...MONEY_FIELDS] } : {}),
  };
}
export type BillDetail = ReturnType<typeof toDetail>;

/** Tạo bill: thành viên nào đang ở nhóm cũng tạo được. `createdById` chỉ lấy từ phiên đăng nhập, không nhận từ client. */
export async function createBill(userId: string, groupId: string, input: BillInput): Promise<BillDetail> {
  await requireMember(userId, groupId); // người ngoài bị chặn trước khi chạm vào khóa nhóm
  return prisma.$transaction(async (tx) => {
    await lockGroup(tx, groupId);
    const member = await requireMember(userId, groupId, tx);
    const shares = computeShares(input);
    await assertActiveMembers(tx, groupId, input);
    const bill = await tx.bill.create({
      data: {
        groupId,
        title: input.title,
        description: input.description,
        totalAmount: input.totalAmount,
        payerId: input.payerId,
        splitType: input.splitType,
        occurredAt: ymdToDate(input.occurredAt),
        createdById: userId,
        shares: { create: shares },
      },
      include: BILL_INCLUDE,
    });
    return toDetail(bill, canModify(member, bill, userId), []);
  });
}

/** Xem một bill. Bill đã xóa, không tồn tại, hay nhóm của người khác đều cho cùng kết quả 404. */
export async function getBill(userId: string, billId: string): Promise<BillDetail> {
  const bill = await prisma.bill.findFirst({ where: { id: billId, deletedAt: null }, include: BILL_INCLUDE });
  if (!bill) throw notFound();
  const member = await requireMember(userId, bill.groupId);
  return toDetail(bill, canModify(member, bill, userId), await departedMembers(prisma, bill));
}

/**
 * Sửa bill (PUT, thay toàn bộ). Thứ tự kiểm, mã lỗi đầu tiên gặp được trả về:
 * 404 (không thấy, hoặc không phải thành viên) → 403 (không phải người tạo hay trưởng nhóm) → 409 đã xóa →
 * 409 version cũ → 409 bill bị khóa → 422 dữ liệu sai.
 * Toàn bộ chạy trong một transaction, bắt đầu bằng khóa nhóm, nên hai người sửa cùng lúc sẽ xếp hàng.
 */
export async function updateBill(userId: string, billId: string, input: UpdateBillInput): Promise<BillDetail> {
  const head = await prisma.bill.findUnique({ where: { id: billId }, select: { groupId: true } });
  if (!head) throw notFound();
  await requireMember(userId, head.groupId);

  return prisma.$transaction(async (tx) => {
    await lockGroup(tx, head.groupId);
    const member = await requireMember(userId, head.groupId, tx);
    const bill = await tx.bill.findUnique({ where: { id: billId }, include: BILL_INCLUDE });
    if (!bill) throw notFound();
    if (!canModify(member, bill, userId)) throw forbidden("Chỉ người tạo bill hoặc trưởng nhóm mới sửa được.");
    if (bill.deletedAt) throw new AppError("ALREADY_DELETED", "Bill này đã bị xóa.");
    if (bill.version !== input.version) {
      throw new AppError("STALE_VERSION", "Bill vừa được người khác sửa. Hãy tải lại trang rồi sửa tiếp.");
    }

    const shares = computeShares(input);
    const departed = await departedMembers(tx, bill);
    const meta = { title: input.title, description: input.description, occurredAt: ymdToDate(input.occurredAt) };

    if (departed.length > 0) {
      // BR8: có người đã rời thì chỉ cho đổi tên, ghi chú, ngày. So với dữ liệu đã lưu, có đổi tiền thì từ chối.
      const sameShares =
        shares.length === bill.shares.length &&
        shares.every((s) => bill.shares.some((o) => o.userId === s.userId && o.amount === s.amount && o.percentBp === s.percentBp));
      if (bill.totalAmount !== input.totalAmount || bill.payerId !== input.payerId || bill.splitType !== input.splitType || !sameShares) {
        throw new AppError(
          "BILL_LOCKED_INACTIVE_MEMBER",
          "Bill này có người đã rời nhóm nên chỉ sửa được tên, ghi chú và ngày. Muốn đổi số tiền hay cách chia, hãy tạo bill mới.",
        );
      }
      await bumpVersion(tx, billId, input.version, meta);
    } else {
      await assertActiveMembers(tx, head.groupId, input);
      await bumpVersion(tx, billId, input.version, {
        ...meta,
        totalAmount: input.totalAmount,
        payerId: input.payerId,
        splitType: input.splitType,
      });
      await tx.billShare.deleteMany({ where: { billId } });
      await tx.billShare.createMany({ data: shares.map((s) => ({ billId, ...s })) });
    }

    const fresh = await tx.bill.findUniqueOrThrow({ where: { id: billId }, include: BILL_INCLUDE });
    return toDetail(fresh, true, departed);
  });
}

/** Ghi các trường của bill và tăng version, có điều kiện `version` khớp. Không khớp (count = 0) là 409. */
async function bumpVersion(tx: Prisma.TransactionClient, billId: string, version: number, data: Prisma.BillUncheckedUpdateManyInput): Promise<void> {
  const { count } = await tx.bill.updateMany({ where: { id: billId, version, deletedAt: null }, data: { ...data, version: { increment: 1 } } });
  if (count === 0) throw new AppError("STALE_VERSION", "Bill vừa được người khác sửa. Hãy tải lại trang rồi sửa tiếp.");
}

/** Xóa mềm bill (đặt `deletedAt`). Bill có người đã rời thì không xóa được, vì xóa sẽ đổi số dư của người đã ra khỏi nhóm. */
export async function deleteBill(userId: string, billId: string): Promise<void> {
  const head = await prisma.bill.findUnique({ where: { id: billId }, select: { groupId: true } });
  if (!head) throw notFound();
  await requireMember(userId, head.groupId);

  await prisma.$transaction(async (tx) => {
    await lockGroup(tx, head.groupId);
    const member = await requireMember(userId, head.groupId, tx);
    const bill = await tx.bill.findUnique({ where: { id: billId }, include: BILL_INCLUDE });
    if (!bill) throw notFound();
    if (!canModify(member, bill, userId)) throw forbidden("Chỉ người tạo bill hoặc trưởng nhóm mới xóa được.");
    if (bill.deletedAt) throw new AppError("ALREADY_DELETED", "Bill này đã bị xóa.");
    if ((await departedMembers(tx, bill)).length > 0) {
      throw new AppError("BILL_LOCKED_INACTIVE_MEMBER", "Bill này có người đã rời nhóm nên không xóa được.");
    }
    await tx.bill.update({ where: { id: billId }, data: { deletedAt: new Date(), version: { increment: 1 } } });
  });
}

/** Danh sách bill của nhóm, mới nhất trước, có phân trang và lọc theo ngày. Không có bill đã xóa. */
export async function listBills(userId: string, groupId: string, q: ListBillsQuery) {
  await requireMember(userId, groupId);
  const where: Prisma.BillWhereInput = {
    groupId,
    deletedAt: null,
    ...(q.from || q.to ? { occurredAt: { ...(q.from ? { gte: ymdToDate(q.from) } : {}), ...(q.to ? { lte: ymdToDate(q.to) } : {}) } } : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.bill.count({ where }),
    prisma.bill.findMany({
      where,
      orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
      select: {
        id: true,
        title: true,
        totalAmount: true,
        occurredAt: true,
        splitType: true,
        receiptPath: true,
        payer: { select: { id: true, name: true } },
        shares: { where: { userId }, select: { amount: true } },
      },
    }),
  ]);
  return {
    items: rows.map((b) => ({
      id: b.id,
      title: b.title,
      totalAmount: b.totalAmount,
      occurredAt: dateToYmd(b.occurredAt),
      payer: b.payer,
      splitType: b.splitType,
      myShare: b.shares[0]?.amount ?? null, // null: bạn không tham gia bill này
      hasReceipt: b.receiptPath !== null,
    })),
    page: q.page,
    pageSize: q.pageSize,
    total,
  };
}
