"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ChangeEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";
import { RECEIPT_TYPES, checkReceiptFile } from "@/lib/receipt-file";

interface Props {
  billId: string;
  title: string;
  hasReceipt: boolean;
  /** Người tạo bill hoặc trưởng nhóm: được thêm, đổi, xóa ảnh. Người khác chỉ xem. */
  canEdit: boolean;
  /** Đổi mỗi lần ảnh đổi (lấy từ `updatedAt` của bill), để trình duyệt không hiện ảnh cũ từ bộ nhớ đệm. */
  cacheKey: string;
}

/**
 * Ảnh hóa đơn trên trang chi tiết bill. Ảnh được tải qua `/api/bills/:id/receipt` (có kiểm quyền), không phải file tĩnh.
 * Kiểm loại và dung lượng ở trình duyệt chỉ để báo lỗi sớm; server kiểm lại bằng magic bytes nên không tin bước này.
 */
export function ReceiptPanel({ billId, title, hasReceipt, canEdit, cacheKey }: Props) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [calling, setCalling] = useState(false);
  const [asking, setAsking] = useState(false);
  const [isNavigating, startNavigation] = useTransition();
  const pending = calling || isNavigating;
  // Giống nút xóa bill: khi câu hỏi xác nhận hiện ra thì đưa con trỏ bàn phím vào "Giữ lại", hủy thì trả về "Xóa ảnh".
  const askBtn = useRef<HTMLButtonElement>(null);
  const keepBtn = useRef<HTMLButtonElement>(null);
  const addBtn = useRef<HTMLButtonElement>(null);
  const wasAsking = useRef(false);
  const justDeleted = useRef(false);
  useEffect(() => {
    if (asking) keepBtn.current?.focus();
    else if (wasAsking.current) askBtn.current?.focus();
    wasAsking.current = asking;
  }, [asking]);
  // Xóa xong, nút "Xóa ảnh" biến mất cùng ảnh: chuyển con trỏ sang nút "Thêm ảnh" (còn lại) để người dùng bàn phím không mất chỗ.
  useEffect(() => {
    if (!hasReceipt && justDeleted.current) {
      justDeleted.current = false;
      addBtn.current?.focus();
    }
  }, [hasReceipt]);

  function refresh() {
    startNavigation(() => router.refresh());
  }

  async function onPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // cho phép chọn lại đúng file đó lần sau
    if (!file) return;
    const problem = checkReceiptFile(file);
    if (problem) return setError(problem);
    setError("");
    setCalling(true);
    const form = new FormData();
    form.append("file", file);
    const res = await apiFetch(`/api/bills/${billId}/receipt`, "POST", form);
    setCalling(false);
    if (!res.ok) return setError(res.error.message);
    toast.success("Đã lưu ảnh hóa đơn");
    refresh();
  }

  async function remove() {
    setCalling(true);
    const res = await apiFetch(`/api/bills/${billId}/receipt`, "DELETE");
    setCalling(false);
    setAsking(false);
    if (!res.ok) return setError(res.error.message);
    setError("");
    justDeleted.current = true;
    toast.success("Đã xóa ảnh hóa đơn");
    refresh();
  }

  if (!hasReceipt && !canEdit) return null;
  return (
    <section className="mt-8" aria-labelledby="receipt">
      <h2 id="receipt" className="mb-3 text-title font-semibold">
        Ảnh hóa đơn
      </h2>
      {hasReceipt ? (
        <a href={`/api/bills/${billId}/receipt?v=${cacheKey}`} target="_blank" rel="noopener" className="block max-w-md focus-visible:outline-2 focus-visible:outline-ring">
          {/* Ảnh cần đăng nhập nên không dùng next/image (nó tải ảnh từ server, không mang cookie của người dùng). */}
          {/* Khung cố định + object-contain: ảnh dọc hay ngang đều chiếm đúng chỗ ngay từ đầu, trang không giật khi ảnh tải xong. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/bills/${billId}/receipt?v=${cacheKey}`}
            alt={`Ảnh hóa đơn của bill ${title}`}
            width={1600}
            height={1200}
            loading="lazy"
            className="h-80 w-full max-w-md border border-oli bg-giay object-contain object-left sm:h-96"
          />
        </a>
      ) : (
        <p className="text-body text-chi-nhat">Chưa có ảnh hóa đơn.</p>
      )}

      {canEdit ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <input ref={input} type="file" name="file" accept={RECEIPT_TYPES.join(",")} className="hidden" onChange={onPick} tabIndex={-1} aria-hidden="true" />
          {asking ? (
            <div role="group" aria-label="Xác nhận xóa ảnh" className="flex flex-wrap items-center gap-3 border-l-2 border-do bg-giay py-2 pl-3">
              <span className="text-body text-do">Xóa ảnh này?</span>
              <Button type="button" variant="destructive" disabled={pending} onClick={remove}>
                {pending ? "Đang xóa…" : "Xóa hẳn"}
              </Button>
              <Button ref={keepBtn} type="button" variant="outline" disabled={pending} onClick={() => setAsking(false)}>
                Giữ lại
              </Button>
            </div>
          ) : (
            <>
              {/* aria-disabled chứ không phải disabled: nút đang giữ con trỏ bàn phím, vô hiệu hóa thật thì con trỏ rơi về đầu trang. */}
              <Button ref={addBtn} type="button" variant="outline" aria-disabled={pending} className="aria-disabled:opacity-50" onClick={() => (pending ? undefined : input.current?.click())}>
                {calling ? "Đang tải lên…" : hasReceipt ? "Đổi ảnh" : "Thêm ảnh"}
              </Button>
              {hasReceipt ? (
                <Button ref={askBtn} type="button" variant="outline" disabled={pending} onClick={() => setAsking(true)}>
                  Xóa ảnh
                </Button>
              ) : null}
            </>
          )}
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 text-body text-do">
          {error}
        </p>
      ) : null}
    </section>
  );
}
