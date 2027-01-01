import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ChangePasswordForm, ProfileForm } from "@/components/auth/profile-forms";
import { AppShell } from "@/components/layout/app-shell";
import { getCurrentUser } from "@/server/services/access";

export const metadata: Metadata = { title: "Hồ sơ" };

export default function ProfilePage() {
  return (
    <AppShell>
      <h1 className="font-heading text-h1 font-bold tracking-tight text-balance">Hồ sơ</h1>
      <Suspense fallback={null}>
        <ProfileContent />
      </Suspense>
    </AppShell>
  );
}

async function ProfileContent() {
  const session = await getCurrentUser();
  if (!session) redirect("/login?next=/profile");
  const { user } = session;
  return (
    <>
      <p className="mt-1 text-body text-chi-nhat">{user.email}</p>

      <section className="mt-8" aria-labelledby="info">
        <h2 id="info" className="mb-4 text-title font-semibold">
          Thông tin của bạn
        </h2>
        <ProfileForm name={user.name} phone={user.phone ?? ""} />
      </section>

      <section className="mt-10 border-t border-oli pt-8" aria-labelledby="password">
        <h2 id="password" className="mb-4 text-title font-semibold">
          Đổi mật khẩu
        </h2>
        <ChangePasswordForm />
      </section>
    </>
  );
}
