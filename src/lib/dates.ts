/**
 * Ngày của bill là "ngày theo lịch" (`YYYY-MM-DD`), lưu ở cột DATE của Postgres, không có giờ và không có múi giờ.
 * Mọi phép tính dưới đây chạy trên chuỗi và trên UTC, KHÔNG dùng getter theo giờ máy (getDate, getHours...),
 * để kết quả không đổi theo múi giờ của server hay trình duyệt.
 */

const YMD = /^\d{4}-\d{2}-\d{2}$/;

/** `YYYY-MM-DD` có phải một ngày có thật? ("2027-02-30" không hợp lệ). */
export function isValidYmd(value: string): boolean {
  if (!YMD.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Ngày hôm nay theo giờ Việt Nam (UTC+7), dạng `YYYY-MM-DD`. `en-CA` cho đúng định dạng năm-tháng-ngày. */
export function todayInVietnam(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Cộng `days` ngày vào một chuỗi `YYYY-MM-DD`. */
export function addDaysYmd(value: string, days: number): string {
  const d = new Date(`${value}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Chuỗi `YYYY-MM-DD` → Date lúc 00:00 UTC, để ghi vào cột DATE. */
export function ymdToDate(value: string): Date {
  return new Date(`${value}T00:00:00Z`);
}

/** Date đọc từ cột DATE → `YYYY-MM-DD`. */
export function dateToYmd(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/** `2027-01-05` → `05-01-2027` (DD-MM-YYYY, dạng hiển thị duy nhất trong app). Cắt chuỗi, không qua Date, nên không lệch múi giờ và giống nhau ở server lẫn client. */
export function formatYmd(value: string): string {
  const [y, m, d] = value.split("-");
  return `${d}-${m}-${y}`;
}

const DMY = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/;

/**
 * Người dùng gõ `05-01-2027` (cũng nhận `5/1/2027`, `05.01.2027`) → `2027-01-05`. Không phải ngày có thật thì trả null
 * ("31-02-2027" là null). Chỉ để đọc ô nhập; dữ liệu gửi đi và lưu vẫn là `YYYY-MM-DD`.
 */
export function parseDmy(text: string): string | null {
  const m = DMY.exec(text.trim());
  if (!m) return null;
  const ymd = `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return isValidYmd(ymd) ? ymd : null;
}

/**
 * Tự chèn dấu gạch khi gõ ngày: `02012027` → `02-01-2027`. Bàn phím số trên điện thoại không có dấu `-`,
 * nên thiếu bước này thì người dùng điện thoại không gõ nổi ngày. Đang xóa (chuỗi ngắn đi) thì giữ nguyên để không "mọc lại" dấu gạch.
 */
export function maskDmy(next: string, prev: string): string {
  if (next.length < prev.length) return next;
  return next
    .replace(/^(\d{2})(\d)/, "$1-$2")
    .replace(/^(\d{1,2}[-/.]\d{2})(\d)/, "$1-$2")
    .slice(0, 10);
}

/** `2027-01` → `01-2027` (MM-YYYY), cùng kiểu với DD-MM-YYYY của ngày. */
export function formatMonth(value: string): string {
  const [y, m] = value.split("-");
  return `${m}-${y}`;
}
