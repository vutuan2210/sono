/**
 * Giới hạn số lần đăng nhập sai, đếm trong bộ nhớ (không cần bảng DB).
 * Không có `server-only` để test được; file này không đụng gì của server ngoài bộ nhớ.
 *
 * Luật: tối đa MAX lần sai trong WINDOW. Lần sai thứ MAX trả 429 ngay, và cho tới khi hết cửa sổ,
 * mọi lần thử đều bị 429 KỂ CẢ khi đúng mật khẩu (nếu cho qua thì giới hạn không còn tác dụng).
 * Đăng nhập đúng thì xóa bộ đếm.
 */
export interface LimiterOptions {
  max: number;
  windowMs: number;
  /** Tiêm đồng hồ giả khi test. */
  now?: () => number;
  /** Số khóa tối đa giữ trong bộ nhớ, tránh bị đầy khi bị tấn công bằng nhiều email giả. */
  maxKeys?: number;
}

interface Entry {
  failures: number;
  resetAt: number;
}

export class FailureLimiter {
  private readonly entries = new Map<string, Entry>();
  private readonly now: () => number;
  private readonly maxKeys: number;

  constructor(private readonly opts: LimiterOptions) {
    this.now = opts.now ?? Date.now;
    this.maxKeys = opts.maxKeys ?? 10_000;
  }

  private live(key: string): Entry | undefined {
    const e = this.entries.get(key);
    if (!e) return undefined;
    if (e.resetAt <= this.now()) {
      this.entries.delete(key);
      return undefined;
    }
    return e;
  }

  /** Số giây phải chờ nếu đang bị khóa, hoặc 0 nếu được phép thử. */
  retryAfterSeconds(key: string): number {
    const e = this.live(key);
    if (!e || e.failures < this.opts.max) return 0;
    return Math.max(1, Math.ceil((e.resetAt - this.now()) / 1000));
  }

  /** Ghi nhận một lần sai. Trả về số giây bị khóa (0 nếu chưa tới ngưỡng). */
  recordFailure(key: string): number {
    const t = this.now();
    let e = this.live(key);
    if (!e) {
      if (this.entries.size >= this.maxKeys) this.sweep();
      e = { failures: 0, resetAt: t + this.opts.windowMs };
      this.entries.set(key, e);
    }
    e.failures += 1;
    return this.retryAfterSeconds(key);
  }

  reset(key: string): void {
    this.entries.delete(key);
  }

  private sweep(): void {
    const t = this.now();
    for (const [k, e] of this.entries) if (e.resetAt <= t) this.entries.delete(k);
    // Vẫn đầy (toàn khóa còn hạn): bỏ khóa cũ nhất để có chỗ.
    if (this.entries.size >= this.maxKeys) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) this.entries.delete(oldest);
    }
  }
}

// Giữ trên globalThis như db.ts: Next nạp lại module khi phát triển, nếu không thì bộ đếm bị xóa mỗi lần lưu file.
const g = globalThis as unknown as { loginLimiter?: FailureLimiter; passwordLimiter?: FailureLimiter; inviteLimiter?: FailureLimiter };

/** 5 lần sai mỗi 15 phút cho mỗi email. */
export const loginLimiter = (g.loginLimiter ??= new FailureLimiter({ max: 5, windowMs: 15 * 60_000 }));
/** Đổi mật khẩu cũng cần mật khẩu hiện tại, nên cũng phải chặn đoán mò (mỗi tài khoản). */
export const passwordLimiter = (g.passwordLimiter ??= new FailureLimiter({ max: 5, windowMs: 15 * 60_000 }));
/** Đoán mã mời: tối đa 10 mã sai mỗi 15 phút cho mỗi người dùng. Mã đúng không bị tính. */
export const inviteLimiter = (g.inviteLimiter ??= new FailureLimiter({ max: 10, windowMs: 15 * 60_000 }));
