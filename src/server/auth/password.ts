import "server-only";
import bcrypt from "bcryptjs";

/** cost 12: mỗi lần băm mất khoảng 0,2 đến 0,5 giây, đủ chậm để kẻ đoán mật khẩu tốn công, đủ nhanh cho người dùng. */
const COST = 12;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, COST);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/**
 * Hash giả, dùng khi email không tồn tại. Vẫn chạy một lần so sánh bcrypt để thời gian phản hồi
 * của "email không có" và "sai mật khẩu" giống nhau, kẻ tấn công không dò được email nào đã đăng ký.
 * Tính một lần khi cần, rồi nhớ lại.
 */
let dummyHash: Promise<string> | undefined;
export async function verifyAgainstDummy(plain: string): Promise<false> {
  dummyHash ??= bcrypt.hash("khong-ai-dung-mat-khau-nay", COST);
  await bcrypt.compare(plain, await dummyHash);
  return false;
}
