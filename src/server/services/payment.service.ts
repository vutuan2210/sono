import "server-only";
import type { GroupMember, Prisma } from "@prisma/client";
import { dateToYmd, todayInVietnam, ymdToDate } from "@/lib/dates";
import type { ListPaymentsQuery, PaymentInput, UpdatePaymentInput } from "@/schemas/payment";
import { prisma } from "../db";
import { lockGroup, requireMember } from "./access";
import { groupNet } from "./balance.service";
import { AppError, forbidden, notFound } from "./errors";

const INCLUDE = {
  from: { select: { id: true, name: true } },
  to: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true } },
} satisfies Prisma.PaymentInclude;
type Row = Prisma.PaymentGetPayload<{ include: typeof INCLUDE }>;

export interface Warning {
  code: "OVERPAYMENT";
  message: string;
}

/** Q8: chỉ người chuyển, người nhận hoặc trưởng nhóm được TẠO một khoản (và được ĐỔI cặp người của nó). */
const canRecord = (member: Pick<GroupMember, "role">, userId: string, from: string, to: string) => member.role === "OWNER" || from === userId || to === userId;
/** Sửa: người tạo hoặc trưởng nhóm. */
const canEditPayment = (member: Pick<GroupMember, "role">, p: Pick<Row, "createdById">, userId: string) => member.role === "OWNER" || p.createdById === userId;
/** Xóa: như sửa, cộng thêm người nhận (ghi nhầm thì người nhận xóa được, Q8). */
const canDeletePayment = (member: Pick<GroupMember, "role">, p: Pick<Row, "createdById" | "toUserId">, userId: string) =>
  canEditPayment(member, p, userId) || p.toUserId === userId;

const LOCKED = ["amount", "fromUserId", "toUserId"] as const;

async function departed(db: Prisma.TransactionClient, groupId: string, ids: string[]): Promise<string[]> {
  const gone = await db.groupMember.findMany({ where: { groupId, userId: { in: ids }, leftAt: { not: null } }, select: { userId: true } });
  return gone.map((m) => m.userId);
}

function toDetail(p: Row, member: Pick<GroupMember, "role">, userId: string, locked: boolean) {
  return {
    id: p.id,
    groupId: p.groupId,
    from: p.from,
    to: p.to,
    amount: p.amount,
    note: p.note,
    paidAt: dateToYmd(p.paidAt),
    createdBy: p.createdBy,
    createdAt: p.createdAt.toISOString(),
    version: p.version,
    canEdit: canEditPayment(member, p, userId),
    // Bị khóa (có người đã rời) thì không xóa được, nên không hiện nút.
    canDelete: !locked && canDeletePayment(member, p, userId),
    ...(locked ? { lockedFields: [...LOCKED] } : {}),
  };
}
export type PaymentDetail = ReturnType<typeof toDetail>;

/** Hai người phải khác nhau và cùng ĐANG ở nhóm. Trả 422 kèm tên ô để form tô đỏ đúng chỗ. */
async function assertPair(tx: Prisma.TransactionClient, groupId: string, from: string, to: string): Promise<void> {
  if (from === to) throw new AppError("SELF_PAYMENT", "Người chuyển và người nhận phải khác nhau.", { toUserId: "Hãy chọn người khác." });
  const active = await tx.groupMember.findMany({ where: { groupId, userId: { in: [from, to] }, leftAt: null }, select: { userId: true } });
  const ok = new Set(active.map((m) => m.userId));
  if (!ok.has(from)) throw new AppError("NOT_ACTIVE_MEMBER", "Người chuyển không còn trong nhóm.", { fromUserId: "Người này không còn trong nhóm." });
  if (!ok.has(to)) throw new AppError("NOT_ACTIVE_MEMBER", "Người nhận không còn trong nhóm.", { toUserId: "Người này không còn trong nhóm." });
}

/**
 * Cảnh báo trả dư (Q6): người chuyển đang nợ `owed` mà chuyển `amount` > `owed`. Vẫn ghi, chỉ báo.
 * "Đang nợ" tính TRƯỚC khoản này (`excludePaymentId` bỏ chính khoản đang sửa ra, nếu không sửa sẽ báo nhầm).
 */
