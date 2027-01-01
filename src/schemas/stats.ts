import { z } from "zod";
import { addMonths, isMonth, monthsBetween } from "@/domain/stats";
import { todayInVietnam } from "@/lib/dates";

/** Khoảng tối đa: 24 tháng. Đủ cho một năm học kèm so sánh, và chặn yêu cầu lấy cả thập kỷ. */
export const MAX_STATS_MONTHS = 24;
/** Mặc định: tháng này và 5 tháng trước (6 tháng). */
export const DEFAULT_STATS_MONTHS = 6;

const monthField = z.string().refine(isMonth, "Tháng phải có dạng YYYY-MM, ví dụ 2027-01.");

/**
 * `?from=YYYY-MM&to=YYYY-MM`, cả hai không bắt buộc:
 * không có gì thì lấy 6 tháng gần nhất; chỉ có `to` thì lấy 6 tháng tới `to`; chỉ có `from` thì tới tháng này.
 * Ra `{from, to}` đã đầy đủ và đã kiểm `from <= to` và độ dài <= 24 tháng.
 */
export const statsQuery = z
  .object({ from: monthField.optional(), to: monthField.optional() })
  .strict()
  .transform((q, ctx) => {
    const now = todayInVietnam().slice(0, 7);
    const to = q.to ?? now;
    const from = q.from ?? addMonths(to, -(DEFAULT_STATS_MONTHS - 1));
    if (from > to) {
      ctx.addIssue({ code: "custom", path: ["from"], message: "Tháng bắt đầu phải trước hoặc bằng tháng kết thúc." });
      return z.NEVER;
    }
    if (monthsBetween(from, to).length > MAX_STATS_MONTHS) {
      ctx.addIssue({ code: "custom", path: ["to"], message: `Chỉ xem được tối đa ${MAX_STATS_MONTHS} tháng mỗi lần.` });
      return z.NEVER;
    }
    return { from, to };
  });
export type StatsRange = z.output<typeof statsQuery>;
