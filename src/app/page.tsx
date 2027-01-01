import { Suspense } from "react";
import Link from "next/link";
import { CreateGroupForm } from "@/components/groups/create-group-form";
import { JoinGroupForm } from "@/components/groups/join-group-form";
import { AppShell } from "@/components/layout/app-shell";
import { formatVnd } from "@/lib/format-vnd";
import { requirePageUser } from "@/server/services/access";
import { listMyGroups } from "@/server/services/group.service";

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
  const groups = await listMyGroups(user.id);
  return (
    <>
      {groups.length === 0 ? (
        <p className="mt-2 text-body text-chi-nhat">Bạn chưa ở nhóm nào. Tạo nhóm đầu tiên, hoặc nhập mã hay link mời mà bạn bè gửi.</p>
      ) : (
        <ul className="mt-4 divide-y divide-oli border-y border-oli">
          {groups.map((g) => (
            <li key={g.id}>
              <Link href={`/groups/${g.id}`} className="flex items-baseline justify-between gap-4 px-1 py-3 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring">
                <span className="min-w-0 truncate text-title font-semibold">{g.name}</span>
                <span className="shrink-0 text-right">
                  <span className="block text-caption text-chi-nhat">
                    {g.memberCount} người{g.myRole === "OWNER" ? ", bạn là trưởng nhóm" : ""}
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
