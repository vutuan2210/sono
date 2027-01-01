import { describe, expect, it } from "vitest";
import { FailureLimiter } from "@/server/auth/rate-limit";

function make() {
  let t = 1_000_000;
  const limiter = new FailureLimiter({ max: 5, windowMs: 15 * 60_000, now: () => t });
  return { limiter, advance: (ms: number) => (t += ms) };
}

describe("FailureLimiter", () => {
  it("4 lần sai đầu chưa khóa, lần sai thứ 5 thì khóa ngay", () => {
    const { limiter } = make();
    for (let i = 1; i <= 4; i++) expect(limiter.recordFailure("a@x.vn")).toBe(0);
    expect(limiter.retryAfterSeconds("a@x.vn")).toBe(0);
    expect(limiter.recordFailure("a@x.vn")).toBeGreaterThan(0);
    expect(limiter.retryAfterSeconds("a@x.vn")).toBeGreaterThan(0);
  });

  it("thời gian chờ tối đa bằng cửa sổ 15 phút và giảm dần", () => {
    const { limiter, advance } = make();
    for (let i = 0; i < 5; i++) limiter.recordFailure("a@x.vn");
    expect(limiter.retryAfterSeconds("a@x.vn")).toBe(900);
    advance(300_000);
    expect(limiter.retryAfterSeconds("a@x.vn")).toBe(600);
  });

  it("hết cửa sổ thì được thử lại và bộ đếm về 0", () => {
    const { limiter, advance } = make();
    for (let i = 0; i < 5; i++) limiter.recordFailure("a@x.vn");
    advance(15 * 60_000 + 1);
    expect(limiter.retryAfterSeconds("a@x.vn")).toBe(0);
    expect(limiter.recordFailure("a@x.vn")).toBe(0);
  });

  it("đăng nhập đúng (reset) xóa bộ đếm", () => {
    const { limiter } = make();
    for (let i = 0; i < 4; i++) limiter.recordFailure("a@x.vn");
    limiter.reset("a@x.vn");
    for (let i = 0; i < 4; i++) expect(limiter.recordFailure("a@x.vn")).toBe(0);
  });

  it("mỗi email đếm riêng", () => {
    const { limiter } = make();
    for (let i = 0; i < 5; i++) limiter.recordFailure("a@x.vn");
    expect(limiter.retryAfterSeconds("b@x.vn")).toBe(0);
  });

  it("không giữ quá maxKeys khóa trong bộ nhớ", () => {
    const limiter = new FailureLimiter({ max: 5, windowMs: 60_000, maxKeys: 3 });
    for (let i = 0; i < 20; i++) limiter.recordFailure(`k${i}@x.vn`);
    // @ts-expect-error đọc trường private chỉ để kiểm giới hạn bộ nhớ
    expect(limiter.entries.size).toBeLessThanOrEqual(3);
  });
});
