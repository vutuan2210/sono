import { z } from "zod";

/** Tên nhóm: bỏ khoảng trắng hai đầu, 1 đến 60 ký tự. */
export const groupNameField = z.string().trim().min(1, "Hãy nhập tên nhóm.").max(60, "Tên nhóm tối đa 60 ký tự.");

export const createGroupSchema = z.object({ name: groupNameField }).strict();
export const updateGroupSchema = z.object({ name: groupNameField }).strict();

/**
 * Mã mời lấy từ URL: người dùng có thể gõ chữ thường hoặc dán thừa khoảng trắng,
 * nên cắt và đổi sang HOA trước khi so với mẫu của DB (8 đến 12 ký tự chữ hoa và số).
 */
export const inviteCodeParam = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{8,12}$/, "Mã mời không đúng định dạng.");

export type CreateGroupInput = z.output<typeof createGroupSchema>;
export type UpdateGroupInput = z.output<typeof updateGroupSchema>;

export const transferOwnershipSchema = z.object({ userId: z.string().min(1).max(64) }).strict();
