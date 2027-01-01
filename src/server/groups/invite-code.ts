import { randomInt } from "node:crypto";

/** Mã mời gồm 10 ký tự chữ HOA và số. Khớp CHECK "Group_invite_format" trong DB: ^[A-Z0-9]{8,12}$ */
export const INVITE_CODE_LENGTH = 10;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"; // 36 ký tự
export const INVITE_CODE_PATTERN = /^[A-Z0-9]{8,12}$/;

/**
 * Sinh mã mời ngẫu nhiên an toàn: mỗi ký tự lấy bằng `randomInt(36)`.
 * Không dùng `randomBytes(1) % 36` vì 256 không chia hết cho 36, các ký tự đầu bảng sẽ xuất hiện nhiều hơn một chút.
 * 36^10 ≈ 3,6 × 10^15 ≈ 51,7 bit.
 */
export function generateInviteCode(): string {
  let code = "";
  for (let i = 0; i < INVITE_CODE_LENGTH; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return code;
}
