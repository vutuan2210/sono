import { describe, expect, it } from "vitest";
import { changePasswordSchema, loginSchema, registerSchema, updateProfileSchema } from "@/schemas/auth";

const base = { email: "a@x.vn", password: "matkhau123", name: "Nam" };

describe("registerSchema", () => {
  it("chuẩn hóa email: bỏ khoảng trắng, đổi chữ thường", () => {
    const r = registerSchema.parse({ ...base, email: "  NAM.Test@Example.COM  " });
    expect(r.email).toBe("nam.test@example.com");
  });

  it("từ chối email sai định dạng", () => {
    expect(registerSchema.safeParse({ ...base, email: "khong-phai-email" }).success).toBe(false);
  });

  it("mật khẩu dưới 8 ký tự bị từ chối", () => {
    expect(registerSchema.safeParse({ ...base, password: "1234567" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "12345678" }).success).toBe(true);
  });

  it("giới hạn 72 BYTE, không phải 72 ký tự", () => {
    expect(registerSchema.safeParse({ ...base, password: "a".repeat(72) }).success).toBe(true);
    expect(registerSchema.safeParse({ ...base, password: "a".repeat(73) }).success).toBe(false);
    // 30 chữ "ệ" = 30 ký tự nhưng 90 byte (mỗi chữ 3 byte): vượt giới hạn dù chưa tới 72 ký tự.
    expect(registerSchema.safeParse({ ...base, password: "ệ".repeat(30) }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "ệ".repeat(24) }).success).toBe(true); // đúng 72 byte
  });

  it("tên bắt buộc, cắt khoảng trắng, tối đa 60 ký tự", () => {
    expect(registerSchema.safeParse({ ...base, name: "   " }).success).toBe(false);
    expect(registerSchema.parse({ ...base, name: "  Nam  " }).name).toBe("Nam");
    expect(registerSchema.safeParse({ ...base, name: "a".repeat(61) }).success).toBe(false);
  });

  it("số điện thoại tùy chọn; chuỗi rỗng thành undefined; chữ cái bị từ chối", () => {
    expect(registerSchema.parse(base).phone).toBeUndefined();
    expect(registerSchema.parse({ ...base, phone: "" }).phone).toBeUndefined();
    expect(registerSchema.parse({ ...base, phone: "0901 234 567" }).phone).toBe("0901 234 567");
    expect(registerSchema.safeParse({ ...base, phone: "abc" }).success).toBe(false);
  });

  it("trường lạ bị từ chối (.strict)", () => {
    expect(registerSchema.safeParse({ ...base, role: "OWNER" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, passwordHash: "x" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, id: "x" }).success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("chuẩn hóa email, không áp luật độ dài tối thiểu cho mật khẩu", () => {
    expect(loginSchema.parse({ email: " A@X.vn ", password: "x" })).toEqual({ email: "a@x.vn", password: "x" });
  });
  it("mật khẩu rỗng hoặc quá dài bị từ chối, trường lạ bị từ chối", () => {
    expect(loginSchema.safeParse({ email: "a@x.vn", password: "" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@x.vn", password: "a".repeat(201) }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@x.vn", password: "x", remember: true }).success).toBe(false);
  });
});

describe("changePasswordSchema / updateProfileSchema", () => {
  it("mật khẩu mới theo cùng luật 8 ký tự và 72 byte", () => {
    expect(changePasswordSchema.safeParse({ currentPassword: "cu", newPassword: "short" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: "cu", newPassword: "matkhaumoi456" }).success).toBe(true);
    expect(changePasswordSchema.safeParse({ currentPassword: "cu", newPassword: "ệ".repeat(30) }).success).toBe(false);
  });
  it("hồ sơ không nhận email hay mật khẩu", () => {
    expect(updateProfileSchema.safeParse({ name: "Nam", email: "b@x.vn" }).success).toBe(false);
    expect(updateProfileSchema.safeParse({ name: "Nam" }).success).toBe(true);
  });
});
