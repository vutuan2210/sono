import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { JoinButton } from "@/components/groups/join-button";
import { AppShell } from "@/components/layout/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { requirePageUser } from "@/server/services/access";
import { AppError } from "@/server/services/errors";
import { previewInvite } from "@/server/services/group.service";

export const metadata: Metadata = { title: "Lời mời vào nhóm" };

export default function JoinPage({ params }: PageProps<"/join/[code]">) {
  return (
    <AppShell>
      <Suspense fallback={null}>
        <JoinContent params={params} />
      </Suspense>
    </AppShell>
  );
}

async function JoinContent({ params }: { params: PageProps<"/join/[code]">["params"] }) {
  const { code } = await params;
  // Chưa đăng nhập: sang trang đăng nhập rồi quay lại đúng link mời này.
  const { user } = await requirePageUser(`/join/${encodeURIComponent(code)}`);

  // Trang này chỉ ĐỌC (GET). Việc vào nhóm xảy ra khi bấm nút, qua POST.
  let preview;
  try {
    preview = await previewInvite(user.id, code);
  } catch (err) {
    if (err instanceof AppError && (err.code === "NOT_FOUND" || err.code === "RATE_LIMITED")) {
      return (
        <>
          <h1 className="font-heading text-h1 font-bold tracking-tight text-balance">
            {err.code === "NOT_FOUND" ? "Mã mời không dùng được" : "Thử lại sau"}
          </h1>
          <p className="mt-2 text-body text-chi-nhat">
            {err.code === "NOT_FOUND"
              ? "Mã mời sai hoặc đã được trưởng nhóm đổi. Hãy xin link mới."
              : err.message}
          </p>
          <Link href="/" className={buttonVariants({ variant: "outline", className: "mt-6" })}>
            Về trang nhóm của bạn
          </Link>
        </>
      );
    }
    throw err;
  }

  return (
    <>
      <p className="text-body text-chi-nhat">Bạn được mời vào nhóm</p>
      <h1 className="font-heading text-h1 font-bold tracking-tight text-balance break-words">{preview.name}</h1>
      <p className="mt-1 text-caption text-chi-nhat">{preview.memberCount} người trong nhóm</p>
      <div className="mt-6">
        {preview.alreadyMember ? (
          <>
            <p className="mb-4 text-body">Bạn đã ở trong nhóm này rồi.</p>
            <Link href={`/groups/${preview.groupId}`} className={buttonVariants()}>
              Mở nhóm
            </Link>
          </>
        ) : (
          <JoinButton code={code} />
        )}
      </div>
    </>
  );
}
