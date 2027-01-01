import { z } from "zod";

/**
 * Schema dùng chung cho form (trình duyệt) và API (server).
 * `.strict()`: trường lạ trong body bị từ chối, nên client không lén gửi `role`, `id`, `passwordHash`...
 */

// bcrypt chỉ đọc 72 BYTE đầu. Chữ có dấu tiếng Việt chiếm 2 đến 3 byte, nên phải đếm byte chứ không đếm ký tự,
// nếu không mật khẩu dài hơn 72 byte bị cắt âm thầm và phần cuối không có tác dụng.
const MAX_PASSWORD_BYTES = 72;
const byteLength = (s: string) => new TextEncoder().encode(s).length;

export const passwordField = z
  .string()
  .min(8, "Mật khẩu cần ít nhất 8 ký tự.")
  .refine((p) => byteLength(p) <= MAX_PASSWORD_BYTES, "Mật khẩu quá dài (tối đa 72 byte, chữ có dấu tính 2 đến 3 byte).");

// Email được cắt khoảng trắng và đổi sang chữ thường TRƯỚC khi kiểm tra và lưu,
// vì DB có CHECK (email = lower(email)): quên bước này thì sẽ bị lỗi 500 thay vì thông báo đẹp.
export const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Email không đúng định dạng.").max(254, "Email quá dài."));

export const nameField = z.string().trim().min(1, "Hãy nhập tên hiển thị.").max(60, "Tên tối đa 60 ký tự.");

// Số điện thoại không bắt buộc. Form gửi chuỗi rỗng khi để trống, nên đổi thành undefined.
export const phoneField = z
  .string()
  .trim()
  .max(20, "Số điện thoại quá dài.")
  .regex(/^[0-9+().\s-]*$/, "Số điện thoại chỉ gồm chữ số, dấu +, khoảng trắng, dấu chấm và gạch ngang.")
  .optional()
  .transform((v) => (v ? v : undefined));

export const registerSchema = z
  .object({ email: emailField, password: passwordField, name: nameField, phone: phoneField })
  .strict();

// Đăng nhập không áp luật độ dài tối thiểu: chỉ cần có nhập, để người dùng cũ vẫn đăng nhập được
// nếu sau này đổi luật. Giới hạn trên chặn kẻ gửi chuỗi khổng lồ bắt server băm tốn CPU.
export const loginSchema = z
  .object({
    email: emailField,
    password: z.string().min(1, "Hãy nhập mật khẩu.").max(200, "Mật khẩu quá dài."),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Hãy nhập mật khẩu hiện tại.").max(200),
    newPassword: passwordField,
  })
  .strict();

export const updateProfileSchema = z.object({ name: nameField, phone: phoneField }).strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
