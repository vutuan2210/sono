import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageTop } from "@/components/layout/page-top";
import { DeletePaymentButton } from "@/components/payments/delete-payment-button";
import { buttonVariants } from "@/components/ui/button";
import { formatYmd } from "@/lib/dates";
import { formatVnd } from "@/lib/format-vnd";
import { orNotFound } from "@/server/page-errors";
import { requirePageUser } from "@/server/services/access";
import { getGroup } from "@/server/services/group.service";
import { listPayments } from "@/server/services/payment.service";

export const metadata: Metadata = { title: "Lịch sử thanh toán" };
const PAGE_SIZE = 20;

export default function PaymentsPage({ params, searchParams }: PageProps<"/groups/[groupId]/payments">) {
  return (
    <AppShell>
      <Suspense fallback={<PageSkeleton />}>
        <PaymentsContent params={params} searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}

async function PaymentsContent({ params, searchParams }: Pick<PageProps<"/groups/[groupId]/payments">, "params" | "searchParams">) {
  const { groupId } = await params;
  const raw = Number((await searchParams).page);
  const page = Number.isInteger(raw) && raw >= 1 ? raw : 1;
  const { user } = await requirePageUser(`/groups/${groupId}/payments`);
  const [group, result] = await orNotFound(Promise.all([getGroup(user.id, groupId), listPayments(user.id, groupId, { page, pageSize: PAGE_SIZE })]));
  const pages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
  return (
    <>
      <PageTop
        back={{ href: `/groups/${groupId}`, label: `Về nhóm ${group.name}` }}
        title="Lịch sử thanh toán"
        action={
          <Link href={`/groups/${groupId}/payments/new`} className={buttonVariants({ variant: "paper" })}>
            Ghi nhận thanh toán
          </Link>
        }
      />
      <div className="sheet -mt-12">
        {result.items.length === 0 ? (
          <p className="text-body text-chi-nhat">{page > 1 ? "Trang này không còn khoản nào." : "Chưa có khoản thanh toán nào."}</p>
        ) : (
          <ul className="divide-y divide-oli">
            {result.items.map((p) => {
              const label = `${p.from.name} trả ${p.to.name} ${formatVnd(p.amount)}`;
              return (
                <li key={p.id} className="grid gap-2 px-1 py-3">
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="min-w-0 text-body break-words">
                      <span className="text-chi-nhat">{formatYmd(p.paidAt)}, </span>
                      {p.from.id === user.id ? "Bạn" : p.from.name} trả {p.to.id === user.id ? "bạn" : p.to.name}
                    </span>
                    <span className="num shrink-0 text-title font-semibold">{formatVnd(p.amount)}</span>
                  </div>
                  {p.note ? <p className="text-caption text-chi-nhat break-words">{p.note}</p> : null}
                  {p.canEdit || p.canDelete ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {p.canEdit ? (
                        <Link href={`/payments/${p.id}/edit`} className={buttonVariants({ variant: "outline" })} aria-label={`Sửa khoản ${label}`}>
                          Sửa
                        </Link>
                      ) : null}
                      {p.canDelete ? <DeletePaymentButton paymentId={p.id} label={label} /> : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      {pages > 1 ? (
        <nav aria-label="Phân trang" className="mt-4 flex items-center justify-between text-body">
          {page > 1 ? <Link href={`/groups/${groupId}/payments?page=${page - 1}`} className="inline-flex min-h-11 items-center text-muc hover:underline">Trang trước</Link> : <span />}
          <span className="text-chi-nhat">
            Trang {page} / {pages}
          </span>
          {page < pages ? <Link href={`/groups/${groupId}/payments?page=${page + 1}`} className="inline-flex min-h-11 items-center text-muc hover:underline">Trang sau</Link> : <span />}
        </nav>
      ) : null}
      </div>
    </>
  );
}
