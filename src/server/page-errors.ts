import "server-only";
import { notFound } from "next/navigation";
import { AppError } from "./services/errors";

/** Dùng ở trang: lỗi NOT_FOUND của service (không có nhóm, hoặc không phải thành viên) thành trang 404 của Next. */
export async function orNotFound<T>(promise: Promise<T>): Promise<T> {
  try {
    return await promise;
  } catch (err) {
    if (err instanceof AppError && err.code === "NOT_FOUND") notFound();
    throw err;
  }
}
