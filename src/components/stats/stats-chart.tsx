import { formatMonth } from "@/lib/dates";
import { formatVnd } from "@/lib/format-vnd";
import type { MonthPoint } from "./monthly-chart";
import { MonthlyChartLazy } from "./monthly-chart-lazy";

/**
 * Biểu đồ cột theo tháng kèm bảng dữ liệu. Bảng chỉ dành cho trình đọc màn hình (`sr-only`) và render ở server,
 * nên người dùng không thấy biểu đồ (hoặc JavaScript chưa chạy) vẫn đọc được đủ số liệu.
 */
export function StatsChart({ byMonth }: { byMonth: (MonthPoint & { billCount: number })[] }) {
  return (
    <figure aria-labelledby="monthly-title">
      <figcaption id="monthly-title" className="mb-3 text-title font-semibold">
        Chi tiêu theo tháng
      </figcaption>
      <div role="img" aria-label={`Biểu đồ cột chi tiêu theo tháng, từ ${formatMonth(byMonth[0].month)} đến ${formatMonth(byMonth[byMonth.length - 1].month)}. Số liệu đầy đủ ở bảng bên dưới.`}>
        <MonthlyChartLazy data={byMonth.map(({ month, total }) => ({ month, total }))} />
      </div>
      <table className="sr-only">
        <caption>Chi tiêu và số bill theo tháng</caption>
        <thead>
          <tr>
            <th scope="col">Tháng</th>
            <th scope="col">Tổng chi tiêu</th>
            <th scope="col">Số bill</th>
          </tr>
        </thead>
        <tbody>
          {byMonth.map((m) => (
            <tr key={m.month}>
              <th scope="row">{formatMonth(m.month)}</th>
              <td>{formatVnd(m.total)}</td>
              <td>{m.billCount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
