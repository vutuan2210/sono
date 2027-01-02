"use client";

import type { CSSProperties } from "react";
import { MessageScreen } from "@/components/layout/message-screen";
import { Button, buttonVariants } from "@/components/ui/button";
import "./globals.css";

/**
 * Layout gốc hỏng thì hai font của app cũng chưa được nạp. Gán font của máy vào đúng hai biến mà `globals.css` dùng;
 * bỏ trống thì khai báo font-family không hợp lệ và chữ rơi về font có chân mặc định của trình duyệt.
 */
const systemFont = { "--font-body": "system-ui", "--font-display": "system-ui" } as CSSProperties;

/**
 * Lưới an toàn cuối cùng: chỉ chạy khi chính layout gốc bị lỗi. Phải tự có <html> và <body>.
 * Dùng thẻ <a> thường (không dùng next/link) vì bộ định tuyến có thể đang hỏng.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="vi" className="h-full antialiased" style={systemFont}>
      <body className="flex min-h-full flex-col">
        <title>Có lỗi xảy ra</title>
        <MessageScreen
          cover={2}
          label="Lỗi"
          title="Ứng dụng gặp sự cố"
          actions={
            <>
              <Button type="button" onClick={() => retry()}>
                Thử lại
              </Button>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a href="/" className={buttonVariants({ variant: "outline" })}>
                Về trang chủ
              </a>
            </>
          }
        >
          <p>Dữ liệu của bạn không bị mất. Hãy thử lại, hoặc quay về trang chủ.</p>
        </MessageScreen>
      </body>
    </html>
  );
}
