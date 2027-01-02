"use client";

import Link from "next/link";
import { useEffect } from "react";
import { MessageScreen } from "@/components/layout/message-screen";
import { Button, buttonVariants } from "@/components/ui/button";

/**
 * Hàng rào lỗi cho mọi trang (không gồm layout gốc, phần đó do `global-error.tsx` lo).
 * Next 16.5 truyền `retry` (không phải `reset` như bản cũ): gọi nó để dựng lại trang.
 * KHÔNG hiện `error.message`: ở production lỗi từ server đã bị Next che, và ở dev có thể lộ chi tiết nội bộ.
 * Chỉ hiện `digest` (mã ngắn) để đối chiếu với log của server.
 */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;

  return (
    <MessageScreen
      cover={2}
      label="Lỗi"
      title="Có lỗi xảy ra"
      actions={
        <>
          <Button type="button" onClick={() => retry()}>
            Thử lại
          </Button>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            Về trang chủ
          </Link>
        </>
      }
    >
      <p>Không tải được trang này. Dữ liệu của bạn không bị mất. Hãy thử lại, hoặc quay về trang chủ.</p>
      {digest ? <p className="num mt-2 text-caption">Mã lỗi: {digest}</p> : null}
    </MessageScreen>
  );
}
