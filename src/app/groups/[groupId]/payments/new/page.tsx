import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PageTop } from "@/components/layout/page-top";
import { PaymentForm } from "@/components/payments/payment-form";
import { ResetOnLeave } from "@/components/reset-on-leave";
import { todayInVietnam } from "@/lib/dates";
import { orNotFound } from "@/server/page-errors";
import { requirePageUser } from "@/server/services/access";
import { listMembers } from "@/server/services/group.service";

export const metadata: Metadata = { title: "Ghi nhận thanh toán" };

export default function NewPaymentPage({ params, searchParams }: PageProps<"/groups/[groupId]/payments/new">) {
  return (
    <AppShell>
      <Suspense fallback={<PageSkeleton />}>
        <NewPaymentContent params={params} searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}

async function NewPaymentContent({ params, searchParams }: Pick<PageProps<"/groups/[groupId]/payments/new">, "params" | "searchParams">) {
  const { groupId } = await params;
  const query = await searchParams;
  const { user } = await requirePageUser(`/groups/${groupId}/payments/new`);
  const members = await orNotFound(listMembers(user.id, groupId, false));
  const others = members.filter((m) => m.userId !== user.id);

  // Từ nút [Trả]: `?to=<userId>&amount=<số>`. Giá trị từ URL KHÔNG đáng tin, nên chỉ nhận khi hợp lệ, còn lại bỏ qua
  // (người nhận phải là người khác đang ở nhóm; số tiền phải là số nguyên 1 đến 1 tỷ). Server vẫn kiểm lại khi lưu.
  const toParam = typeof query.to === "string" ? query.to : "";
  const toUserId = others.find((m) => m.userId === toParam)?.userId ?? others[0]?.userId ?? "";
  const rawAmount = typeof query.amount === "string" && /^\d{1,10}$/.test(query.amount) ? Number(query.amount) : null;
  const amount = rawAmount !== null && rawAmount >= 1 && rawAmount <= 1_000_000_000 ? rawAmount : null;

  return (
    <>
      <PageTop back={{ href: `/groups/${groupId}`, label: "Về nhóm" }} title="Ghi nhận thanh toán" />
      <div className="sheet -mt-12 max-w-2xl">
        {others.length === 0 ? (
          <p className="text-body text-chi-nhat">Nhóm chưa có người khác để ghi nhận thanh toán. Hãy mời bạn bè vào nhóm trước.</p>
        ) : (
          <ResetOnLeave>
            <PaymentForm
              groupId={groupId}
              meId={user.id}
              members={members.map((m) => ({ userId: m.userId, name: m.name, active: true }))}
              initial={{ fromUserId: user.id, toUserId, amount, paidAt: todayInVietnam(), note: "" }}
            />
          </ResetOnLeave>
        )}
      </div>
    </>
  );
}
