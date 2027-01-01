import { describe, expect, it } from "vitest";
import { checkReceiptFile, RECEIPT_MAX_BYTES } from "@/lib/receipt-file";

const file = (type: string, size: number) => new File([new Uint8Array(size)], "a", { type });

describe("checkReceiptFile (kiểm sớm ở trình duyệt)", () => {
  it("nhận JPEG, PNG, WebP đúng cỡ, kể cả đúng 5 MB", () => {
    for (const t of ["image/jpeg", "image/png", "image/webp"]) expect(checkReceiptFile(file(t, 1000))).toBeNull();
    expect(checkReceiptFile(file("image/png", RECEIPT_MAX_BYTES))).toBeNull();
  });
  it("từ chối SVG và loại khác", () => {
    expect(checkReceiptFile(file("image/svg+xml", 10))).toMatch(/JPEG, PNG hoặc WebP/);
    expect(checkReceiptFile(file("application/pdf", 10))).not.toBeNull();
  });
  it("từ chối file quá 5 MB (lệch 1 byte cũng bị)", () => {
    expect(checkReceiptFile(file("image/jpeg", RECEIPT_MAX_BYTES + 1))).toMatch(/5 MB/);
  });
});
