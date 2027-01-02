import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageTop } from "@/components/layout/page-top";
import { StatsChart } from "@/components/stats/stats-chart";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { addMonths, monthsBetween } from "@/domain/stats";
import { formatMonth, todayInVietnam } from "@/lib/dates";
import { formatVnd } from "@/lib/format-vnd";
import { DEFAULT_STATS_MONTHS, MAX_STATS_MONTHS, statsQuery } from "@/schemas/stats";
import { orNotFound } from "@/server/page-errors";
import { requirePageUser } from "@/server/services/access";
import { getGroup } from "@/server/services/group.service";
import { getGroupStats } from "@/server/services/stats.service";

export const metadata: Metadata = { title: "Thống kê" };

const selectClass =
  "h-11 min-w-0 rounded-lg border border-input bg-white px-2 py-1 text-base outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring";

export default function StatsPage({ params, searchParams }: PageProps<"/groups/[groupId]/stats">) {
  return (
    <AppShell>
      <Suspense fallback={<PageSkeleton />}>
        <StatsContent params={params} searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}

async function StatsContent({ params, searchParams }: Pick<PageProps<"/groups/[groupId]/stats">, "params" | "searchParams">) {
  const { groupId } = await params;
  const raw = await searchParams;
  const { user } = await requirePageUser(`/groups/${groupId}/stats`);

  // `?from=&to=` từ URL không đáng tin: sai dạng, ngược thứ tự hoặc quá dài thì dùng khoảng mặc định (6 tháng gần nhất).
  const query = { from: typeof raw.from === "string" ? raw.from : undefined, to: typeof raw.to === "string" ? raw.to : undefined };
  const parsed = statsQuery.safeParse(query);
  const fellBack = !parsed.success;
  const range = parsed.success ? parsed.data : statsQuery.parse({});

  const [group, stats] = await orNotFound(Promise.all([getGroup(user.id, groupId), getGroupStats(user.id, groupId, range)]));
  const now = todayInVietnam().slice(0, 7);
  const recent = monthsBetween(addMonths(now, -(MAX_STATS_MONTHS - 1)), now);
  // Khoảng cũ hơn 24 tháng (gõ qua URL) vẫn phải có mặt trong ô chọn, nếu không ô sẽ hiện tháng sai.
  const choices = [...new Set([...monthsBetween(range.from, range.to).filter((m) => m < recent[0]), ...recent])].sort().reverse(); // mới nhất trước
  const presets = [3, 6, 12].map((n) => ({ n, from: addMonths(now, -(n - 1)) }));

  return (
    <>
      <PageTop back={{ href: `/groups/${groupId}`, label: `Về nhóm ${group.name}` }} title="Thống kê" />

      <div className="sheet -mt-12">
      <form method="get" className="flex items-end gap-3" aria-label="Chọn khoảng tháng">
        <div className="grid min-w-0 gap-1 max-sm:flex-1">
          <Label htmlFor="stats-from">Từ tháng</Label>
          <select id="stats-from" name="from" defaultValue={range.from} className={selectClass}>
            {choices.map((m) => (
              <option key={m} value={m}>
                {formatMonth(m)}
              </option>
            ))}
          </select>
        </div>
        <div className="grid min-w-0 gap-1 max-sm:flex-1">
          <Label htmlFor="stats-to">Đến tháng</Label>
          <select id="stats-to" name="to" defaultValue={range.to} className={selectClass}>
            {choices.map((m) => (
              <option key={m} value={m}>
                {formatMonth(m)}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit">Xem</Button>
      </form>
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-body">
        <span className="text-chi-nhat">Xem nhanh:</span>
        {presets.map((p) => (
          <Link key={p.n} href={`/groups/${groupId}/stats?from=${p.from}&to=${now}`} className="inline-flex min-h-11 items-center text-muc hover:underline">
            {p.n} tháng gần nhất
          </Link>
        ))}
      </p>
      {fellBack ? (
        <p role="status" className="mt-3 border-l-2 border-do bg-giay py-1 pl-3 text-body">
          Khoảng tháng trong địa chỉ không hợp lệ (tối đa {MAX_STATS_MONTHS} tháng, tháng bắt đầu không sau tháng kết thúc), nên đang xem {DEFAULT_STATS_MONTHS} tháng gần nhất.
        </p>
      ) : null}

      <section className="mt-8" aria-labelledby="total-title">
        <h2 id="total-title" className="text-title text-chi-nhat">
          Tổng chi tiêu từ {formatMonth(stats.from)} đến {formatMonth(stats.to)}
        </h2>
        <p className="mt-1 font-heading text-amount-xl font-bold num max-sm:text-h1">{formatVnd(stats.totalSpent)}</p>
        <p className="mt-1 text-body text-chi-nhat">
          {stats.billCount} bill. Chỉ tính tiền các bill; những lần chuyển tiền trả nợ không phải chi tiêu nên không cộng vào.
        </p>
      </section>

      {stats.billCount === 0 ? (
        <p className="mt-8 text-body text-chi-nhat">Chưa có bill nào trong khoảng này. Chọn khoảng tháng khác, hoặc thêm bill mới cho nhóm.</p>
      ) : (
        <div className="mt-8">
          <StatsChart byMonth={stats.byMonth} />
        </div>
      )}

      </div>

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-2">
      <section className="sheet" aria-labelledby="highlight-title">
        <h2 id="highlight-title" className="mb-3 text-title font-semibold">
          Nổi bật
        </h2>
        <ul className="divide-y divide-oli">
          <li className="flex min-h-12 items-center justify-between gap-3 py-2">
            <span className="text-body">Trả nhiều nhất trong khoảng này</span>
            <span className="min-w-0 text-right text-body break-words">
              {stats.topPayer ? (
                <>
                  <span className="font-semibold">{stats.topPayer.name}</span> <span className="num text-chi-nhat">{formatVnd(stats.topPayer.paid)}</span>
                </>
              ) : (
                <span className="text-chi-nhat">Chưa có</span>
              )}
            </span>
          </li>
          <li className="flex min-h-12 items-center justify-between gap-3 py-2">
            <span className="text-body">
              Hiện đang nợ nhiều nhất
              <span className="block text-caption text-chi-nhat">Tính đến hôm nay, không theo khoảng tháng</span>
            </span>
            <span className="min-w-0 text-right text-body break-words">
              {stats.topDebtor ? (
                <>
                  <span className="font-semibold">{stats.topDebtor.name}</span> <span className="num text-do">{formatVnd(stats.topDebtor.amount)}</span>
                </>
              ) : (
                <span className="text-chi-nhat">Không ai đang nợ</span>
              )}
            </span>
          </li>
        </ul>
      </section>

      <section className="sheet" aria-labelledby="member-title">
        <h2 id="member-title" className="mb-1 text-title font-semibold">
          Theo thành viên
        </h2>
        <p className="mb-3 text-caption text-chi-nhat">Đã trả: tiền các bill người đó ứng trước. Đã tiêu: tổng các phần người đó phải chịu.</p>
        <table className="w-full border-collapse text-body">
          <caption className="sr-only">Đã trả và đã tiêu của từng thành viên trong khoảng tháng đã chọn</caption>
          <thead>
            <tr className="border-y border-oli text-left text-caption text-chi-nhat">
              <th scope="col" className="py-2 pr-2 font-medium">
                Thành viên
              </th>
              <th scope="col" className="px-2 py-2 text-right font-medium">
                Đã trả
              </th>
              <th scope="col" className="py-2 pl-2 text-right font-medium">
                Đã tiêu
              </th>
            </tr>
          </thead>
          <tbody>
            {stats.byMember.map((m) => (
              <tr key={m.userId} className="border-b border-oli align-top">
                <th scope="row" className="max-w-0 py-2 pr-2 text-left font-normal break-words">
                  <span className={m.userId === user.id ? "font-semibold" : ""}>
                    {m.name}
                    {m.userId === user.id ? " (bạn)" : ""}
                  </span>
                  {m.isActive ? null : <span className="ml-1 text-caption text-chi-nhat">(đã rời nhóm)</span>}
                </th>
                <td className="num px-2 py-2 text-right">{formatVnd(m.paid)}</td>
                <td className="num py-2 pl-2 text-right">{formatVnd(m.consumed)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      </div>
    </>
  );
}
