import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BillForm } from "@/components/bills/bill-form";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageTop } from "@/components/layout/page-top";
import { ResetOnLeave } from "@/components/reset-on-leave";
import { orNotFound } from "@/server/page-errors";
import { requirePageUser } from "@/server/services/access";
import { getBill } from "@/server/services/bill.service";
import { listMembers } from "@/server/services/group.service";

export const metadata: Metadata = { title: "Sửa bill" };

export default function EditBillPage({ params }: PageProps<"/bills/[billId]/edit">) {
  return (
    <AppShell>
      <Suspense fallback={<PageSkeleton />}>
        <EditBillContent params={params} />
      </Suspense>
    </AppShell>
  );
}

async function EditBillContent({ params }: Pick<PageProps<"/bills/[billId]/edit">, "params">) {
  const { billId } = await params;
  const { user } = await requirePageUser(`/bills/${billId}/edit`);
  const bill = await orNotFound(getBill(user.id, billId));
  if (!bill.canEdit) redirect(`/bills/${billId}`); // xem được nhưng không có quyền sửa
  const all = await listMembers(user.id, bill.groupId, true);
  // Chọn được: người đang ở nhóm. Người đã rời chỉ hiện khi họ đã nằm trong bill này (để giữ nguyên phần của họ).
  const involved = new Set([bill.payer.id, ...bill.shares.map((s) => s.userId)]);
  const members = all.filter((m) => m.leftAt === null || involved.has(m.userId)).map((m) => ({ userId: m.userId, name: m.name, active: m.leftAt === null }));
  const pct = (p: number) => String(p).replace(".", ",");
  return (
    <>
      <PageTop back={{ href: `/bills/${bill.id}`, label: "Về chi tiết bill" }} title="Sửa bill" />
      <div className="sheet -mt-12 max-w-2xl">
        {/* key theo version: sau mỗi lần lưu, form dựng lại từ dữ liệu mới, không giữ trạng thái cũ của trang đã lưu đệm. */}
        <ResetOnLeave>
          <BillForm
            key={bill.version}
            groupId={bill.groupId}
            members={members}
            edit={{ billId: bill.id, version: bill.version, lockedMoney: bill.lockedFields !== undefined }}
            initial={{
              title: bill.title,
              description: bill.description ?? "",
              occurredAt: bill.occurredAt,
              totalAmount: bill.totalAmount,
              payerId: bill.payer.id,
              splitType: bill.splitType,
              selected: bill.shares.map((s) => s.userId),
              exact: Object.fromEntries(bill.shares.map((s) => [s.userId, String(s.amount)])),
              percent: Object.fromEntries(bill.shares.filter((s) => s.percent !== undefined).map((s) => [s.userId, pct(s.percent as number)])),
            }}
          />
        </ResetOnLeave>
      </div>
    </>
  );
}
