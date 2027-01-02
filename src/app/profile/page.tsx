import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ChangePasswordForm, ProfileForm } from "@/components/auth/profile-forms";
import { AppShell } from "@/components/layout/app-shell";
import { SheetSkeleton } from "@/components/layout/page-skeleton";
import { PageTop } from "@/components/layout/page-top";
import { ResetOnLeave } from "@/components/reset-on-leave";
import { getCurrentUser } from "@/server/services/access";

export const metadata: Metadata = { title: "Hồ sơ" };

export default function ProfilePage() {
  return (
    <AppShell>
      <PageTop back={{ href: "/", label: "Nhóm của bạn" }} title="Hồ sơ" />
      <Suspense fallback={<SheetSkeleton />}>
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
    <div className="sheet -mt-12 max-w-2xl">
      <p className="text-body text-chi-nhat">{user.email}</p>

      <section className="mt-8" aria-labelledby="info">
        <h2 id="info" className="mb-4 text-title font-semibold">
          Thông tin của bạn
        </h2>
        <ResetOnLeave>
          <ProfileForm name={user.name} phone={user.phone ?? ""} />
        </ResetOnLeave>
      </section>

      <section className="mt-10 border-t border-oli pt-8" aria-labelledby="password">
        <h2 id="password" className="mb-4 text-title font-semibold">
          Đổi mật khẩu
        </h2>
        <ResetOnLeave>
          <ChangePasswordForm />
        </ResetOnLeave>
      </section>
    </div>
  );
}
