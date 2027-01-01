import Link from "next/link";
import { LogoutButton } from "@/components/auth/logout-button";
import { getCurrentUser } from "@/server/services/access";

/** Tên người đang đăng nhập và nút đăng xuất, nằm ở góc phải thanh trên. Đọc cookie nên phải đặt trong <Suspense>. */
export async function UserMenu() {
  const session = await getCurrentUser();
  if (!session) return null;
  return (
    <div className="flex items-center gap-1">
      <Link href="/profile" className="max-w-40 truncate rounded-lg px-2 py-1 text-body font-medium text-chi hover:underline">
        {session.user.name}
      </Link>
      <LogoutButton />
    </div>
  );
}