async function overpaymentWarnings(tx: Prisma.TransactionClient, groupId: string, from: string, amount: number, excludePaymentId?: string): Promise<Warning[]> {
  const net = (await groupNet(tx, groupId, excludePaymentId)).get(from) ?? 0;
  const owed = Math.max(0, -net);
  if (amount <= owed) return [];
  return [{ code: "OVERPAYMENT", message: owed === 0 ? "Người chuyển đang không nợ ai, khoản này sẽ làm chiều nợ đảo lại." : `Người chuyển đang nợ ${owed.toLocaleString("vi-VN")} ₫, khoản này nhiều hơn số đó; phần dư sẽ thành khoản nợ ngược lại.` }];
}

/**
 * Trả dư (Q6, sửa ngày 2027-01-01): vẫn cho phép, nhưng người dùng phải xác nhận. Chưa có `confirmOverpayment`
 * thì ném 409 và KHÔNG ghi gì (việc ném nằm trước mọi lệnh ghi, trong lúc đang giữ khóa nhóm, nên số "đang nợ"
 * dùng để hỏi và số dùng để ghi là một).
 */
function requireOverpaymentConfirmed(warnings: Warning[], confirmed: boolean | undefined): void {
  if (warnings.length > 0 && !confirmed) throw new AppError("OVERPAYMENT_NOT_CONFIRMED", warnings[0].message);
}

/** Ghi một khoản thanh toán. Thứ tự lỗi: 404 (không trong nhóm) → 403 (Q8) → 422. */
export async function createPayment(userId: string, groupId: string, input: PaymentInput): Promise<{ payment: PaymentDetail; warnings: Warning[] }> {
  await requireMember(userId, groupId);
  return prisma.$transaction(async (tx) => {
    await lockGroup(tx, groupId);
    const member = await requireMember(userId, groupId, tx);
    if (!canRecord(member, userId, input.fromUserId, input.toUserId)) {
      throw forbidden("Chỉ người chuyển, người nhận hoặc trưởng nhóm mới ghi được khoản này.");
    }
    await assertPair(tx, groupId, input.fromUserId, input.toUserId);
    const warnings = await overpaymentWarnings(tx, groupId, input.fromUserId, input.amount);
    requireOverpaymentConfirmed(warnings, input.confirmOverpayment);
    const row = await tx.payment.create({
      data: {
        groupId,
        fromUserId: input.fromUserId,
        toUserId: input.toUserId,
        amount: input.amount,
        note: input.note,
        paidAt: ymdToDate(input.paidAt ?? todayInVietnam()),
        createdById: userId,
      },
      include: INCLUDE,
    });
    return { payment: toDetail(row, member, userId, false), warnings };
  });
}

export async function getPayment(userId: string, paymentId: string): Promise<PaymentDetail> {
  const row = await prisma.payment.findFirst({ where: { id: paymentId, deletedAt: null }, include: INCLUDE });
  if (!row) throw notFound();
  const member = await requireMember(userId, row.groupId);
  const locked = (await departed(prisma, row.groupId, [row.fromUserId, row.toUserId])).length > 0;
  return toDetail(row, member, userId, locked);
}

/**
 * Sửa khoản thanh toán (PUT, thay toàn bộ). Thứ tự: 404 → 403 → 409 đã xóa → 409 version cũ → 409 bị khóa → 422.
 * Người sửa phải thỏa Q8 với cặp người MỚI (nếu không, người tạo sửa được khoản thành của hai người khác).
 * Có người đã rời (BR8): chỉ đổi được ghi chú và ngày; đổi số tiền hay cặp người thì 409.
 */
