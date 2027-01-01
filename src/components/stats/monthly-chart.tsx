"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatMonth } from "@/lib/dates";
import { formatVnd } from "@/lib/format-vnd";

export interface MonthPoint {
  month: string; // YYYY-MM
  total: number;
}

/** Trục giá trị gọn: 1.500.000 → "1,5tr", 40.000 → "40k". Số đầy đủ nằm ở tooltip và bảng. */
function compact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}tr`;
  if (n >= 1_000) return `${Math.round(n / 1_000).toLocaleString("vi-VN")}k`;
  return String(n);
}

const config = { total: { label: "Chi tiêu", color: "var(--muc)" } } satisfies ChartConfig;

/**
 * Cột chi tiêu theo tháng. Một chuỗi nên một màu (Mực xanh), không cần chú giải. Theo quy cách biểu đồ cột:
 * cột dày tối đa 24px, đầu cột bo 4px còn chân cột vuông, lưới chỉ có vạch ngang và mờ.
 * Tooltip hiện khi rê chuột hoặc chạm; người dùng bàn phím và trình đọc màn hình đọc số liệu đầy đủ ở bảng ẩn trong `StatsChart`.
 */
export default function MonthlyChart({ data }: { data: MonthPoint[] }) {
  const rows = data.map((d) => ({ ...d, label: formatMonth(d.month) }));
  return (
    <ChartContainer config={config} className="aspect-auto h-64 w-full justify-start sm:h-72">
      <BarChart data={rows} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--oli)" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} interval={data.length <= 6 ? 0 : "preserveStartEnd"} minTickGap={12} />
        <YAxis tickLine={false} axisLine={false} width={44} tickFormatter={compact} allowDecimals={false} />
        <ChartTooltip cursor={{ fill: "var(--accent)" }} content={<ChartTooltipContent hideIndicator formatter={(value) => <span className="num font-semibold text-foreground">{formatVnd(Number(value))}</span>} />} />
        <Bar dataKey="total" fill="var(--color-total)" radius={[4, 4, 0, 0]} maxBarSize={24} />
      </BarChart>
    </ChartContainer>
  );
}
