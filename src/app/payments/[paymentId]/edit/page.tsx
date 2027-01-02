import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageTop } from "@/components/layout/page-top";
import { PaymentForm } from "@/components/payments/payment-form";
import { ResetOnLeave } from "@/components/reset-on-leave";
import { orNotFound } from "@/server/page-errors";
import { requirePageUser } from "@/server/services/access";
import { listMembers } from "@/server/services/group.service";
import { getPayment } from "@/server/services/payment.service";

export const metadata: Metadata = { title: "Sửa khoản thanh toán" };

export default function EditPaymentPage({ params }: PageProps<"/payments/[paymentId]/edit">) {
  return (
    <AppShell>
      <Suspense fallback={<PageSkeleton />}>
        <EditPaymentContent params={params} />
      </Suspense>
    </AppShell>
  );
}

async function EditPaymentContent({ params }: Pick<PageProps<"/payments/[paymentId]/edit">, "params">) {
  const { paymentId } = await params;
  const { user } = await requirePageUser(`/payments/${paymentId}/edit`);
  const payment = await orNotFound(getPayment(user.id, paymentId));
  if (!payment.canEdit) redirect(`/groups/${payment.groupId}/payments`); // xem được nhưng không có quyền sửa
  const all = await listMembers(user.id, payment.groupId, true);
  const involved = new Set([payment.from.id, payment.to.id]);
  const members = all.filter((m) => m.leftAt === null || involved.has(m.userId)).map((m) => ({ userId: m.userId, name: m.name, active: m.leftAt === null }));
  return (
    <>
      <PageTop back={{ href: `/groups/${payment.groupId}/payments`, label: "Về lịch sử thanh toán" }} title="Sửa khoản thanh toán" />
      <div className="sheet -mt-12 max-w-2xl">
        {/* key theo version: sau mỗi lần lưu, form dựng lại từ dữ liệu mới (giống trang sửa bill). */}
        <ResetOnLeave>
          <PaymentForm
            key={payment.version}
            groupId={payment.groupId}
            meId={user.id}
            members={members}
            edit={{ paymentId: payment.id, version: payment.version, lockedMoney: payment.lockedFields !== undefined }}
            initial={{ fromUserId: payment.from.id, toUserId: payment.to.id, amount: payment.amount, paidAt: payment.paidAt, note: payment.note ?? "" }}
          />
        </ResetOnLeave>
      </div>
    </>
  );
}
