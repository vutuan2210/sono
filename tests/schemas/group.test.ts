import { describe, expect, it } from "vitest";
import { createGroupSchema, inviteCodeParam, updateGroupSchema } from "@/schemas/group";

describe("tên nhóm", () => {
  it("cắt khoảng trắng hai đầu", () => {
    expect(createGroupSchema.parse({ name: "  Phòng 304  " })).toEqual({ name: "Phòng 304" });
  });
  it("từ chối tên rỗng, toàn khoảng trắng, hoặc dài hơn 60 ký tự", () => {
    expect(createGroupSchema.safeParse({ name: "" }).success).toBe(false);
    expect(createGroupSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(createGroupSchema.safeParse({ name: "a".repeat(61) }).success).toBe(false);
    expect(createGroupSchema.safeParse({ name: "a".repeat(60) }).success).toBe(true);
  });
  it(".strict(): trường lạ như role, inviteCode, createdById bị từ chối", () => {
    expect(createGroupSchema.safeParse({ name: "A", createdById: "x" }).success).toBe(false);
    expect(updateGroupSchema.safeParse({ name: "A", inviteCode: "AAAAAAAAAA" }).success).toBe(false);
  });
});

describe("inviteCodeParam", () => {
  it("chữ thường và khoảng trắng thừa được chuẩn hóa thành chữ HOA", () => {
    expect(inviteCodeParam.parse(" ab12cd34ef ")).toBe("AB12CD34EF");
  });
  it("từ chối mã quá ngắn, quá dài hoặc có ký tự lạ", () => {
    for (const bad of ["ABC", "A".repeat(13), "AB12-CD34E", "ÂB12CD34EF", ""]) {
      expect(inviteCodeParam.safeParse(bad).success).toBe(false);
    }
  });
});
