import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { formatVnd } from "@/lib/format-vnd";
import type { Balances } from "@/server/services/balance.service";
import { RemindButton } from "./remind-button";

/**
 * Phần đầu sổ nợ: số dư của BẠN (net), không phải gợi ý thanh toán. Ba trạng thái:
 * net > 0 "Bạn được nợ" (Mực xanh, mỗi người nợ bạn một dòng [Nhắc]); net < 0 "Bạn đang nợ" (Bút đỏ, mỗi khoản bạn
 * phải trả một dòng [Trả] mở form đã điền sẵn); net = 0 "Bạn đã hết nợ". Màu luôn đi kèm chữ, không chỉ dựa vào màu.
 */
export function BalanceHeadline({ me, groupId, groupName }: { me: Balances["me"]; groupId: string; groupName: string }) {
  const label = me.net > 0 ? "Bạn được nợ" : me.net < 0 ? "Bạn đang nợ" : "Bạn đã hết nợ";
  return (
    <section aria-labelledby="headline">
      <p id="headline" className="text-title text-chi-nhat">
        {label}
      </p>
      {me.net === 0 ? null : (
        <p className={`mt-1 font-heading text-amount-xl font-bold num max-sm:text-h1 ${me.net > 0 ? "text-muc" : "text-do"}`}>{formatVnd(Math.abs(me.net))}</p>
      )}
      {me.net > 0 ? (
        <ul className="mt-4 divide-y divide-oli border-t border-oli">
          {me.owedBy.map((o) => (
            <li key={o.userId} className="flex min-h-12 items-center justify-between gap-3 py-2">
              <span className="min-w-0 text-body break-words">
                {o.name} trả bạn <span className="num text-muc">{formatVnd(o.amount)}</span>
              </span>
              <RemindButton name={o.name} amount={formatVnd(o.amount)} groupName={groupName} />
            </li>
          ))}
        </ul>
      ) : null}
      {me.net < 0 ? (
        <ul className="mt-4 divide-y divide-oli border-t border-oli">
          {me.owes.map((o) => (
            <li key={o.userId} className="flex min-h-12 items-center justify-between gap-3 py-2">
              <span className="min-w-0 text-body break-words">
                Bạn trả {o.name} <span className="num text-do">{formatVnd(o.amount)}</span>
              </span>
              <Link
                href={`/groups/${groupId}/payments/new?to=${o.userId}&amount=${o.amount}`}
                className={buttonVariants({ variant: "outline" })}
                aria-label={`Trả ${o.name} ${formatVnd(o.amount)}`}
              >
                Trả
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
