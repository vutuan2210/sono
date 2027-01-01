import "server-only";
import { Prisma } from "@prisma/client";
import type { ChangePasswordInput, LoginInput, RegisterInput, UpdateProfileInput } from "@/schemas/auth";
import { hashPassword, verifyAgainstDummy, verifyPassword } from "../auth/password";
import { loginLimiter, passwordLimiter } from "../auth/rate-limit";
import { PUBLIC_USER_SELECT, createSession, deleteSessionByToken, type PublicUser } from "../auth/session";
import { prisma } from "../db";
import { AppError, rateLimited } from "./errors";

const WRONG_LOGIN = "Email hoặc mật khẩu không đúng.";

/** Đăng ký: tạo tài khoản và đăng nhập luôn. */
export async function register(input: RegisterInput, userAgent: string | null) {
  const passwordHash = await hashPassword(input.password);
  let user: PublicUser;
  try {
    user = await prisma.user.create({
      // Dựng `data` từng trường một (không truyền thẳng input), để trường lạ không lọt vào DB.
      data: { email: input.email, passwordHash, name: input.name, phone: input.phone ?? null },
      select: PUBLIC_USER_SELECT,
    });
  } catch (err) {
    // Hai yêu cầu cùng email chạy song song đều qua được bước "kiểm tra email trống",
    // nên dựa vào ràng buộc UNIQUE của DB (mã P2002) mới là chỗ chặn chắc chắn.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError("EMAIL_TAKEN", "Email này đã được đăng ký.", { email: "Email này đã được đăng ký." });
    }
    throw err;
  }
  const session = await createSession(user.id, userAgent);
  return { user, session };
}

/** Đăng nhập. `oldToken` là cookie phiên cũ của trình duyệt (nếu có), được xóa để không tồn đọng. */
export async function login(input: LoginInput, userAgent: string | null, oldToken: string | undefined) {
  const key = input.email;
  const locked = loginLimiter.retryAfterSeconds(key);
  if (locked > 0) throw rateLimited(locked);

  const found = await prisma.user.findUnique({
    where: { email: input.email },
    select: { ...PUBLIC_USER_SELECT, passwordHash: true },
  });
  const ok = found ? await verifyPassword(input.password, found.passwordHash) : await verifyAgainstDummy(input.password);

  if (!found || !ok) {
    const lockedNow = loginLimiter.recordFailure(key);
    if (lockedNow > 0) throw rateLimited(lockedNow);
    throw new AppError("INVALID_CREDENTIALS", WRONG_LOGIN);
  }

  loginLimiter.reset(key);
  await deleteSessionByToken(oldToken);
  // Mỗi lần đăng nhập tạo phiên MỚI với token mới (chống session fixation).
  const session = await createSession(found.id, userAgent);
  const user: PublicUser = { id: found.id, email: found.email, name: found.name, phone: found.phone };
  return { user, session };
}

export async function logout(token: string | undefined): Promise<void> {
  await deleteSessionByToken(token);
}

export async function updateProfile(userId: string, input: UpdateProfileInput): Promise<PublicUser> {
  return prisma.user.update({
    where: { id: userId },
    data: { name: input.name, phone: input.phone ?? null },
    select: PUBLIC_USER_SELECT,
  });
}

/** Đổi mật khẩu: giữ phiên hiện tại, xóa mọi phiên khác (máy lạ đang đăng nhập bị đá ra). */
export async function changePassword(userId: string, currentSessionId: string, input: ChangePasswordInput) {
  const key = `pw:${userId}`;
  const locked = passwordLimiter.retryAfterSeconds(key);
  if (locked > 0) throw rateLimited(locked);

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!user || !(await verifyPassword(input.currentPassword, user.passwordHash))) {
    const lockedNow = passwordLimiter.recordFailure(key);
    if (lockedNow > 0) throw rateLimited(lockedNow);
    throw new AppError("WRONG_PASSWORD", "Mật khẩu hiện tại không đúng.", {
      currentPassword: "Mật khẩu hiện tại không đúng.",
    });
  }
  passwordLimiter.reset(key);

  const passwordHash = await hashPassword(input.newPassword);
  // Hai việc phải cùng thành công hoặc cùng thất bại: nếu chỉ đổi hash mà không xóa phiên khác thì phiên cũ vẫn sống.
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    prisma.session.deleteMany({ where: { userId, id: { not: currentSessionId } } }),
  ]);
}
