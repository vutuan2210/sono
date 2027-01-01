import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

/** Thư mục gốc chứa file người dùng tải lên. Nằm NGOÀI `public/`, nên không ai mở được bằng đường dẫn trực tiếp. */
// Thư mục này do cấu hình quyết định lúc chạy, không phải một phần của mã nguồn: bảo Turbopack đừng đóng gói nó theo.
const root = () => path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? "./storage/uploads");
const receiptsDir = () => path.join(root(), "receipts");

/** Tên file hợp lệ: đúng dạng UUID + .webp do chính server sinh ra. Mọi thứ khác (có `..`, `/`, `\`) bị loại. */
const NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;

/** Đường dẫn tuyệt đối của file ảnh. Tên lấy từ DB cũng được kiểm lại, phòng khi dữ liệu bị sửa tay. */
function receiptPath(name: string): string {
  if (!NAME.test(name)) throw new Error("Tên file ảnh không hợp lệ");
  return path.join(receiptsDir(), name);
}

/** Ghi ảnh mới với tên ngẫu nhiên (UUID), trả về tên để lưu vào DB. Cờ `wx`: không bao giờ ghi đè file có sẵn. */
export async function saveReceiptFile(data: Buffer): Promise<string> {
  await mkdir(receiptsDir(), { recursive: true });
  const name = `${randomUUID()}.webp`;
  await writeFile(receiptPath(name), data, { flag: "wx" });
  return name;
}

export async function readReceiptFile(name: string): Promise<Buffer> {
  return readFile(receiptPath(name));
}

/** Xóa file, không báo lỗi nếu nó không còn. Dùng để dọn: thất bại ở đây không được làm hỏng thao tác chính. */
export async function removeReceiptFile(name: string | null): Promise<void> {
  if (!name) return;
  try {
    await unlink(receiptPath(name));
  } catch {
    /* file đã mất hoặc tên sai: không còn gì để dọn */
  }
}
