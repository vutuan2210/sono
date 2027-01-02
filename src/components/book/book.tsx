import type { CSSProperties, ReactNode } from "react";

/**
 * Bốn màu bìa vở. Cố ý không có đỏ: đỏ trong app nghĩa là "nợ" (`--do`), bìa đỏ trên nhóm bạn đang được nợ sẽ gửi tín hiệu ngược.
 * Thứ tự cũng là số `cover` mà các trang lỗi và trang đăng nhập truyền vào.
 */
const COVERS = [
  { bia: "#2E9C8A", gay: "#1B6B5C" },
  { bia: "#E3A62B", gay: "#A87410" },
  { bia: "#3F8FD2", gay: "#235F94" },
  { bia: "#7466C4", gay: "#4B3F96" },
] as const;

/**
 * Màu bìa của một nhóm, tính từ chính id nhóm (băm rồi chia dư). Chỉ phụ thuộc vào id nên màu không đổi khi bạn vào, rời,
 * xóa nhóm khác, khi thứ tự danh sách đổi, và mọi thành viên thấy cùng một màu. Đổi lại, hai nhóm có thể trùng màu.
 */
export function coverOf(id: string): number {
  let h = 5381;
  for (let i = 0; i < id.length; i++) h = (Math.imul(h, 33) + id.charCodeAt(i)) >>> 0;
  return h % COVERS.length;
}

/**
 * Cuốn vở 3D dựng bằng CSS (không ảnh, không thư viện): bìa sau, ruột giấy, hai cạnh giấy, bìa trước mở được.
 * Chỉ là hình: nội dung trên bìa (`label`) do nơi gọi truyền vào và vẫn là chữ thật, đọc được bằng trình đọc màn hình.
 * CSS nằm ở `globals.css`, phần "Cuốn vở 3D".
 */
export function Book({ cover = 0, label, inside, className = "" }: { cover?: number; label: ReactNode; inside?: ReactNode; className?: string }) {
  const c = COVERS[cover % COVERS.length];
  return (
    <span className={`book ${className}`} style={{ "--bia": c.bia, "--gay": c.gay } as CSSProperties}>
      <span aria-hidden="true" className="book-back" />
      <span aria-hidden="true" className="book-edge" />
      <span aria-hidden="true" className="book-foot" />
      <span aria-hidden="true" className="book-page">
        {inside}
      </span>
      <span className="book-cover">
        <span className="book-label">{label}</span>
      </span>
    </span>
  );
}
