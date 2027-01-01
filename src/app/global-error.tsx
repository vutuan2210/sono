"use client";

import "./globals.css";

/**
 * Lưới an toàn cuối cùng: chỉ chạy khi chính layout gốc bị lỗi. Phải tự có <html> và <body>.
 * Dùng thẻ <a> thường (không dùng next/link) vì bộ định tuyến có thể đang hỏng.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="vi">
      <body className="flex min-h-full flex-col">
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-10">
          <h1 className="text-2xl font-bold">Có lỗi xảy ra</h1>
          <p className="mt-1 mb-6">Ứng dụng gặp sự cố. Dữ liệu của bạn không bị mất. Hãy thử lại.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => retry()} className="rounded-lg bg-black px-4 py-2 text-white">
              Thử lại
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className="rounded-lg border px-4 py-2">
              Về trang chủ
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
