import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";
import { ResetOnLeave } from "@/components/reset-on-leave";
import { safeNext } from "@/lib/safe-next";
import { getCurrentUser } from "@/server/services/access";

export const metadata: Metadata = { title: "Đăng nhập" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  // searchParams và cookie là dữ liệu theo từng request, nên phải đọc trong <Suspense>
  // để phần còn lại của trang vẫn được dựng sẵn (Cache Components).
  return (
    <Suspense fallback={null}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginContent({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const next = safeNext((await searchParams).next);
  // Đã đăng nhập thật (kiểm trong DB, không chỉ có cookie) thì khỏi hiện form.
  if (await getCurrentUser()) redirect(next);
  return (
    <>
      <h1 className="font-heading text-h1 font-bold tracking-tight text-balance">Đăng nhập</h1>
      <p className="mt-1 mb-6 text-body text-chi-nhat">Xem ai nợ ai trong nhóm của bạn.</p>
      <ResetOnLeave>
        <LoginForm next={next} />
      </ResetOnLeave>
    </>
  );
}
