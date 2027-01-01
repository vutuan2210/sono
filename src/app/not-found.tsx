import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Không tìm thấy trang" };

/**
 * Trang 404 chung: dùng khi URL không khớp route nào, hoặc khi trang gọi `notFound()`
 * (ví dụ nhóm không tồn tại, hoặc người xem không phải thành viên: hai trường hợp này cố ý giống hệt nhau).
 * KHÔNG đọc cookie hay phiên ở đây, nên không lộ gì về việc nhóm có tồn tại hay không.
 */
export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-10">
      <p translate="no" className="font-heading text-title font-bold text-chi">Sổ nợ nhóm</p>
      <h1 className="mt-6 font-heading text-h1 font-bold tracking-tight text-balance">Không tìm thấy trang này</h1>
      <p className="mt-1 mb-6 text-body text-chi-nhat">
        Đường dẫn có thể đã sai, hoặc bạn không có quyền xem nội dung này. Nếu bạn vừa bị mời vào nhóm, hãy mở lại link mời.
      </p>
      <Link href="/" className={buttonVariants({ className: "self-start" })}>
        Về trang chủ
      </Link>
    </main>
  );
}
