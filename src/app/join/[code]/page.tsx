import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { JoinButton } from "@/components/groups/join-button";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageTop } from "@/components/layout/page-top";
import { buttonVariants } from "@/components/ui/button";
import { requirePageUser } from "@/server/services/access";
import { AppError } from "@/server/services/errors";
import { previewInvite } from "@/server/services/group.service";

export const metadata: Metadata = { title: "Lời mời vào nhóm" };

export default function JoinPage({ params }: PageProps<"/join/[code]">) {
  return (
    <AppShell>
      <Suspense fallback={<PageSkeleton />}>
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
          <PageTop title={err.code === "NOT_FOUND" ? "Mã mời không dùng được" : "Thử lại sau"} />
          <div className="sheet -mt-12 max-w-2xl">
          <p className="text-body text-chi-nhat">
            {err.code === "NOT_FOUND"
              ? "Mã mời sai hoặc đã được trưởng nhóm đổi. Hãy xin link mới."
              : err.message}
          </p>
          <Link href="/" className={buttonVariants({ variant: "outline", className: "mt-6" })}>
            Về trang nhóm của bạn
          </Link>
          </div>
        </>
      );
    }
    throw err;
  }

  return (
    <>
      <PageTop title={preview.name}>Bạn được mời vào nhóm này</PageTop>
      <div className="sheet -mt-12 max-w-2xl">
      <p className="text-body">Nhóm đang có {preview.memberCount} người.</p>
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
      </div>
    </>
  );
}
