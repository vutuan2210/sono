import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { SESSION_COOKIE } from "@/lib/session-cookie";

const PUBLIC_PATHS = new Set(["/login", "/register"]);

/**
 * Chỉ chuyển người CHƯA CÓ cookie phiên về trang đăng nhập, cho đỡ phải render trang rồi mới đuổi.
 * KHÔNG phải lớp bảo mật: proxy chỉ thấy cookie có tồn tại, không biết nó còn hợp lệ không
 * (muốn biết phải hỏi DB, mà proxy không được đụng Prisma). Kiểm quyền thật nằm trong service.
 * API (/api/*) không đi qua đây: API trả JSON 401, không bao giờ chuyển hướng.
 */
export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (PUBLIC_PATHS.has(pathname) || req.cookies.has(SESSION_COOKIE)) return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  const next = safeNext(pathname + search);
  if (next !== "/") url.searchParams.set("next", next);
  return NextResponse.redirect(url);
}

export const config = {
  // Bỏ qua: API, tài nguyên của Next, và mọi file có đuôi (ảnh, font, favicon...).
  matcher: ["/((?!api|_next/static|_next/image|.*\\..*).*)"],
};
