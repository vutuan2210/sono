/**
 * Chống open redirect: tham số `?next=` chỉ được là đường dẫn nội bộ của app.
 * Dùng chung cho proxy.ts, trang đăng nhập và form đăng nhập, để mọi chỗ cùng một luật.
 *
 * Từ chối:
 *  - `//evil.com` và `/\evil.com`: trình duyệt coi `\` như `/`, nên cả hai đều dẫn ra trang ngoài.
 *  - `http://evil.com`, `javascript:...`: không bắt đầu bằng `/`.
 *  - ký tự điều khiển (xuống dòng, tab): có thể lách bộ lọc rồi bị trình duyệt bỏ đi khi chuyển hướng.
 */
export function safeNext(value: string | string[] | null | undefined, fallback = "/"): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 500) return fallback;
  if (!raw.startsWith("/")) return fallback;
  if (raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(raw)) return fallback;
  // Không quay lại chính trang đăng nhập sau khi đăng nhập xong.
  if (/^\/(login|register)(\/|\?|#|$)/.test(raw)) return fallback;
  return raw;
}
