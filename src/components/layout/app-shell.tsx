import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { UserMenu } from "@/components/auth/user-menu";

/** Khung chung các màn sau đăng nhập: thanh trên màu mực xanh liền với dải tiêu đề (`PageTop`), nội dung nằm trên các tờ giấy (`sheet`). */
export function AppShell({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only rounded-lg bg-white text-muc focus:not-sr-only focus:px-4 focus:py-2 focus:fixed focus:top-2 focus:left-2 focus:z-50"
      >
        Bỏ qua, tới nội dung chính
      </a>
      <header className="bg-muc text-white">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" translate="no" className="inline-flex min-h-11 items-center font-heading text-title font-bold whitespace-nowrap focus-visible:outline-white">
            Sổ nợ nhóm
          </Link>
          <div className="flex items-center gap-2">
            {actions}
            <Suspense fallback={null}>
              <UserMenu />
            </Suspense>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring mx-auto w-full max-w-5xl flex-1 px-4 pb-16 sm:px-6">{children}</main>
    </div>
  );
}
