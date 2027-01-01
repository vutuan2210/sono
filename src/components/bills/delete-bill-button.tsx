"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";

/**
 * Xóa bill, hai bước: bấm "Xóa bill" thì hiện câu hỏi xác nhận ngay tại chỗ, bấm "Xóa hẳn" mới gửi DELETE.
 * Không dùng hộp thoại của trình duyệt (window.confirm): nó chặn cả trang và không nhất quán giữa các trình duyệt.
 */
export function DeleteBillButton({ billId, groupId }: { billId: string; groupId: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [calling, setCalling] = useState(false);
  const [isNavigating, startNavigation] = useTransition();
  const pending = calling || isNavigating;
  // Nút bấm xong thì biến mất, nên chuyển con trỏ bàn phím sang phần tử mới (Giữ lại là lựa chọn an toàn),
  // và trả về nút "Xóa bill" khi hủy. Không có bước này, người dùng bàn phím bị mất vị trí.
  const askBtn = useRef<HTMLButtonElement>(null);
  const keepBtn = useRef<HTMLButtonElement>(null);
  const wasAsking = useRef(false);
  useEffect(() => {
    if (asking) keepBtn.current?.focus();
    else if (wasAsking.current) askBtn.current?.focus();
    wasAsking.current = asking;
  }, [asking]);

  async function remove() {
    setCalling(true);
    const res = await apiFetch(`/api/bills/${billId}`, "DELETE");
    setCalling(false);
    if (!res.ok) {
      toast.error(res.error.message);
      setAsking(false);
      return;
    }
    toast.success("Đã xóa bill");
    startNavigation(() => {
      router.replace(`/groups/${groupId}/bills`);
      router.refresh();
    });
  }

  if (!asking) {
    return (
      <Button ref={askBtn} type="button" variant="outline" onClick={() => setAsking(true)}>
        Xóa bill
      </Button>
    );
  }
  return (
    <div role="group" aria-label="Xác nhận xóa bill" className="flex flex-wrap items-center gap-3 border-l-2 border-do bg-giay py-2 pl-3">
      <span className="text-body text-do">Xóa bill này? Số dư của cả nhóm sẽ được tính lại.</span>
      <Button type="button" variant="destructive" disabled={pending} onClick={remove}>
        {pending ? "Đang xóa…" : "Xóa hẳn"}
      </Button>
      <Button ref={keepBtn} type="button" variant="outline" disabled={pending} onClick={() => setAsking(false)}>
        Giữ lại
      </Button>
    </div>
  );
}
