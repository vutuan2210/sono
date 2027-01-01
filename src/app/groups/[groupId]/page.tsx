import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BillList } from "@/components/bills/bill-list";
import { InvitePanel } from "@/components/groups/invite-panel";
import { DeleteGroupButton, LeaveGroupButton, MemberActions } from "@/components/groups/membership-controls";
import { RenameGroupForm } from "@/components/groups/rename-group-form";
import { AppShell } from "@/components/layout/app-shell";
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
      <Suspense fallback={null}>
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
  const tabClass = (on: boolean) => `flex-1 border-b-2 px-2 py-3 text-center text-body font-medium ${on ? "border-muc text-muc" : "border-transparent text-chi-nhat hover:text-chi"}`;
  return (
    <>
      <h1 className="font-heading text-h1 font-bold tracking-tight text-balance break-words">{group.name}</h1>
      <p className="mt-1 text-caption text-chi-nhat">
        {group.memberCount} người trong nhóm, tổng chi <span className="num">{formatVnd(balances.totalSpent)}</span>
      </p>

      <nav aria-label="Các phần của nhóm" className="mt-4 flex border-b border-oli lg:hidden">
        <Link href={`/groups/${groupId}?tab=so-no`} replace className={tabClass(tab === "so-no")} aria-current={tab === "so-no" ? "page" : undefined}>
          Sổ nợ
        </Link>
        <Link href={`/groups/${groupId}?tab=bill`} replace className={tabClass(tab === "bill")} aria-current={tab === "bill" ? "page" : undefined}>
          Bill
        </Link>
      </nav>

      <div className="mt-6 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className={tab === "bill" ? "" : "max-lg:hidden"}>
          <section aria-labelledby="bills">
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
                    <Link href={`/groups/${group.id}/bills`} className="text-muc hover:underline">
                      Xem cả {bills.total} bill
                    </Link>
                  </p>
                ) : null}
              </>
            )}
          </section>

          <section className="mt-10" aria-labelledby="members">
            <h2 id="members" className="mb-3 text-title font-semibold">
              Thành viên
            </h2>
            <ul className="divide-y divide-oli border-y border-oli">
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

          <section className="mt-10" aria-labelledby="invite">
            <h2 id="invite" className="mb-3 text-title font-semibold">
              Mời bạn bè
            </h2>
            <InvitePanel groupId={group.id} inviteCode={group.inviteCode} isOwner={isOwner} />
          </section>

          {isOwner ? (
            <>
              <section className="mt-10 border-t border-oli pt-8" aria-labelledby="rename">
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
            </>
          ) : null}
        </div>

        <aside aria-label="Sổ nợ" className={`${tab === "so-no" ? "" : "max-lg:hidden"} lg:sticky lg:top-4`}>
          <BalanceHeadline me={balances.me} groupId={group.id} groupName={group.name} />
          <div className="mt-6">
            <LedgerList balances={balances} meId={user.id} />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Link href={`/groups/${group.id}/payments/new`} className={buttonVariants({ variant: "outline" })}>
              Ghi nhận thanh toán
            </Link>
            <Link href={`/groups/${group.id}/bills/new`} className={buttonVariants()}>
              Thêm bill
            </Link>
          </div>
          <p className="mt-3 text-body">
            <Link href={`/groups/${group.id}/payments`} className="text-muc hover:underline">
              Xem lịch sử thanh toán
            </Link>
          </p>
          <p className="mt-2 text-body">
            <Link href={`/groups/${group.id}/stats`} className="text-muc hover:underline">
              Xem thống kê chi tiêu
            </Link>
          </p>
        </aside>
      </div>
    </>
  );
}
