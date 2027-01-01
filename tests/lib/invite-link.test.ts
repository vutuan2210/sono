import { describe, expect, it } from "vitest";
import { extractInviteCode } from "@/lib/invite-link";

describe("extractInviteCode", () => {
  it("nhận mã trần, đổi sang chữ HOA và cắt khoảng trắng", () => {
    expect(extractInviteCode("ABCDE12345")).toBe("ABCDE12345");
    expect(extractInviteCode("  abcde12345  ")).toBe("ABCDE12345");
  });

  it("lấy mã từ link đầy đủ, đường dẫn, có query hoặc hash", () => {
    expect(extractInviteCode("http://localhost:3000/join/ABCDE12345")).toBe("ABCDE12345");
    expect(extractInviteCode("https://so-no.example/join/abcde12345?utm=1#x")).toBe("ABCDE12345");
    expect(extractInviteCode("/join/ABCDE12345/")).toBe("ABCDE12345");
    expect(extractInviteCode(" http://localhost:3000/join/ABCDE12345 \n")).toBe("ABCDE12345");
  });

  it("từ chối chuỗi rỗng, quá ngắn, quá dài, có ký tự lạ", () => {
    expect(extractInviteCode("")).toBeNull();
    expect(extractInviteCode("ABC")).toBeNull();
    expect(extractInviteCode("ABCDEFGHIJKLM")).toBeNull();
    expect(extractInviteCode("ABCDE-12345")).toBeNull();
    expect(extractInviteCode("http://localhost:3000/groups/ABCDE12345")).toBeNull();
  });
});
