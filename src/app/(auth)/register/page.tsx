import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { RegisterForm } from "@/components/auth/register-form";
import { ResetOnLeave } from "@/components/reset-on-leave";
import { safeNext } from "@/lib/safe-next";
import { getCurrentUser } from "@/server/services/access";

export const metadata: Metadata = { title: "Đăng ký" };

export default function RegisterPage({ searchParams }: PageProps<"/register">) {
  return (
    <Suspense fallback={null}>
      <RegisterContent searchParams={searchParams} />
    </Suspense>
  );
}

async function RegisterContent({ searchParams }: { searchParams: PageProps<"/register">["searchParams"] }) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentUser()) redirect(next);
  return (
    <>
      <h1 className="font-heading text-h1 font-bold tracking-tight text-balance">Tạo tài khoản</h1>
      <p className="mt-1 mb-6 text-body text-chi-nhat">Chỉ mất một phút. Sau đó tạo nhóm hoặc vào nhóm bằng mã mời.</p>
      <ResetOnLeave>
        <RegisterForm next={next} />
      </ResetOnLeave>
    </>
  );
}
