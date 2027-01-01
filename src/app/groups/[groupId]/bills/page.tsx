import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BillList } from "@/components/bills/bill-list";
import { AppShell } from "@/components/layout/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { orNotFound } from "@/server/page-errors";
import { requirePageUser } from "@/server/services/access";
import { listBills } from "@/server/services/bill.service";
import { getGroup } from "@/server/services/group.service";

export const metadata: Metadata = { title: "Bill của nhóm" };
const PAGE_SIZE = 20;

export default function BillsPage({ params, searchParams }: PageProps<"/groups/[groupId]/bills">) {
  return (
    <AppShell>
      <Suspense fallback={null}>
        <BillsContent params={params} searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}

async function BillsContent({ params, searchParams }: Pick<PageProps<"/groups/[groupId]/bills">, "params" | "searchParams">) {
  const { groupId } = await params;
  const raw = Number((await searchParams).page);
  const page = Number.isInteger(raw) && raw >= 1 ? raw : 1;
  const { user } = await requirePageUser(`/groups/${groupId}/bills`);
  const [group, bills] = await orNotFound(Promise.all([getGroup(user.id, groupId), listBills(user.id, groupId, { page, pageSize: PAGE_SIZE })]));
  const pages = Math.max(1, Math.ceil(bills.total / PAGE_SIZE));
  return (
    <>
      <p className="text-caption">
        <Link href={`/groups/${groupId}`} className="text-chi-nhat hover:underline">
          Về nhóm {group.name}
        </Link>
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-h1 font-bold tracking-tight text-balance">Bill của nhóm</h1>
        <Link href={`/groups/${groupId}/bills/new`} className={buttonVariants()}>
          Thêm bill
        </Link>
      </div>
      <div className="mt-4">
        {bills.items.length === 0 ? (
          <p className="text-body text-chi-nhat">{page > 1 ? "Trang này không còn bill nào." : "Chưa có bill nào. Thêm bill đầu tiên của nhóm."}</p>
        ) : (
          <BillList items={bills.items} />
        )}
      </div>
      {pages > 1 ? (
        <nav aria-label="Phân trang" className="mt-4 flex items-center justify-between text-body">
          {page > 1 ? <Link href={`/groups/${groupId}/bills?page=${page - 1}`} className="hover:underline">Trang trước</Link> : <span />}
          <span className="text-chi-nhat">
            Trang {page} / {pages}
          </span>
          {page < pages ? <Link href={`/groups/${groupId}/bills?page=${page + 1}`} className="hover:underline">Trang sau</Link> : <span />}
        </nav>
      ) : null}
    </>
  );
}
