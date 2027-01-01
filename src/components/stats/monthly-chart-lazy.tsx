"use client";

import dynamic from "next/dynamic";

/**
 * Recharts nặng và chỉ chạy được ở trình duyệt, nên nạp riêng sau khi trang đã hiện (không SSR).
 * Trong lúc chờ giữ nguyên chiều cao khung để trang không bị nhảy.
 */
export const MonthlyChartLazy = dynamic(() => import("./monthly-chart"), {
  ssr: false,
  loading: () => <div className="h-64 w-full sm:h-72" aria-hidden="true" />,
});
