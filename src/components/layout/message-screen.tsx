import type { ReactNode } from "react";
import { Book } from "@/components/book/book";

interface Props {
  /** Số thứ tự màu bìa trong `book.tsx`. */
  cover: number;
  /** Chữ ngắn trên nhãn vở, ví dụ "404". */
  label: string;
  title: string;
  /** Giải thích chuyện gì xảy ra và nên làm gì tiếp. */
  children: ReactNode;
  actions: ReactNode;
}

/**
 * Khung cho các trang báo tin (404, lỗi): cuốn vở mở ra trang trống trên nền mực xanh, lời nhắn trên giấy trắng.
 * Cùng bố cục với trang đăng nhập. Không đọc cookie, không dùng next/link hay hook, nên `global-error.tsx` cũng dùng được.
 */
export function MessageScreen({ cover, label, title, children, actions }: Props) {
  return (
    <div className="grid flex-1 bg-giay max-lg:content-start lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div aria-hidden="true" className="auth-cover flex items-center justify-center overflow-hidden px-6 py-8 lg:py-16">
        <div className="book-scene w-36 sm:w-44 lg:w-80">
          <Book cover={cover} className="book-intro" label={<span className="font-heading text-h1 font-bold text-chi lg:text-[64px] lg:leading-18">{label}</span>} />
        </div>
      </div>
      <main className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-8 sm:px-6 lg:py-10">
        <p translate="no" className="font-heading text-title font-bold text-chi">
          Sổ nợ nhóm
        </p>
        <h1 className="mt-4 font-heading text-h1 font-bold tracking-tight text-balance">{title}</h1>
        <div className="mt-2 mb-6 text-body text-chi-nhat">{children}</div>
        <div className="flex flex-wrap gap-3">{actions}</div>
      </main>
    </div>
  );
}
