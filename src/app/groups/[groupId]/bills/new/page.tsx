import type { Metadata } from "next";
import { Suspense } from "react";
import { BillForm } from "@/components/bills/bill-form";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageTop } from "@/components/layout/page-top";
import { ResetOnLeave } from "@/components/reset-on-leave";
import { todayInVietnam } from "@/lib/dates";
import { orNotFound } from "@/server/page-errors";
import { requirePageUser } from "@/server/services/access";
import { listMembers } from "@/server/services/group.service";

export const metadata: Metadata = { title: "Thêm bill" };

export default function NewBillPage({ params }: PageProps<"/groups/[groupId]/bills/new">) {
  return (
    <AppShell>
      <Suspense fallback={<PageSkeleton />}>
        <NewBillContent params={params} />
      </Suspense>
    </AppShell>
  );
}

async function NewBillContent({ params }: Pick<PageProps<"/groups/[groupId]/bills/new">, "params">) {
  const { groupId } = await params;
  const { user } = await requirePageUser(`/groups/${groupId}/bills/new`);
  const members = await orNotFound(listMembers(user.id, groupId, false));
  return (
    <>
      <PageTop back={{ href: `/groups/${groupId}`, label: "Về nhóm" }} title="Bill mới" />
      <div className="sheet -mt-12 max-w-2xl">
        <ResetOnLeave>
          <BillForm
            groupId={groupId}
            members={members.map((m) => ({ userId: m.userId, name: m.name, active: true }))}
            // Ngày mặc định tính ở server (giờ Việt Nam) rồi truyền xuống, client không tự tính lúc render.
            initial={{
              title: "",
              description: "",
              occurredAt: todayInVietnam(),
              totalAmount: null,
              payerId: user.id,
              splitType: "EQUAL",
              selected: members.map((m) => m.userId),
              exact: {},
              percent: {},
            }}
          />
        </ResetOnLeave>
      </div>
    </>
  );
}
