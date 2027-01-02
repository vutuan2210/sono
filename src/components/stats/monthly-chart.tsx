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

/** Nhãn trục gọn cho màn hẹp: "08-2026" → "T8"; tháng 1 và cột đầu tiên kèm năm ("T1/27"). Tháng đầy đủ nằm ở tooltip và bảng. */
function shortMonth(label: string, index: number): string {
  const [m, y] = label.split("-");
  return index === 0 || m === "01" ? `T${Number(m)}/${y.slice(2)}` : `T${Number(m)}`;
}

const DEPTH = 8;

/**
 * Cột hình hộp. Đỉnh của cả khối (mép trên của mặt trên) nằm đúng ở `y`, tức đúng giá trị trên trục;
 * mặt trước thấp hơn một đoạn `d` để chừa chỗ cho mặt trên, nên khối không bao giờ cao hơn giá trị.
 * Mặt bên lấn sang phải thêm `d` (theo chiều ngang, không ảnh hưởng độ cao). Cột thấp hơn DEPTH thì `d` co lại.
 */
function BlockBar({ x = 0, y = 0, width = 0, height = 0 }: { x?: number; y?: number; width?: number; height?: number }) {
  if (height <= 0) return null;
  const d = Math.min(DEPTH, height / 2);
  const r = x + width;
  const b = y + height;
  return (
    <g>
      <path d={`M${r},${y + d}l${d},${-d}V${b - d}L${r},${b}Z`} fill="var(--muc-dam)" />
      <path d={`M${x},${y + d}l${d},${-d}H${r + d}L${r},${y + d}Z`} fill="var(--muc-nhat)" />
      <rect x={x} y={y + d} width={width} height={height - d} fill="var(--muc)" />
    </g>
  );
}

const config = { total: { label: "Chi tiêu", color: "var(--muc)" } } satisfies ChartConfig;

/**
 * Cột chi tiêu theo tháng. Một chuỗi nên một màu (Mực xanh), không cần chú giải. Theo quy cách biểu đồ cột:
 * cột là hình hộp 3D nhẹ (`BlockBar`), dày tối đa 32px, lưới chỉ có vạch ngang và mờ.
 * Tooltip hiện khi rê chuột hoặc chạm; người dùng bàn phím và trình đọc màn hình đọc số liệu đầy đủ ở bảng ẩn trong `StatsChart`.
 */
export default function MonthlyChart({ data }: { data: MonthPoint[] }) {
  const rows = data.map((d) => ({ ...d, label: formatMonth(d.month) }));
  return (
    <ChartContainer config={config} className="aspect-auto h-64 w-full justify-start sm:h-72">
      <BarChart data={rows} margin={{ top: 16, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--oli)" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} tickFormatter={shortMonth} interval={data.length <= 6 ? 0 : "preserveStartEnd"} minTickGap={12} />
        <YAxis tickLine={false} axisLine={false} width={44} tickFormatter={compact} allowDecimals={false} />
        <ChartTooltip cursor={{ fill: "var(--accent)" }} content={<ChartTooltipContent hideIndicator formatter={(value) => <span className="num font-semibold text-foreground">{formatVnd(Number(value))}</span>} />} />
        <Bar dataKey="total" fill="var(--color-total)" shape={BlockBar} maxBarSize={32} isAnimationActive={false} />
      </BarChart>
    </ChartContainer>
  );
}
