import { Suspense } from "react";
import Link from "next/link";
import { CreateGroupForm } from "@/components/groups/create-group-form";
import { JoinGroupForm } from "@/components/groups/join-group-form";
import { AppShell } from "@/components/layout/app-shell";
import { RemindButton } from "@/components/ledger/remind-button";
import { buttonVariants } from "@/components/ui/button";
import { formatYmd } from "@/lib/dates";
import { formatVnd } from "@/lib/format-vnd";
import { requirePageUser } from "@/server/services/access";
import { getMySummary } from "@/server/services/stats.service";

export default function Home() {
  return (
    <AppShell>
      <h1 className="font-heading text-h1 font-bold tracking-tight text-balance">Nhóm của bạn</h1>
      <Suspense fallback={null}>
        <GroupsContent />
      </Suspense>
    </AppShell>
  );
}

async function GroupsContent() {
  const { user } = await requirePageUser("/");
  const { groups, highlights, latestBills } = await getMySummary(user.id);
  return (
    <>
      {groups.length === 0 ? (
        <p className="mt-2 text-body text-chi-nhat">Bạn chưa ở nhóm nào. Tạo nhóm đầu tiên, hoặc nhập mã hay link mời mà bạn bè gửi.</p>
      ) : (
        <ul className="mt-4 divide-y divide-oli border-y border-oli">
          {groups.map((g) => (
            <li key={g.id}>
              <Link href={`/groups/${g.id}`} className="flex flex-col gap-1 px-1 py-3 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                <span className="min-w-0 truncate text-title font-semibold">{g.name}</span>
                <span className="sm:shrink-0 sm:text-right">
                  <span className="block text-caption text-chi-nhat">
                    {g.memberCount} người{g.role === "OWNER" ? ", bạn là trưởng nhóm" : ""}. Bạn đã tiêu <span className="num">{formatVnd(g.mySpent)}</span>
                  </span>
                  <span className={`block text-caption num font-medium ${g.myNet > 0 ? "text-muc" : g.myNet < 0 ? "text-do" : "text-chi-nhat"}`}>
                    {g.myNet > 0 ? `Bạn được nợ ${formatVnd(g.myNet)}` : g.myNet < 0 ? `Bạn đang nợ ${formatVnd(-g.myNet)}` : "Bạn đã hết nợ"}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {highlights.length > 0 ? (
        <section className="mt-10" aria-labelledby="highlights">
          <h2 id="highlights" className="mb-3 text-title font-semibold">
            Khoản nợ nổi bật
          </h2>
          <ul className="divide-y divide-oli border-y border-oli">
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
        <section className="mt-10" aria-labelledby="latest">
          <h2 id="latest" className="mb-3 text-title font-semibold">
            Bill mới nhất
          </h2>
          <ul className="divide-y divide-oli border-y border-oli">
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

      <div className="mt-10 grid gap-10 md:grid-cols-2">
        <section aria-labelledby="new-group">
          <h2 id="new-group" className="mb-4 text-title font-semibold">
            Tạo nhóm mới
          </h2>
          <CreateGroupForm />
        </section>
        <section aria-labelledby="join-group">
          <h2 id="join-group" className="mb-4 text-title font-semibold">
            Vào nhóm bằng mã mời
          </h2>
          <JoinGroupForm />
        </section>
      </div>
    </>
  );
}
