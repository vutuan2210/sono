/** Giới hạn ảnh hóa đơn ở phía trình duyệt. Chỉ để báo lỗi sớm: server kiểm lại bằng magic bytes và đọc tới đúng 5 MB. */
export const RECEIPT_MAX_BYTES = 5 * 1024 * 1024;
export const RECEIPT_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Trả về câu báo lỗi nếu file không nhận được, hoặc null nếu ổn. */
export function checkReceiptFile(file: File): string | null {
  if (!RECEIPT_TYPES.includes(file.type)) return "Chỉ nhận ảnh JPEG, PNG hoặc WebP.";
  if (file.size > RECEIPT_MAX_BYTES) return "Ảnh lớn hơn 5 MB. Hãy chọn ảnh nhỏ hơn.";
  return null;
}
