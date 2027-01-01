import { describe, expect, it } from "vitest";
import { hashPassword, verifyAgainstDummy, verifyPassword } from "@/server/auth/password";

describe("password (bcryptjs)", () => {
  it("băm rồi so sánh đúng, sai thì false", async () => {
    const hash = await hashPassword("matkhau123");
    expect(hash).not.toContain("matkhau123");
    expect(hash.startsWith("$2")).toBe(true);
    expect(await verifyPassword("matkhau123", hash)).toBe(true);
    expect(await verifyPassword("matkhau124", hash)).toBe(false);
  });

  it("cùng mật khẩu băm hai lần cho hai kết quả khác nhau (có salt)", async () => {
    expect(await hashPassword("matkhau123")).not.toBe(await hashPassword("matkhau123"));
  });

  it("dùng cost 12", async () => {
    expect(await hashPassword("matkhau123")).toMatch(/^\$2[aby]\$12\$/);
  });

  it("verifyAgainstDummy luôn trả false", async () => {
    expect(await verifyAgainstDummy("bat-ky")).toBe(false);
  });
});
