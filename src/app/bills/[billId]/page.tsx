import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DeleteBillButton } from "@/components/bills/delete-bill-button";
import { ReceiptPanel } from "@/components/bills/receipt-panel";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageTop } from "@/components/layout/page-top";
import { buttonVariants } from "@/components/ui/button";
import { formatYmd } from "@/lib/dates";
import { formatVnd } from "@/lib/format-vnd";
import { orNotFound } from "@/server/page-errors";
import { requirePageUser } from "@/server/services/access";
import { getBill } from "@/server/services/bill.service";

export const metadata: Metadata = { title: "Chi tiết bill" };

const SPLIT_LABEL = { EQUAL: "Chia đều", EXACT: "Chia theo số tiền", PERCENT: "Chia theo phần trăm" } as const;

export default function BillPage({ params }: PageProps<"/bills/[billId]">) {
  return (
    <AppShell>
      <Suspense fallback={<PageSkeleton />}>
        <BillContent params={params} />
      </Suspense>
    </AppShell>
  );
}

async function BillContent({ params }: Pick<PageProps<"/bills/[billId]">, "params">) {
  const { billId } = await params;
  const { user } = await requirePageUser(`/bills/${billId}`);
  const bill = await orNotFound(getBill(user.id, billId));
  const names = new Map([[bill.payer.id, bill.payer.name], ...bill.shares.map((s) => [s.userId, s.name] as const)]);
  return (
    <>
      <PageTop back={{ href: `/groups/${bill.groupId}/bills`, label: "Về danh sách bill" }} title={bill.title} />
      <div className="sheet -mt-12 max-w-2xl">
      <p className="font-heading text-amount-xl font-bold tabular-nums max-sm:text-h1">{formatVnd(bill.totalAmount)}</p>
      <p className="mt-1 text-body text-chi-nhat break-words">
        {formatYmd(bill.occurredAt)}, {bill.payer.name} trả. {SPLIT_LABEL[bill.splitType]}.
      </p>
      <p className="text-caption text-chi-nhat">Người tạo: {bill.createdBy.name}</p>
      {bill.description ? <p className="mt-3 max-w-xl text-body break-words whitespace-pre-line">{bill.description}</p> : null}

      {bill.lockedFields ? (
        <p className="mt-4 max-w-xl border-l-2 border-muc bg-giay py-1 pl-3 text-body">
          Bill này có người đã rời nhóm nên chỉ sửa được tên, ghi chú và ngày, và không xóa được.
        </p>
      ) : null}

      <section className="mt-8" aria-labelledby="shares">
        <h2 id="shares" className="mb-3 text-title font-semibold">
          Phần của từng người
        </h2>
        <ul className="divide-y divide-oli border-y border-oli">
          {bill.shares.map((s) => (
            <li key={s.userId} className="flex items-baseline justify-between gap-4 px-1 py-2">
              <span className="min-w-0 truncate text-body">
                {s.name}
                {s.userId === user.id ? <span className="text-chi-nhat"> (bạn)</span> : null}
                {s.percent !== undefined ? <span className="text-chi-nhat">, {s.percent.toLocaleString("vi-VN")}%</span> : null}
              </span>
              <span className="shrink-0 text-body font-medium tabular-nums">{formatVnd(s.amount)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8" aria-labelledby="owes">
        <h2 id="owes" className="mb-3 text-title font-semibold">
          Ai nợ ai trong bill này
        </h2>
        {bill.owesPayer.length === 0 ? (
          <p className="text-body text-chi-nhat">Không ai nợ ai: {bill.payer.name} tự chịu toàn bộ bill.</p>
        ) : (
          <ul className="divide-y divide-oli border-y border-oli">
            {bill.owesPayer.map((o) => (
              <li key={o.fromUserId} className="flex items-baseline justify-between gap-4 px-1 py-2">
                <span className="min-w-0 truncate text-body">
                  {names.get(o.fromUserId)} nợ {names.get(o.toUserId)}
                </span>
                <span className="shrink-0 text-body font-medium text-do tabular-nums">{formatVnd(o.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ReceiptPanel billId={bill.id} title={bill.title} hasReceipt={bill.hasReceipt} canEdit={bill.canEdit} cacheKey={String(Date.parse(bill.updatedAt))} />

      {bill.canEdit ? (
        <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-oli pt-6">
          <Link href={`/bills/${bill.id}/edit`} className={buttonVariants({ variant: "outline" })}>
            Sửa bill
          </Link>
          {bill.lockedFields ? null : <DeleteBillButton billId={bill.id} groupId={bill.groupId} />}
        </div>
      ) : null}
      </div>
    </>
  );
}
