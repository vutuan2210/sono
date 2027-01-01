import "server-only";
import { prisma } from "../db";
import { toReceiptWebp, MAX_UPLOAD_BYTES } from "../storage/image";
import { readReceiptFile, removeReceiptFile, saveReceiptFile } from "../storage/files";
import { lockGroup, requireMember } from "./access";
import { canModify } from "./bill.service";
import { AppError, forbidden, notFound } from "./errors";

/** Lấy `groupId` từ chính bản ghi bill (không tin client), rồi kiểm người gọi là thành viên. Bill đã xóa hoặc không có thì 404. */
async function loadHead(userId: string, billId: string) {
  const head = await prisma.bill.findFirst({ where: { id: billId, deletedAt: null }, select: { groupId: true, createdById: true, receiptPath: true } });
  if (!head) throw notFound();
  const member = await requireMember(userId, head.groupId);
  return { head, member };
}

/**
 * Gắn (hoặc thay) ảnh hóa đơn. Quyền giống sửa bill: người tạo hoặc trưởng nhóm.
 * Ảnh không đổi tiền nên KHÔNG tăng `version` (form sửa đang mở không bị báo sai là "bill đã đổi").
 * Thứ tự: kiểm quyền → nén ảnh (tốn CPU, làm ngoài khóa) → ghi file → cập nhật DB trong transaction → xóa file cũ.
 * Lỗi ở bước nào thì file mới vừa ghi cũng được dọn, không để file mồ côi.
 */
export async function setReceipt(userId: string, billId: string, data: Uint8Array): Promise<{ receiptUrl: string }> {
  const { head, member } = await loadHead(userId, billId);
  if (!canModify(member, { createdById: head.createdById }, userId)) throw forbidden("Chỉ người tạo bill hoặc trưởng nhóm mới đổi được ảnh.");
  if (data.byteLength > MAX_UPLOAD_BYTES) throw new AppError("FILE_TOO_LARGE", "Ảnh lớn hơn 5 MB. Hãy chọn ảnh nhỏ hơn.");

  const webp = await toReceiptWebp(data);
  const name = await saveReceiptFile(webp);
  try {
    const old = await prisma.$transaction(async (tx) => {
      await lockGroup(tx, head.groupId);
      const m = await requireMember(userId, head.groupId, tx);
      const bill = await tx.bill.findFirst({ where: { id: billId, deletedAt: null }, select: { createdById: true, receiptPath: true } });
      if (!bill) throw notFound();
      if (!canModify(m, bill, userId)) throw forbidden("Chỉ người tạo bill hoặc trưởng nhóm mới đổi được ảnh.");
      await tx.bill.update({ where: { id: billId }, data: { receiptPath: name } });
      return bill.receiptPath;
    });
    await removeReceiptFile(old);
  } catch (err) {
    await removeReceiptFile(name);
    throw err;
  }
  return { receiptUrl: `/api/bills/${billId}/receipt` };
}

/** Xóa ảnh hóa đơn (DB trước, file sau). Bill không có ảnh thì coi như đã xong, không báo lỗi. */
export async function deleteReceipt(userId: string, billId: string): Promise<void> {
  const { head, member } = await loadHead(userId, billId);
  if (!canModify(member, { createdById: head.createdById }, userId)) throw forbidden("Chỉ người tạo bill hoặc trưởng nhóm mới xóa được ảnh.");
  const old = await prisma.$transaction(async (tx) => {
    await lockGroup(tx, head.groupId);
    const m = await requireMember(userId, head.groupId, tx);
    const bill = await tx.bill.findFirst({ where: { id: billId, deletedAt: null }, select: { createdById: true, receiptPath: true } });
    if (!bill) throw notFound();
    if (!canModify(m, bill, userId)) throw forbidden("Chỉ người tạo bill hoặc trưởng nhóm mới xóa được ảnh.");
    await tx.bill.update({ where: { id: billId }, data: { receiptPath: null } });
    return bill.receiptPath;
  });
  await removeReceiptFile(old);
}

/** Đọc ảnh để phục vụ. Mọi thành viên của nhóm xem được; người ngoài, bill đã xóa, hay bill chưa có ảnh đều là 404. */
export async function getReceipt(userId: string, billId: string): Promise<{ data: Buffer; etag: string }> {
  const { head } = await loadHead(userId, billId);
  if (!head.receiptPath) throw notFound();
  try {
    return { data: await readReceiptFile(head.receiptPath), etag: `"${head.receiptPath}"` };
  } catch {
    throw notFound(); // DB còn ghi nhận nhưng file đã mất
  }
}
