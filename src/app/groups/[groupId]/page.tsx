import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Tilt } from "@/components/book/tilt";
import { BillList } from "@/components/bills/bill-list";
import { InvitePanel } from "@/components/groups/invite-panel";
import { DeleteGroupButton, LeaveGroupButton, MemberActions } from "@/components/groups/membership-controls";
import { RenameGroupForm } from "@/components/groups/rename-group-form";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageTop } from "@/components/layout/page-top";
import { BalanceHeadline } from "@/components/ledger/balance-headline";
import { LedgerList } from "@/components/ledger/ledger-list";
import { buttonVariants } from "@/components/ui/button";
import { formatVnd } from "@/lib/format-vnd";
import { orNotFound } from "@/server/page-errors";
import { requirePageUser } from "@/server/services/access";
import { getBalances } from "@/server/services/balance.service";
import { listBills } from "@/server/services/bill.service";
import { getGroup, listMembers } from "@/server/services/group.service";

export const metadata: Metadata = { title: "Nhóm" };

export default function GroupPage({ params, searchParams }: PageProps<"/groups/[groupId]">) {
  return (
    <AppShell>
      <Suspense fallback={<PageSkeleton />}>
        <GroupContent params={params} searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}

/**
 * Điện thoại: hai tab "Sổ nợ" và "Bill", chọn bằng `?tab=` (có URL riêng, quay lại được, không cần JavaScript).
 * Màn rộng (từ 1024px): hiện cả hai cùng lúc, bill bên trái và sổ nợ bên phải.
 */
async function GroupContent({ params, searchParams }: Pick<PageProps<"/groups/[groupId]">, "params" | "searchParams">) {
  const { groupId } = await params;
  const tab = (await searchParams).tab === "bill" ? "bill" : "so-no";
  const { user } = await requirePageUser(`/groups/${groupId}`);
  const [group, members, bills, balances] = await orNotFound(
    Promise.all([
      getGroup(user.id, groupId),
      listMembers(user.id, groupId, false),
      listBills(user.id, groupId, { page: 1, pageSize: 5 }),
      getBalances(user.id, groupId),
    ]),
  );
  const isOwner = group.myRole === "OWNER";
  const tabClass = (on: boolean) => `flex min-h-11 flex-1 items-center justify-center rounded-md text-body font-medium ${on ? "bg-white text-muc" : "text-white hover:bg-white/10"}`;
  return (
    <>
      <PageTop back={{ href: "/", label: "Nhóm của bạn" }} title={group.name}>
        {group.memberCount} người trong nhóm, tổng chi <span className="num">{formatVnd(balances.totalSpent)}</span>
        <nav aria-label="Các phần của nhóm" className="mt-5 flex rounded-lg bg-white/15 p-1 lg:hidden">
          <Link href={`/groups/${groupId}?tab=so-no`} replace className={tabClass(tab === "so-no")} aria-current={tab === "so-no" ? "page" : undefined}>
            Sổ nợ
          </Link>
          <Link href={`/groups/${groupId}?tab=bill`} replace className={tabClass(tab === "bill")} aria-current={tab === "bill" ? "page" : undefined}>
            Bill
          </Link>
        </nav>
      </PageTop>

      <div className="-mt-12 grid grid-cols-[minmax(0,1fr)] items-start gap-8 max-lg:pb-20 lg:grid-cols-[minmax(0,1fr)_25rem]">
        <div className={`grid grid-cols-[minmax(0,1fr)] gap-8 ${tab === "bill" ? "" : "max-lg:hidden"}`}>
          <section className="sheet" aria-labelledby="bills">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 id="bills" className="text-title font-semibold">
                Bill gần đây
              </h2>
              <Link href={`/groups/${group.id}/bills/new`} className={buttonVariants()}>
                Thêm bill
              </Link>
            </div>
            {bills.items.length === 0 ? (
              <p className="text-body text-chi-nhat">Chưa có bill nào. Thêm bill đầu tiên của nhóm.</p>
            ) : (
              <>
                <BillList items={bills.items} />
                {bills.total > bills.items.length ? (
                  <p className="mt-2 text-body">
                    <Link href={`/groups/${group.id}/bills`} className="inline-flex min-h-11 items-center text-muc hover:underline">
                      Xem cả {bills.total} bill
                    </Link>
                  </p>
                ) : null}
              </>
            )}
          </section>

          <section className="sheet" aria-labelledby="members">
            <h2 id="members" className="mb-3 text-title font-semibold">
              Thành viên
            </h2>
            <ul className="divide-y divide-oli">
              {members.map((m) => (
                <li key={m.userId} className="grid gap-2 px-1 py-2">
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="min-w-0 truncate text-body font-medium">
                      {m.name}
                      {m.userId === user.id ? <span className="text-chi-nhat"> (bạn)</span> : null}
                    </span>
                    {m.role === "OWNER" ? <span className="shrink-0 text-caption text-muc">Trưởng nhóm</span> : null}
                  </div>
                  {isOwner && m.userId !== user.id ? <MemberActions groupId={group.id} userId={m.userId} name={m.name} /> : null}
                </li>
              ))}
            </ul>
            {/* Trưởng nhóm cũng có nút này (Q12): bấm thì server từ chối và giải thích (chuyển quyền, hoặc xóa nhóm nếu ở một mình). */}
            <div className="mt-3">
              <LeaveGroupButton groupId={group.id} />
            </div>
          </section>

          <section className="sheet" aria-labelledby="invite">
            <h2 id="invite" className="mb-3 text-title font-semibold">
              Mời bạn bè
            </h2>
            <InvitePanel groupId={group.id} inviteCode={group.inviteCode} isOwner={isOwner} />
          </section>

          {isOwner ? (
            <div className="sheet">
              <section aria-labelledby="rename">
                <h2 id="rename" className="mb-4 text-title font-semibold">
                  Đổi tên nhóm
                </h2>
                <RenameGroupForm groupId={group.id} name={group.name} />
              </section>
              <section className="mt-10 border-t border-oli pt-8" aria-labelledby="danger">
                <h2 id="danger" className="mb-2 text-title font-semibold">
                  Xóa nhóm
                </h2>
                <p className="mb-3 max-w-xl text-body text-chi-nhat">
                  Chỉ xóa được khi cả nhóm đã hết nợ. Muốn rời nhóm mà vẫn giữ nhóm, hãy chuyển quyền trưởng nhóm cho người khác trước.
                </p>
                <DeleteGroupButton groupId={group.id} />
              </section>
            </div>
          ) : null}
        </div>

        <aside aria-label="Sổ nợ" className={`${tab === "so-no" ? "" : "max-lg:hidden"} lg:sticky lg:top-4`}>
          <Tilt className="notebook-scene">
            <div className="notebook sheet pt-10 sm:pt-12">
              <BalanceHeadline me={balances.me} groupId={group.id} groupName={group.name} />
              <div className="sheet-bleed mt-6">
                <LedgerList balances={balances} meId={user.id} />
              </div>
            </div>
          </Tilt>
          <ul className="mt-8 text-body lg:mt-6">
            {[
              { href: `/groups/${group.id}/payments`, label: "Lịch sử thanh toán" },
              { href: `/groups/${group.id}/stats`, label: "Thống kê chi tiêu" },
            ].map((l) => (
              <li key={l.href} className="border-b border-oli-dam">
                <Link href={l.href} className="flex min-h-12 items-center justify-between gap-3 px-1 font-medium text-muc hover:underline">
                  {l.label}
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="m6 3 5 5-5 5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
              </li>
            ))}
          </ul>
          {/* Nằm SAU hai link trong DOM để thứ tự Tab khớp thứ tự nhìn thấy trên điện thoại (thanh này ghim ở đáy màn hình). Trên máy tính nó nằm dưới hai link. */}
          <div className="mt-4 grid grid-cols-[1.35fr_1fr] gap-3 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-10 max-lg:mt-0 max-lg:border-t max-lg:border-oli-dam max-lg:bg-giay max-lg:px-4 max-lg:pt-3 max-lg:pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <Link href={`/groups/${group.id}/payments/new`} className={buttonVariants({ variant: "outline", className: "px-2" })}>
              Ghi nhận thanh toán
            </Link>
            <Link href={`/groups/${group.id}/bills/new`} className={buttonVariants({ className: "px-2" })}>
              Thêm bill
            </Link>
          </div>
        </aside>
      </div>
    </>
  );
}
