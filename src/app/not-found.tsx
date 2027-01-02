import type { Metadata } from "next";
import Link from "next/link";
import { MessageScreen } from "@/components/layout/message-screen";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Không tìm thấy trang" };

/**
 * Trang 404 chung: dùng khi URL không khớp route nào, hoặc khi trang gọi `notFound()`
 * (ví dụ nhóm không tồn tại, hoặc người xem không phải thành viên: hai trường hợp này cố ý giống hệt nhau).
 * KHÔNG đọc cookie hay phiên ở đây, nên không lộ gì về việc nhóm có tồn tại hay không.
 */
export default function NotFound() {
  return (
    <MessageScreen
      cover={0}
      label="404"
      title="Không tìm thấy trang này"
      actions={
        <Link href="/" className={buttonVariants()}>
          Về trang chủ
        </Link>
      }
    >
      <p>Đường dẫn có thể đã sai, hoặc bạn không có quyền xem nội dung này. Nếu bạn vừa được mời vào nhóm, hãy mở lại link mời.</p>
    </MessageScreen>
  );
}
