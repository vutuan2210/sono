import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BillForm } from "@/components/bills/bill-form";
import { AppShell } from "@/components/layout/app-shell";
import { todayInVietnam } from "@/lib/dates";
import { orNotFound } from "@/server/page-errors";
import { requirePageUser } from "@/server/services/access";
import { listMembers } from "@/server/services/group.service";

export const metadata: Metadata = { title: "Thêm bill" };

export default function NewBillPage({ params }: PageProps<"/groups/[groupId]/bills/new">) {
  return (
    <AppShell>
      <Suspense fallback={null}>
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
      <p className="text-caption">
        <Link href={`/groups/${groupId}`} className="text-chi-nhat hover:underline">
          Về nhóm
        </Link>
      </p>
      <h1 className="mt-2 mb-6 font-heading text-h1 font-bold tracking-tight text-balance">Bill mới</h1>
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
    </>
  );
}
