import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/safe-next";

describe("safeNext (chống open redirect)", () => {
  it.each(["/groups", "/groups/abc?tab=bills", "/profile#top", "/"])("cho qua đường dẫn nội bộ %s", (p) => {
    expect(safeNext(p)).toBe(p);
  });

  it.each([
    ["//evil.com", "hai dấu gạch chéo: trình duyệt hiểu là giao thức tương đối"],
    ["/\\evil.com", "gạch ngược: trình duyệt coi như gạch chéo"],
    ["http://evil.com", "URL tuyệt đối"],
    ["https://evil.com/x", "URL tuyệt đối"],
    ["javascript:alert(1)", "scheme nguy hiểm"],
    ["evil.com", "không bắt đầu bằng /"],
    ["/ok\n//evil.com", "ký tự xuống dòng"],
    ["/ok\t//evil.com", "ký tự tab"],
    ["", "rỗng"],
  ])("từ chối %j (%s)", (p) => {
    expect(safeNext(p)).toBe("/");
  });

  it("từ chối giá trị không phải chuỗi", () => {
    expect(safeNext(undefined)).toBe("/");
    expect(safeNext(null)).toBe("/");
    expect(safeNext(["/a", "//evil.com"])).toBe("/a"); // ?next=a&next=b: chỉ lấy giá trị đầu, rồi vẫn kiểm
    expect(safeNext(["//evil.com", "/a"])).toBe("/");
  });

  it("không quay lại trang đăng nhập hay đăng ký", () => {
    expect(safeNext("/login")).toBe("/");
    expect(safeNext("/login?next=/x")).toBe("/");
    expect(safeNext("/register")).toBe("/");
    expect(safeNext("/loginfoo")).toBe("/loginfoo"); // chỉ chặn đúng /login, không chặn tiền tố chữ
  });

  it("từ chối chuỗi quá dài và dùng giá trị dự phòng được chỉ định", () => {
    expect(safeNext("/" + "a".repeat(600))).toBe("/");
    expect(safeNext("//evil.com", "/groups")).toBe("/groups");
  });
});
