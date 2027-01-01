import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { AppError } from "@/server/services/errors";
import { detectImageType, toReceiptWebp } from "@/server/storage/image";

const make = (fmt: "jpeg" | "png" | "webp", w = 200, h = 100) =>
  sharp({ create: { width: w, height: h, channels: 3, background: { r: 200, g: 30, b: 30 } } })
    [fmt]()
    .toBuffer();

const rejects = async (p: Promise<unknown>, code: string) => {
  const err = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(AppError);
  expect((err as AppError).code).toBe(code);
};

describe("detectImageType (magic bytes)", () => {
  it("nhận JPEG, PNG, WebP bằng byte đầu, không cần tên file", async () => {
    expect(detectImageType(await make("jpeg"))).toBe("jpeg");
    expect(detectImageType(await make("png"))).toBe("png");
    expect(detectImageType(await make("webp"))).toBe("webp");
  });
  it("từ chối SVG, HTML, file rỗng, và file chỉ có đúng chữ RIFF", () => {
    const enc = (s: string) => new TextEncoder().encode(s);
    expect(detectImageType(enc('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'))).toBeNull();
    expect(detectImageType(enc("<html></html>"))).toBeNull();
    expect(detectImageType(new Uint8Array())).toBeNull();
    expect(detectImageType(enc("RIFFxxxxWAVE"))).toBeNull(); // RIFF nhưng là âm thanh WAV
  });
});

describe("toReceiptWebp", () => {
  it("đổi JPEG, PNG thành WebP", async () => {
    for (const fmt of ["jpeg", "png"] as const) {
      const out = await toReceiptWebp(await make(fmt));
      expect(detectImageType(out)).toBe("webp");
    }
  });
  it("thu nhỏ ảnh lớn về cạnh dài tối đa 1600, không phóng to ảnh nhỏ", async () => {
    const big = await toReceiptWebp(await make("jpeg", 3200, 1600));
    expect(await sharp(big).metadata()).toMatchObject({ width: 1600, height: 800 });
    const small = await toReceiptWebp(await make("png", 300, 200));
    expect(await sharp(small).metadata()).toMatchObject({ width: 300, height: 200 });
  });
  it("xóa EXIF (vị trí GPS, tên máy ảnh)", async () => {
    const withExif = await sharp({ create: { width: 50, height: 50, channels: 3, background: "#fff" } })
      .jpeg()
      .withExif({ IFD0: { Make: "CameraMaker", Copyright: "secret" } })
      .toBuffer();
    expect((await sharp(withExif).metadata()).exif).toBeDefined();
    const out = await toReceiptWebp(withExif);
    expect((await sharp(out).metadata()).exif).toBeUndefined();
  });
  it("xoay ảnh theo EXIF orientation trước khi xóa EXIF", async () => {
    const rotated = await sharp({ create: { width: 200, height: 100, channels: 3, background: "#fff" } })
      .jpeg()
      .withMetadata({ orientation: 6 }) // 6 = cần xoay 90 độ
      .toBuffer();
    const out = await sharp(await toReceiptWebp(rotated)).metadata();
    expect(out).toMatchObject({ width: 100, height: 200 });
  });
  it("từ chối SVG (415) và file giả dạng ảnh", async () => {
    await rejects(toReceiptWebp(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'/>")), "UNSUPPORTED_TYPE");
    const fake = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("không phải ảnh thật")]);
    await rejects(toReceiptWebp(fake), "UNSUPPORTED_TYPE"); // qua được magic bytes nhưng sharp giải mã không ra
  });
  it("từ chối ảnh quá nhiều điểm ảnh (chống bom giải nén) bằng 413", async () => {
    const huge = await sharp({ create: { width: 6000, height: 5000, channels: 3, background: "#000" } }).png({ compressionLevel: 9 }).toBuffer();
    expect(huge.byteLength).toBeLessThan(5 * 1024 * 1024); // file nhỏ nhưng 30 triệu điểm ảnh
    await rejects(toReceiptWebp(huge), "FILE_TOO_LARGE");
  });
});
