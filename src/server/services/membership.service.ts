import "server-only";
import { fmt } from "@/domain/money";
import { prisma } from "../db";
import { lockGroup, requireMember } from "./access";
import { groupNet } from "./balance.service";
import { AppError, forbidden, notFound } from "./errors";

/** Mô tả số dư bằng lời, để thông báo 409 nói rõ con số (không chỉ "số dư khác 0"). */
function describeNet(net: number, who: "self" | "other"): string {
  const amount = fmt(Math.abs(net));
  if (who === "self") return net < 0 ? `Bạn đang nợ ${amount}` : `Nhóm đang nợ bạn ${amount}`;
  return net < 0 ? `Người này đang nợ ${amount}` : `Nhóm đang nợ người này ${amount}`;
}

/**
 * Rời nhóm. Điều kiện: số dư của bạn = 0 (tính lại NGAY trong lúc đang giữ khóa nhóm, nên không bill hay khoản
 * thanh toán nào chen vào giữa lúc kiểm và lúc ghi) và bạn không phải trưởng nhóm.
 * Trưởng nhóm phải chuyển quyền hoặc xóa nhóm trước: nhóm luôn có đúng một trưởng nhóm.
 */
export async function leaveGroup(userId: string, groupId: string): Promise<void> {
  await requireMember(userId, groupId);
  await prisma.$transaction(async (tx) => {
    await lockGroup(tx, groupId);
    const member = await requireMember(userId, groupId, tx);
    if (member.role === "OWNER") {
      const others = await tx.groupMember.count({ where: { groupId, leftAt: null, userId: { not: userId } } });
      throw new AppError(
        "OWNER_MUST_TRANSFER",
        others > 0 ? "Bạn là trưởng nhóm. Hãy chuyển quyền cho người khác trước khi rời nhóm." : "Bạn là người duy nhất trong nhóm. Hãy xóa nhóm thay vì rời nhóm.",
      );
    }
    const net = (await groupNet(tx, groupId)).get(userId) ?? 0;
    if (net !== 0) throw new AppError("BALANCE_NOT_ZERO", `${describeNet(net, "self")}. Hãy thanh toán hết trước khi rời nhóm.`);
    await tx.groupMember.update({ where: { groupId_userId: { groupId, userId } }, data: { leftAt: new Date() } });
  });
}

/** Trưởng nhóm xóa một thành viên. Cùng điều kiện số dư = 0. Không xóa được chính trưởng nhóm (422). */
export async function removeMember(ownerId: string, groupId: string, targetId: string): Promise<void> {
  await requireMember(ownerId, groupId);
  await prisma.$transaction(async (tx) => {
    await lockGroup(tx, groupId);
    const me = await requireMember(ownerId, groupId, tx);
    if (me.role !== "OWNER") throw forbidden("Chỉ trưởng nhóm mới làm được việc này.");
    if (targetId === ownerId) throw new AppError("CANNOT_REMOVE_OWNER", "Không xóa được trưởng nhóm. Hãy chuyển quyền trước.");
    const target = await tx.groupMember.findUnique({ where: { groupId_userId: { groupId, userId: targetId } } });
    if (!target || target.leftAt !== null) throw notFound();
    const net = (await groupNet(tx, groupId)).get(targetId) ?? 0;
    if (net !== 0) throw new AppError("BALANCE_NOT_ZERO", `${describeNet(net, "other")}. Cần thanh toán hết trước khi xóa khỏi nhóm.`);
    await tx.groupMember.update({ where: { groupId_userId: { groupId, userId: targetId } }, data: { leftAt: new Date() } });
  });
}

/**
 * Chuyển quyền trưởng nhóm. Hạ người cũ xuống TRƯỚC rồi mới nâng người mới, vì DB có unique index một trưởng nhóm
 * mỗi nhóm: nâng trước thì có lúc hai người cùng là OWNER và DB từ chối. Cuối cùng đếm lại, phải đúng một.
 */
export async function transferOwnership(ownerId: string, groupId: string, targetId: string): Promise<void> {
  await requireMember(ownerId, groupId);
  await prisma.$transaction(async (tx) => {
    await lockGroup(tx, groupId);
    const me = await requireMember(ownerId, groupId, tx);
    if (me.role !== "OWNER") throw forbidden("Chỉ trưởng nhóm mới làm được việc này.");
    const target = targetId === ownerId ? null : await tx.groupMember.findUnique({ where: { groupId_userId: { groupId, userId: targetId } } });
    if (!target || target.leftAt !== null) {
      throw new AppError("NOT_ACTIVE_MEMBER", "Hãy chọn một thành viên đang ở trong nhóm.", { userId: "Người này không phải thành viên đang ở nhóm." });
    }
    await tx.groupMember.update({ where: { groupId_userId: { groupId, userId: ownerId } }, data: { role: "MEMBER" } });
    await tx.groupMember.update({ where: { groupId_userId: { groupId, userId: targetId } }, data: { role: "OWNER" } });
    const owners = await tx.groupMember.count({ where: { groupId, role: "OWNER", leftAt: null } });
    if (owners !== 1) throw new Error(`Nhóm ${groupId} có ${owners} trưởng nhóm sau khi chuyển quyền`); // rollback, trả 500
  });
}

/**
 * Xóa nhóm (xóa mềm, đặt `deletedAt`). Chỉ trưởng nhóm, và chỉ khi MỌI số dư = 0: nhóm còn nợ thì xóa
 * sẽ làm mất sổ nợ thật của người khác. Sau đó nhóm là 404 với tất cả, mã mời ngừng dùng được.
 */
export async function deleteGroup(ownerId: string, groupId: string): Promise<void> {
  await requireMember(ownerId, groupId);
  await prisma.$transaction(async (tx) => {
    await lockGroup(tx, groupId);
    const me = await requireMember(ownerId, groupId, tx);
    if (me.role !== "OWNER") throw forbidden("Chỉ trưởng nhóm mới xóa được nhóm.");
    const open = [...(await groupNet(tx, groupId)).values()].filter((v) => v !== 0).length;
    if (open > 0) throw new AppError("BALANCE_NOT_ZERO", `Còn ${open} người chưa hết nợ. Hãy thanh toán hết trước khi xóa nhóm.`);
    await tx.group.update({ where: { id: groupId }, data: { deletedAt: new Date() } });
  });
}
