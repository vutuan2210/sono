import Link from "next/link";
import { formatVnd } from "@/lib/format-vnd";
import { formatYmd } from "@/lib/dates";
import type { listBills } from "@/server/services/bill.service";

type Items = Awaited<ReturnType<typeof listBills>>["items"];

/** Danh sách bill: mỗi dòng là một link tới chi tiết. Server component, không có trạng thái. */
export function BillList({ items }: { items: Items }) {
  return (
    <ul className="divide-y divide-oli border-y border-oli">
      {items.map((b) => (
        <li key={b.id}>
          <Link href={`/bills/${b.id}`} className="flex items-baseline justify-between gap-4 px-1 py-3 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring">
            <span className="min-w-0">
              <span className="block truncate text-title font-semibold">{b.title}</span>
              <span className="block text-caption text-chi-nhat">
                {formatYmd(b.occurredAt)}, {b.payer.name} trả
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-title font-semibold tabular-nums">{formatVnd(b.totalAmount)}</span>
              <span className="block text-caption text-chi-nhat tabular-nums">{b.myShare === null ? "Bạn không tham gia" : `Phần bạn ${formatVnd(b.myShare)}`}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
