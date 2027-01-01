import { describe, expect, it } from "vitest";
import { todayInVietnam } from "@/lib/dates";
import { addMonths } from "@/domain/stats";
import { statsQuery } from "@/schemas/stats";

describe("statsQuery", () => {
  const now = todayInVietnam().slice(0, 7);

  it("không có gì: 6 tháng gần nhất, tới tháng này", () => {
    expect(statsQuery.parse({})).toEqual({ from: addMonths(now, -5), to: now });
  });

  it("chỉ có to: 6 tháng tới to; chỉ có from: tới tháng này", () => {
    expect(statsQuery.parse({ to: "2026-12" })).toEqual({ from: "2026-07", to: "2026-12" });
    expect(statsQuery.parse({ from: addMonths(now, -2) })).toEqual({ from: addMonths(now, -2), to: now });
  });

  it("nhận khoảng hợp lệ, gồm cả đúng 24 tháng", () => {
    expect(statsQuery.parse({ from: "2026-11", to: "2026-12" })).toEqual({ from: "2026-11", to: "2026-12" });
    expect(statsQuery.safeParse({ from: "2025-01", to: "2026-12" }).success).toBe(true);
  });

  it("từ chối: sai dạng, from sau to, quá 24 tháng, khóa lạ", () => {
    for (const bad of [{ from: "2026-13" }, { from: "2026-1" }, { from: "2026-12-01" }, { to: "abc" }, { from: "2027-02", to: "2027-01" }, { from: "2024-12", to: "2026-12" }, { foo: "1" }]) {
      expect(statsQuery.safeParse(bad).success, JSON.stringify(bad)).toBe(false);
    }
  });
});
