import Link from "next/link";
import { LogoutButton } from "@/components/auth/logout-button";
import { getCurrentUser } from "@/server/services/access";

/** Tên người đang đăng nhập và nút đăng xuất, nằm ở góc phải thanh trên. Đọc cookie nên phải đặt trong <Suspense>. */
export async function UserMenu() {
  const session = await getCurrentUser();
  if (!session) return null;
  return (
    <div className="flex items-center gap-1">
      <Link href="/profile" className="inline-flex min-h-11 max-w-28 items-center rounded-lg px-2 text-body font-medium hover:underline focus-visible:outline-white sm:max-w-48">
        <span className="truncate">{session.user.name}</span>
      </Link>
      <LogoutButton />
    </div>
  );
}
