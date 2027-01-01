import { inviteCodeParam } from "@/schemas/group";

/**
 * Lấy mã mời từ thứ người dùng dán vào ô "Mã hoặc link mời".
 * Chấp nhận cả link đầy đủ (`http://…/join/ABCDE12345?x=1`), đường dẫn (`/join/ABCDE12345`) lẫn mã trần (`abcde12345`).
 * Trả về mã đã chuẩn hóa (chữ HOA) hoặc `null` nếu không giống mã mời. Chỉ kiểm dạng, không hỏi server:
 * mã có tồn tại hay không do trang `/join/[code]` báo.
 */
export function extractInviteCode(raw: string): string | null {
  const candidate = raw.match(/\/join\/([^/?#\s]+)/i)?.[1] ?? raw;
  const parsed = inviteCodeParam.safeParse(candidate);
  return parsed.success ? parsed.data : null;
}
