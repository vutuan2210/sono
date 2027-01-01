import "server-only";
import sharp from "sharp";
import { AppError } from "@/server/services/errors";

/** Dung lượng tối đa của một ảnh tải lên (tính trên file gốc, trước khi nén). */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
/** Số điểm ảnh tối đa sharp chịu giải mã (24 triệu, cỡ ảnh 6000x4000). Chặn "bom giải nén": file nhỏ nhưng ảnh khổng lồ. */
const MAX_PIXELS = 24_000_000;
/** Cạnh dài nhất của ảnh lưu lại. Ảnh hóa đơn đọc rõ ở cỡ này, file nhẹ hơn nhiều. */
const MAX_SIDE = 1600;

export type ImageKind = "jpeg" | "png" | "webp";

/**
 * Nhận dạng ảnh bằng vài byte đầu của file (magic bytes), KHÔNG tin tên file hay `Content-Type` do client gửi.
 * Chỉ nhận JPEG, PNG, WebP. SVG (có thể chứa script) và mọi loại khác trả null.
 */
export function detectImageType(b: Uint8Array): ImageKind | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return "png";
  // WebP: "RIFF" + 4 byte độ dài + "WEBP"
  if (b.length >= 12 && [0x52, 0x49, 0x46, 0x46].every((v, i) => b[i] === v) && [0x57, 0x45, 0x42, 0x50].every((v, i) => b[8 + i] === v)) return "webp";
  return null;
}

/**
 * Kiểm loại file rồi nén lại thành WebP. Ảnh đi qua sharp nên:
 * - file giả dạng ảnh (đuôi .png nhưng ruột là thứ khác) bị từ chối ở bước magic bytes hoặc lúc giải mã;
 * - EXIF (vị trí GPS, tên máy ảnh) bị xóa, vì sharp không giữ metadata nếu không yêu cầu;
 * - `.rotate()` xoay ảnh đúng chiều theo EXIF trước khi xóa, để ảnh chụp dọc không bị nằm ngang.
 */
export async function toReceiptWebp(input: Uint8Array): Promise<Buffer> {
  if (detectImageType(input) === null) {
    throw new AppError("UNSUPPORTED_TYPE", "Chỉ nhận ảnh JPEG, PNG hoặc WebP.");
  }
  try {
    return await sharp(input, { limitInputPixels: MAX_PIXELS, failOn: "error" })
      .rotate()
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
  } catch (err) {
    if (err instanceof Error && /pixel limit/i.test(err.message)) {
      throw new AppError("FILE_TOO_LARGE", "Ảnh có kích thước quá lớn. Hãy chụp hoặc chọn ảnh nhỏ hơn.");
    }
    throw new AppError("UNSUPPORTED_TYPE", "Không đọc được ảnh này. Hãy thử ảnh khác.");
  }
}
