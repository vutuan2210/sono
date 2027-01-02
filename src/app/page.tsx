import { Suspense } from "react";
import Link from "next/link";
import { CreateGroupForm } from "@/components/groups/create-group-form";
import { JoinGroupForm } from "@/components/groups/join-group-form";
import { Book, coverOf } from "@/components/book/book";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageTop } from "@/components/layout/page-top";
import { RemindButton } from "@/components/ledger/remind-button";
import { ResetOnLeave } from "@/components/reset-on-leave";
import { buttonVariants } from "@/components/ui/button";
import { formatYmd } from "@/lib/dates";
import { formatVnd } from "@/lib/format-vnd";
import { requirePageUser } from "@/server/services/access";
import { getMySummary } from "@/server/services/stats.service";

/** Tên dài hơn số ký tự này thì có thể bị cắt trên bìa (2 dòng, bìa hẹp nhất khoảng 150px), nên ghi đủ tên dưới cuốn vở. */
const LONG_NAME = 20;

export default function Home() {
  return (
    <AppShell>
      <Suspense fallback={<PageSkeleton />}>
        <GroupsContent />
      </Suspense>
    </AppShell>
  );
}

async function GroupsContent() {
  const { user } = await requirePageUser("/");
  const { groups, highlights, latestBills } = await getMySummary(user.id);
  return (
    // --rise: cuốn vở đầu tiên chồm lên dải xanh bấy nhiêu; khoảng đệm trong dải = --rise trừ 3rem (phần đã có pb-20 của PageTop và chỗ cho tiêu đề).
    <div className="[--rise:10rem] sm:[--rise:12rem]">
      <PageTop title="Nhóm của bạn">
        {groups.length === 0 ? <p className="max-w-xl">Bạn chưa ở nhóm nào. Tạo nhóm đầu tiên, hoặc nhập mã hay link mời mà bạn bè gửi.</p> : null}
        <div className={groups.length === 0 ? "h-4" : "h-[calc(var(--rise)-3rem)]"} />
      </PageTop>
      {groups.length > 0 ? (
        <ul className="relative -mt-(--rise) grid grid-cols-2 gap-x-6 gap-y-8 pr-3 sm:grid-cols-3 sm:gap-x-12 lg:grid-cols-4">
          {groups.map((g) => (
            <li key={g.id}>
              <Link href={`/groups/${g.id}`} className="book-link book-scene block rounded-lg focus-visible:outline-offset-8 focus-visible:outline-oli-dam">
                <Book
                  cover={coverOf(g.id)}
                  label={
                    <>
                      <span className="line-clamp-2 font-heading text-body leading-5 font-bold break-words sm:text-title sm:leading-6">{g.name}</span>
                      <span className={`text-caption font-semibold sm:text-body sm:leading-5 ${g.myNet > 0 ? "text-muc" : g.myNet < 0 ? "text-do" : "text-chi-nhat"}`}>
                        {g.myNet > 0 ? "Bạn được nợ" : g.myNet < 0 ? "Bạn đang nợ" : "Bạn đã hết nợ"}
                        {g.myNet === 0 ? null : <span className="num block">{formatVnd(Math.abs(g.myNet))}</span>}
                      </span>
                    </>
                  }
                />
                <span className="mt-9 block text-caption text-chi-nhat">
                  {/* Tên trên bìa chỉ hiện 2 dòng. Tên dài thì ghi đủ ở đây; aria-hidden vì trình đọc màn hình đã đọc tên đủ ở nhãn bìa (line-clamp chỉ cắt về mặt hình). */}
                  {g.name.length > LONG_NAME ? (
                    <span className="mb-1 block font-medium break-words text-chi" aria-hidden="true">
                      {g.name}
                    </span>
                  ) : null}
                  {g.memberCount} người{g.role === "OWNER" ? ", bạn là trưởng nhóm" : ""}
                  <span className="block">
                    Bạn đã tiêu <span className="num">{formatVnd(g.mySpent)}</span>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      <div className={`grid grid-cols-[minmax(0,1fr)] items-start gap-8 ${groups.length > 0 ? "mt-10" : ""} ${highlights.length > 0 && latestBills.length > 0 ? "lg:grid-cols-[minmax(0,1fr)_24rem]" : ""}`}>
      {highlights.length > 0 ? (
        <section className="sheet lg:order-2" aria-labelledby="highlights">
          <h2 id="highlights" className="mb-3 text-title font-semibold">
            Khoản nợ nổi bật
          </h2>
          <ul className="divide-y divide-oli">
            {highlights.map((h) => (
              <li key={`${h.groupId}-${h.kind}-${h.userId}`} className="flex min-h-12 items-center justify-between gap-3 py-2">
                <span className="min-w-0 text-body break-words">
                  {h.kind === "owed" ? `${h.name} trả bạn ` : `Bạn trả ${h.name} `}
                  <span className={`num ${h.kind === "owed" ? "text-muc" : "text-do"}`}>{formatVnd(h.amount)}</span>
                  <span className="block text-caption text-chi-nhat">Nhóm {h.groupName}</span>
                </span>
                {h.kind === "owed" ? (
                  <RemindButton name={h.name} amount={formatVnd(h.amount)} groupName={h.groupName} />
                ) : (
                  <Link href={`/groups/${h.groupId}/payments/new?to=${h.userId}&amount=${h.amount}`} className={buttonVariants({ variant: "outline" })} aria-label={`Trả ${h.name} ${formatVnd(h.amount)} trong nhóm ${h.groupName}`}>
                    Trả
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {latestBills.length > 0 ? (
        <section className="sheet" aria-labelledby="latest">
          <h2 id="latest" className="mb-3 text-title font-semibold">
            Bill mới nhất
          </h2>
          <ul className="divide-y divide-oli">
            {latestBills.map((b) => (
              <li key={b.id}>
                <Link href={`/bills/${b.id}`} className="flex items-baseline justify-between gap-4 px-1 py-3 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring">
                  <span className="min-w-0">
                    <span className="block truncate text-body font-medium">{b.title}</span>
                    <span className="block truncate text-caption text-chi-nhat">
                      {formatYmd(b.occurredAt)}, {b.payer.name} trả. Nhóm {b.group.name}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="num block text-body font-semibold">{formatVnd(b.totalAmount)}</span>
                    <span className="num block text-caption text-chi-nhat">{b.myShare === null ? "Bạn không tham gia" : `Phần bạn ${formatVnd(b.myShare)}`}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      </div>

      <div className="sheet mt-10 grid gap-10 md:grid-cols-2">
        <section aria-labelledby="new-group">
          <h2 id="new-group" className="mb-4 text-title font-semibold">
            Tạo nhóm mới
          </h2>
          <ResetOnLeave>
            <CreateGroupForm />
          </ResetOnLeave>
        </section>
        <section aria-labelledby="join-group">
          <h2 id="join-group" className="mb-4 text-title font-semibold">
            Vào nhóm bằng mã mời
          </h2>
          <ResetOnLeave>
            <JoinGroupForm />
          </ResetOnLeave>
        </section>
      </div>
    </div>
  );
}
