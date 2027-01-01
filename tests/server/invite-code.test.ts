import { describe, expect, it } from "vitest";
import { INVITE_CODE_LENGTH, INVITE_CODE_PATTERN, generateInviteCode } from "@/server/groups/invite-code";

describe("generateInviteCode", () => {
  it("dài đúng 10 ký tự và khớp mẫu CHECK của DB", () => {
    for (let i = 0; i < 500; i++) {
      const code = generateInviteCode();
      expect(code).toHaveLength(INVITE_CODE_LENGTH);
      expect(code).toMatch(INVITE_CODE_PATTERN);
    }
  });

  it("không trùng nhau trong 5000 lần sinh", () => {
    const set = new Set<string>();
    for (let i = 0; i < 5000; i++) set.add(generateInviteCode());
    expect(set.size).toBe(5000);
  });

  it("dùng đủ cả chữ và số (không bị lệch về một nhóm ký tự)", () => {
    const all = Array.from({ length: 300 }, generateInviteCode).join("");
    expect(all).toMatch(/[A-Z]/);
    expect(all).toMatch(/[0-9]/);
  });
});
