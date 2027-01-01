"use client";

import Link from "next/link";
import { useEffect } from "react";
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
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-10">
      <p translate="no" className="font-heading text-title font-bold text-chi">Sổ nợ nhóm</p>
      <h1 className="mt-6 font-heading text-h1 font-bold tracking-tight text-balance">Có lỗi xảy ra</h1>
      <p className="mt-1 mb-6 text-body text-chi-nhat">
        Không tải được trang này. Dữ liệu của bạn không bị mất. Hãy thử lại, hoặc quay về trang chủ.
        {digest ? <span className="num mt-2 block text-caption">Mã lỗi: {digest}</span> : null}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => retry()}>Thử lại</Button>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          Về trang chủ
        </Link>
      </div>
    </main>
  );
}