export async function updatePayment(userId: string, paymentId: string, input: UpdatePaymentInput): Promise<{ payment: PaymentDetail; warnings: Warning[] }> {
  const head = await prisma.payment.findUnique({ where: { id: paymentId }, select: { groupId: true } });
  if (!head) throw notFound();
  await requireMember(userId, head.groupId);

  return prisma.$transaction(async (tx) => {
    await lockGroup(tx, head.groupId);
    const member = await requireMember(userId, head.groupId, tx);
    const p = await tx.payment.findUnique({ where: { id: paymentId } });
    if (!p) throw notFound();
    if (!canEditPayment(member, p, userId)) throw forbidden("Chỉ người tạo khoản này hoặc trưởng nhóm mới sửa được.");
    if (p.deletedAt) throw new AppError("ALREADY_DELETED", "Khoản thanh toán này đã bị xóa.");
    const stale = () => new AppError("STALE_VERSION", "Khoản này vừa được người khác sửa. Hãy tải lại trang rồi sửa tiếp.");
    if (p.version !== input.version) throw stale();

    const paidAt = ymdToDate(input.paidAt ?? dateToYmd(p.paidAt));
    const locked = (await departed(tx, head.groupId, [p.fromUserId, p.toUserId])).length > 0;
    let warnings: Warning[] = [];
    let data: Prisma.PaymentUncheckedUpdateManyInput;
    if (locked) {
      if (p.fromUserId !== input.fromUserId || p.toUserId !== input.toUserId || p.amount !== input.amount) {
        throw new AppError("PAYMENT_LOCKED_INACTIVE_MEMBER", "Khoản này có người đã rời nhóm nên chỉ sửa được ghi chú và ngày. Muốn đổi số tiền, hãy tạo khoản mới.");
      }
      data = { note: input.note, paidAt };
    } else {
      if (!canRecord(member, userId, input.fromUserId, input.toUserId)) {
        throw forbidden("Chỉ người chuyển, người nhận hoặc trưởng nhóm mới ghi được khoản này.");
      }
      await assertPair(tx, head.groupId, input.fromUserId, input.toUserId);
      warnings = await overpaymentWarnings(tx, head.groupId, input.fromUserId, input.amount, paymentId);
      requireOverpaymentConfirmed(warnings, input.confirmOverpayment);
      data = { fromUserId: input.fromUserId, toUserId: input.toUserId, amount: input.amount, note: input.note, paidAt };
    }
    const { count } = await tx.payment.updateMany({ where: { id: paymentId, version: input.version, deletedAt: null }, data: { ...data, version: { increment: 1 } } });
    if (count === 0) throw stale();
    const fresh = await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, include: INCLUDE });
    return { payment: toDetail(fresh, member, userId, locked), warnings };
  });
}

/** Xóa mềm. Người tạo, trưởng nhóm hoặc người nhận. Có người đã rời thì không xóa được (xóa sẽ đổi số dư của họ). */
export async function deletePayment(userId: string, paymentId: string): Promise<void> {
  const head = await prisma.payment.findUnique({ where: { id: paymentId }, select: { groupId: true } });
  if (!head) throw notFound();
  await requireMember(userId, head.groupId);

  await prisma.$transaction(async (tx) => {
    await lockGroup(tx, head.groupId);
    const member = await requireMember(userId, head.groupId, tx);
    const p = await tx.payment.findUnique({ where: { id: paymentId } });
    if (!p) throw notFound();
    if (!canDeletePayment(member, p, userId)) throw forbidden("Chỉ người tạo, người nhận hoặc trưởng nhóm mới xóa được.");
    if (p.deletedAt) throw new AppError("ALREADY_DELETED", "Khoản thanh toán này đã bị xóa.");
    if ((await departed(tx, head.groupId, [p.fromUserId, p.toUserId])).length > 0) {
      throw new AppError("PAYMENT_LOCKED_INACTIVE_MEMBER", "Khoản này có người đã rời nhóm nên không xóa được.");
    }
    await tx.payment.update({ where: { id: paymentId }, data: { deletedAt: new Date(), version: { increment: 1 } } });
  });
}

/** Lịch sử thanh toán của nhóm, mới nhất trước, có phân trang; lọc theo một người (chuyển hoặc nhận). */
export async function listPayments(userId: string, groupId: string, q: ListPaymentsQuery) {
  const member = await requireMember(userId, groupId);
  const where: Prisma.PaymentWhereInput = {
    groupId,
    deletedAt: null,
    ...(q.userId ? { OR: [{ fromUserId: q.userId }, { toUserId: q.userId }] } : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.payment.count({ where }),
    prisma.payment.findMany({ where, include: INCLUDE, orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }], skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
  ]);
  const gone = new Set(await departed(prisma, groupId, [...new Set(rows.flatMap((r) => [r.fromUserId, r.toUserId]))]));
  return {
    items: rows.map((r) => toDetail(r, member, userId, gone.has(r.fromUserId) || gone.has(r.toUserId))),
    page: q.page,
    pageSize: q.pageSize,
    total,
  };
}
