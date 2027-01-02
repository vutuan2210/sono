"use client";

import { Fragment, useLayoutEffect, useState, type ReactNode } from "react";

/**
 * Dựng lại form từ đầu mỗi khi người dùng rời trang.
 * Vì sao cần: với Cache Components, Next không gỡ trang cũ mà GIẤU nó đi và giữ nguyên state. Lưu bill xong bấm "Thêm bill"
 * lần nữa thì form vẫn còn nguyên bill vừa lưu, bấm Lưu là thành bill trùng.
 * Cách làm: lúc trang bị giấu, React chạy hàm dọn dẹp của effect; ở đó ta đổi `key` để lần hiện sau là một form mới.
 */
export function ResetOnLeave({ children }: { children: ReactNode }) {
  const [round, setRound] = useState(0);
  useLayoutEffect(() => () => setRound((n) => n + 1), []);
  return <Fragment key={round}>{children}</Fragment>;
}
