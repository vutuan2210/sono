"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";

export function LogoutButton() {
  const router = useRouter();
  const [calling, setCalling] = useState(false);
  // isNavigating tự về false khi chuyển trang xong. Không dùng useState cho bước này: Next giữ trang cũ ở trạng thái ẩn,
  // nên nếu state kẹt ở "đang đăng xuất", sau khi đăng nhập lại nút vẫn hiện "Đang đăng xuất…".
  const [isNavigating, startNavigation] = useTransition();
  const pending = calling || isNavigating;

  async function logout() {
    setCalling(true);
    const res = await apiFetch("/api/auth/logout", "POST");
    setCalling(false);
    // 401 nghĩa là phiên đã hết hạn sẵn, vẫn coi như đã đăng xuất.
    if (res.ok || res.status === 401) {
      startNavigation(() => {
        router.replace("/login");
        router.refresh();
      });
      return;
    }
    toast.error(res.error.message);
  }

  return (
    <Button type="button" variant="ghost" className="shrink-0 px-2 hover:bg-white/15 hover:text-white focus-visible:ring-white focus-visible:ring-offset-0" onClick={logout} disabled={pending}>
      {pending ? "Đang đăng xuất…" : "Đăng xuất"}
    </Button>
  );
}
