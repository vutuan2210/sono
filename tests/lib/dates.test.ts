import { describe, expect, it } from "vitest";
import { formatYmd, maskDmy, parseDmy } from "@/lib/dates";

describe("ngày hiển thị DD-MM-YYYY", () => {
  it("formatYmd đổi YYYY-MM-DD sang DD-MM-YYYY", () => {
    expect(formatYmd("2027-01-05")).toBe("05-01-2027");
    expect(formatYmd("2026-12-31")).toBe("31-12-2026");
  });

  it("parseDmy đọc DD-MM-YYYY (và 5/1/2027, 05.01.2027) thành YYYY-MM-DD", () => {
    expect(parseDmy("05-01-2027")).toBe("2027-01-05");
    expect(parseDmy("5/1/2027")).toBe("2027-01-05");
    expect(parseDmy(" 05.01.2027 ")).toBe("2027-01-05");
    expect(parseDmy("29-02-2028")).toBe("2028-02-29"); // năm nhuận
  });

  it("parseDmy từ chối ngày không có thật hoặc sai dạng", () => {
    for (const bad of ["31-02-2027", "29-02-2027", "00-01-2027", "05-13-2027", "2027-01-05", "05-01-27", "", "abc", "05-01-2027x"]) {
      expect(parseDmy(bad), bad).toBeNull();
    }
  });

  it("parseDmy rồi formatYmd quay về đúng chuỗi đã gõ", () => {
    expect(formatYmd(parseDmy("09-03-2027")!)).toBe("09-03-2027");
  });

  it("maskDmy tự chèn gạch khi gõ liền số, không chen ngang khi người dùng tự gõ dấu hoặc đang xóa", () => {
    const type = (keys: string) => [...keys].reduce((text, k) => maskDmy(text + k, text), "");
    expect(type("02012027")).toBe("02-01-2027");
    expect(type("02-01-2027")).toBe("02-01-2027");
    expect(parseDmy(type("5/1/2027"))).toBe("2027-01-05");
    expect(maskDmy("02012027", "")).toBe("02-01-2027"); // dán
    expect(maskDmy("02-", "02-0")).toBe("02-"); // đang xóa
  });
});
