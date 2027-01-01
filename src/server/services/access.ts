import "server-only";
import type { GroupMember, Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { findSession, readSessionToken, type ActiveSession } from "../auth/session";
import { prisma } from "../db";
import { AppError, forbidden, notFound } from "./errors";

/** Người đang đăng nhập (đọc từ cookie), hoặc null. Dùng ở server component và route handler. */
export async function getCurrentUser(): Promise<ActiveSession | null> {
  return findSession(await readSessionToken());
}

/** Bắt buộc đã đăng nhập, nếu không thì 401. Mọi hàm service cần người dùng gọi hàm này ở dòng đầu. */
export async function requireUser(): Promise<ActiveSession> {
  const session = await getCurrentUser();
  if (!session) throw new AppError("UNAUTHENTICATED", "Bạn cần đăng nhập.");
  return session;
}

/** Dùng ở trang (server component): chưa đăng nhập thì chuyển tới /login và quay lại `next` sau khi đăng nhập. */
export async function requirePageUser(next: string): Promise<ActiveSession> {
  const session = await getCurrentUser();
  if (!session) redirect(`/login?next=${encodeURIComponent(next)}`);
  return session;
}

/**
 * Bắt buộc là thành viên ĐANG Ở trong nhóm. Trả về dòng GroupMember (có `role`).
 * Nhóm không tồn tại, người này chưa từng vào, hoặc đã rời (`leftAt` khác null) đều ném CÙNG một lỗi 404,
 * để người ngoài không dò được nhóm nào có thật (chống IDOR).
 * `db` mặc định là prisma; trong transaction truyền `tx` để kiểm quyền NGAY LÚC đang giữ khóa nhóm.
 */
export async function requireMember(userId: string, groupId: string, db: Prisma.TransactionClient = prisma): Promise<GroupMember> {
  const row = await db.groupMember.findUnique({ where: { groupId_userId: { groupId, userId } }, include: { group: { select: { deletedAt: true } } } });
  // Nhóm đã xóa mềm cũng là 404, giống nhóm không tồn tại.
  if (!row || row.leftAt !== null) throw notFound();
  const { group, ...member } = row;
  if (group.deletedAt !== null) throw notFound();
  return member;
}

/** Bắt buộc là trưởng nhóm. Kiểm thành viên TRƯỚC (người ngoài nhận 404), rồi mới kiểm vai trò (thành viên thường nhận 403). */
export async function requireOwner(userId: string, groupId: string): Promise<GroupMember> {
  const member = await requireMember(userId, groupId);
  if (member.role !== "OWNER") throw forbidden("Chỉ trưởng nhóm mới làm được việc này.");
  return member;
}

/**
 * Khóa dòng Group (`SELECT ... FOR UPDATE`) cho tới hết transaction.
 * Hai thao tác ghi cùng một nhóm sẽ xếp hàng, nên "kiểm rồi mới ghi" không bị chen ngang.
 * Phải gọi là việc ĐẦU TIÊN trong `prisma.$transaction`. Không có dòng nào (nhóm không tồn tại hoặc đã xóa) thì 404.
 */
export async function lockGroup(tx: Prisma.TransactionClient, groupId: string): Promise<void> {
  const rows = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Group" WHERE "id" = ${groupId} AND "deletedAt" IS NULL FOR UPDATE`;
  if (rows.length === 0) throw notFound();
}
