import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

export interface ApiError {
  code: string;
  message: string;
  fields?: Record<string, string>;
}

export type ApiResult<T> = { ok: true; status: number; data: T } | { ok: false; status: number; error: ApiError };

/**
 * Gọi API của app. Không ném lỗi: trả về kết quả để form tự hiển thị.
 * `body` là FormData (tải file) thì gửi nguyên và KHÔNG tự đặt Content-Type: trình duyệt phải tự thêm
 * `multipart/form-data; boundary=...`, đặt tay sẽ làm mất boundary và server không đọc được file.
 */
export async function apiFetch<T = unknown>(url: string, method: string, body?: unknown): Promise<ApiResult<T>> {
  try {
    const isForm = body instanceof FormData;
    const res = await fetch(url, {
      method,
      headers: body === undefined || isForm ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
    if (res.status === 204) return { ok: true, status: 204, data: undefined as T };
    const json = await res.json().catch(() => null);
    if (res.ok) return { ok: true, status: res.status, data: json as T };
    const error: ApiError = json?.error ?? { code: "INTERNAL", message: "Có lỗi xảy ra. Thử lại sau." };
    return { ok: false, status: res.status, error };
  } catch {
    return { ok: false, status: 0, error: { code: "NETWORK", message: "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại." } };
  }
}

/**
 * Gắn lỗi theo từng trường mà server trả về vào đúng ô nhập.
 * Trả về true nếu có ít nhất một lỗi được gắn vào ô; false nếu lỗi chỉ có ở mức cả form.
 */
export function applyFieldErrors<T extends FieldValues>(setError: UseFormSetError<T>, fields: Record<string, string> | undefined, known: readonly string[]): boolean {
  let applied = false;
  for (const [name, message] of Object.entries(fields ?? {})) {
    if (known.includes(name)) {
      // Đưa focus vào ô sai đầu tiên, giống lỗi kiểm tra ở trình duyệt.
      setError(name as Path<T>, { type: "server", message }, { shouldFocus: !applied });
      applied = true;
    }
  }
  return applied;
}
