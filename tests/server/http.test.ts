import { describe, expect, it } from "vitest";
import { z } from "zod";
import { handler, parseJson } from "@/server/http";
import { AppError } from "@/server/services/errors";

const req = (method: string, headers: Record<string, string>, body?: string) =>
  new Request("http://localhost:3000/api/x", { method, headers, body });

const ok = handler(async () => Response.json({ ok: true }));

describe("handler + assertSameOrigin", () => {
  it("cho qua GET không cần Origin", async () => {
    expect((await ok(req("GET", { host: "localhost:3000" }), {})).status).toBe(200);
  });

  it("cho qua POST cùng origin", async () => {
    const r = await ok(req("POST", { host: "localhost:3000", origin: "http://localhost:3000" }), {});
    expect(r.status).toBe(200);
  });

  it.each([
    ["khác origin", { host: "localhost:3000", origin: "http://evil.com" }],
    ["thiếu Origin", { host: "localhost:3000" }],
    ["Origin hỏng", { host: "localhost:3000", origin: "null" }],
    ["giả x-forwarded-host", { host: "localhost:3000", origin: "http://evil.com", "x-forwarded-host": "evil.com" }],
  ])("chặn POST %s → 403 BAD_ORIGIN", async (_, headers) => {
    const r = await ok(req("POST", headers), {});
    expect(r.status).toBe(403);
    expect((await r.json()).error.code).toBe("BAD_ORIGIN");
  });

  it("chuyển AppError thành JSON đúng định dạng", async () => {
    const h = handler(async () => {
      throw new AppError("SHARE_SUM_MISMATCH", "Tổng phần chia khác tổng bill", { participants: "lệch" });
    });
    const r = await h(req("GET", { host: "localhost:3000" }), {});
    expect(r.status).toBe(422);
    expect(await r.json()).toEqual({
      error: { code: "SHARE_SUM_MISMATCH", message: "Tổng phần chia khác tổng bill", fields: { participants: "lệch" } },
    });
  });

  it("ẩn chi tiết lỗi lạ sau 500", async () => {
    const h = handler(async () => {
      throw new Error("password=secret");
    });
    const origError = console.error;
    console.error = () => {};
    const r = await h(req("GET", { host: "localhost:3000" }), {});
    console.error = origError;
    expect(r.status).toBe(500);
    expect(JSON.stringify(await r.json())).not.toContain("secret");
  });

  it("ném lại lỗi điều khiển luồng của Next (redirect, dừng prerender) thay vì đổi thành 500", async () => {
    for (const digest of ["NEXT_REDIRECT;replace;/login;307;", "NEXT_NOT_FOUND", "HANGING_PROMISE_REJECTION", "DYNAMIC_SERVER_USAGE"]) {
      const control = Object.assign(new Error("điều khiển luồng"), { digest });
      const h = handler(async () => {
        throw control;
      });
      await expect(h(req("GET", { host: "localhost:3000" }), {})).rejects.toBe(control);
    }
  });

  it("lỗi có digest khác vẫn là 500 bình thường", async () => {
    const h = handler(async () => {
      throw Object.assign(new Error("x"), { digest: "123456" });
    });
    const origError = console.error;
    console.error = () => {};
    const r = await h(req("GET", { host: "localhost:3000" }), {});
    console.error = origError;
    expect(r.status).toBe(500);
  });
});

describe("parseJson", () => {
  const schema = z.object({ name: z.string().min(1) }).strict();
  const h = handler(async (r: Request) => Response.json(await parseJson(r, schema)));
  const headers = { host: "localhost:3000", origin: "http://localhost:3000" };
  const post = (body: string) => req("POST", { ...headers, "content-type": "application/json" }, body);

  it.each([
    ["thiếu Content-Type", {}],
    ["text/plain", { "content-type": "text/plain" }],
    ["form-urlencoded", { "content-type": "application/x-www-form-urlencoded" }],
  ])("trả 415 khi %s", async (_name, extra) => {
    const r = await h(req("POST", { ...headers, ...extra }, JSON.stringify({ name: "A" })), {});
    expect(r.status).toBe(415);
    expect((await r.json()).error.code).toBe("UNSUPPORTED_TYPE");
  });

  it("chấp nhận application/json kèm charset, hoa thường tùy ý", async () => {
    const r = await h(req("POST", { ...headers, "content-type": "Application/JSON; charset=utf-8" }, JSON.stringify({ name: "A" })), {});
    expect(r.status).toBe(200);
  });

  it("trả 400 khi JSON hỏng", async () => {
    expect((await h(post("{"), {})).status).toBe(400);
  });

  it("trả 400 kèm fields khi sai schema hoặc có trường lạ", async () => {
    const r = await h(post(JSON.stringify({ name: "", extra: 1 })), {});
    const body = await r.json();
    expect(r.status).toBe(400);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(Object.keys(body.error.fields).length).toBeGreaterThan(0);
  });

  it("trả dữ liệu khi hợp lệ", async () => {
    const r = await h(post(JSON.stringify({ name: "A" })), {});
    expect(await r.json()).toEqual({ name: "A" });
  });
});
