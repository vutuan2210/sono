"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";

/** Xóa khoản thanh toán, hai bước như xóa bill (không dùng window.confirm); xóa xong thì sổ nợ tính lại. */
export function DeletePaymentButton({ paymentId, label }: { paymentId: string; label: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [calling, setCalling] = useState(false);
  const [isNavigating, startNavigation] = useTransition();
  const pending = calling || isNavigating;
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
    const res = await apiFetch(`/api/payments/${paymentId}`, "DELETE");
    setCalling(false);
    setAsking(false);
    if (!res.ok) return void toast.error(res.error.message);
    toast.success("Đã xóa khoản thanh toán");
    // Dòng vừa xóa sắp biến mất: đưa focus về vùng nội dung chính để bàn phím không rơi về đầu trang.
    document.getElementById("main")?.focus();
    startNavigation(() => router.refresh());
  }

  if (!asking) {
    return (
      <Button ref={askBtn} type="button" variant="outline" onClick={() => setAsking(true)} aria-label={`Xóa khoản ${label}`}>
        Xóa
      </Button>
    );
  }
  return (
    <div role="group" aria-label="Xác nhận xóa khoản thanh toán" className="flex flex-wrap items-center gap-2 border-l-2 border-do bg-giay py-1 pl-3">
      <span className="text-body text-do">Xóa khoản này? Số dư sẽ tính lại.</span>
      <Button type="button" variant="destructive" disabled={pending} onClick={remove}>
        {pending ? "Đang xóa…" : "Xóa hẳn"}
      </Button>
      <Button ref={keepBtn} type="button" variant="outline" disabled={pending} onClick={() => setAsking(false)}>
        Giữ lại
      </Button>
    </div>
  );
}
