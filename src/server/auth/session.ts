import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/session-cookie";
import { prisma } from "../db";

const TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** Chỉ ghi lastSeenAt khi đã cũ hơn mức này, để mỗi lần tải trang không phải ghi DB. */
const TOUCH_AFTER_MS = 60 * 60 * 1000;

/** Thông tin người dùng được phép trả ra ngoài. KHÔNG có passwordHash. Dùng chung cho mọi response. */
export const PUBLIC_USER_SELECT = { id: true, email: true, name: true, phone: true } as const;
export type PublicUser = { id: string; email: string; name: string; phone: string | null };

/** DB chỉ lưu băm của token: kẻ đọc được DB cũng không dùng lại được phiên. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export async function createSession(userId: string, userAgent: string | null) {
  const token = generateToken();
  const expiresAt = new Date(Date.now() + TTL_MS);
  await prisma.session.create({
    data: { id: hashToken(token), userId, expiresAt, userAgent: userAgent?.slice(0, 300) ?? null },
  });
  return { token, expiresAt };
}

export interface ActiveSession {
  sessionId: string;
  user: PublicUser;
}

/** Tìm phiên theo token trong cookie. Hết hạn thì xóa dòng đó và coi như chưa đăng nhập. */
export async function findSession(token: string | undefined): Promise<ActiveSession | null> {
  if (!token) return null;
  const id = hashToken(token);
  const session = await prisma.session.findUnique({
    where: { id },
    select: { expiresAt: true, lastSeenAt: true, user: { select: PUBLIC_USER_SELECT } },
  });
  if (!session) return null;
  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.session.deleteMany({ where: { id } });
    return null;
  }
  if (Date.now() - session.lastSeenAt.getTime() > TOUCH_AFTER_MS) {
    await prisma.session.updateMany({ where: { id }, data: { lastSeenAt: new Date() } });
  }
  return { sessionId: id, user: session.user };
}

export async function deleteSessionByToken(token: string | undefined): Promise<void> {
  if (!token) return;
  await prisma.session.deleteMany({ where: { id: hashToken(token) } });
}

// ---- Cookie ----

export async function readSessionToken(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, // JavaScript trên trang không đọc được, nên XSS không ăn cắp được phiên
    sameSite: "lax", // không gửi kèm khi trang khác gửi POST tới app (lớp chống CSRF thứ nhất)
    secure: process.env.COOKIE_SECURE === "true", // tắt khi demo qua http://192.168.x.x trên điện thoại
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
