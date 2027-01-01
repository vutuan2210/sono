import { describe, expect, it } from "vitest";
import { DomainError } from "@/domain/errors";
import { MAX_AMOUNT, assertMoney, priorityOrder } from "@/domain/money";

const codeOf = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof DomainError ? e.code : "NOT_DOMAIN_ERROR";
  }
  return "NO_ERROR";
};

describe("assertMoney", () => {
  it.each([1, 100_000, MAX_AMOUNT])("chấp nhận %d", (v) => {
    expect(codeOf(() => assertMoney(v))).toBe("NO_ERROR");
  });

  it.each([0, -5, 1.5, NaN, Infinity, MAX_AMOUNT + 1])("từ chối %d", (v) => {
    expect(codeOf(() => assertMoney(v))).toBe("INVALID_AMOUNT");
  });
});

describe("priorityOrder", () => {
  it("người trả đứng đầu, còn lại theo id tăng dần", () => {
    expect(priorityOrder(["c", "a", "b"], "b")).toEqual(["b", "a", "c"]);
  });

  it("người trả không tham gia thì chỉ sắp theo id", () => {
    expect(priorityOrder(["c", "a", "b"], "z")).toEqual(["a", "b", "c"]);
  });

  it("không phụ thuộc thứ tự đầu vào", () => {
    expect(priorityOrder(["a", "b", "c"], "c")).toEqual(priorityOrder(["b", "c", "a"], "c"));
  });

  it("báo lỗi khi danh sách rỗng hoặc có người trùng", () => {
    expect(codeOf(() => priorityOrder([], "a"))).toBe("NO_PARTICIPANTS");
    expect(codeOf(() => priorityOrder(["a", "a"], "a"))).toBe("DUPLICATE_PARTICIPANT");
  });
});
