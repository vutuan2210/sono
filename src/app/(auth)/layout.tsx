import type { ReactNode } from "react";

/** Khung cho trang khách (đăng nhập, đăng ký): không có thanh người dùng, nội dung căn giữa theo chiều ngang. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-10">
      <p translate="no" className="font-heading text-title font-bold text-chi">Sổ nợ nhóm</p>
      {children}
    </main>
  );
}
