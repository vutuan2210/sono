"use client";

import type { PointerEvent, ReactNode } from "react";

/**
 * Nghiêng nội dung theo con trỏ chuột. Chỉ ghi hai biến CSS `--tx`, `--ty` (từ -1 đến 1) lên phần tử, không setState,
 * nên rê chuột không làm React vẽ lại. Màn cảm ứng thì bỏ qua; người chọn "giảm chuyển động" thì CSS không dùng hai biến này.
 */
export function Tilt({ children, className }: { children: ReactNode; className?: string }) {
  function move(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse") return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--tx", (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
    el.style.setProperty("--ty", (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
  }
  function leave(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.style.removeProperty("--tx");
    e.currentTarget.style.removeProperty("--ty");
  }
  return (
    <div className={className} onPointerMove={move} onPointerLeave={leave}>
      {children}
    </div>
  );
}
