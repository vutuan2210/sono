import "server-only";
import { computeStats, monthsBetween, addMonths } from "@/domain/stats";
import { compareId } from "@/domain/money";
import { dateToYmd, ymdToDate } from "@/lib/dates";
import type { StatsRange } from "@/schemas/stats";
import { prisma } from "../db";
import { requireMember } from "./access";
import { getBalances, groupNet } from "./balance.service";
import { fromDomainError } from "./errors";

/**
 * Thống kê chi tiêu của một nhóm trong khoảng tháng `{from, to}` (FR-S1 đến FR-S4).
 * Chỉ tính BILL; thanh toán là chuyển tiền trả nợ nên không phải chi tiêu và không có mặt ở đây.
 * `topDebtor` KHÔNG theo bộ lọc tháng: nợ là số cộng dồn nên không có "nợ trong một tháng". Đó là số dư ròng HIỆN TẠI
 * của cả nhóm (cùng nguồn với sổ nợ), người đang nợ nhiều nhất; bằng nhau thì userId nhỏ hơn.
 */
export async function getGroupStats(userId: string, groupId: string, range: StatsRange) {
  await requireMember(userId, groupId);
  const months = monthsBetween(range.from, range.to);
  const [rows, members, net] = await Promise.all([
    prisma.bill.findMany({
      where: {
        groupId,
        deletedAt: null,
        // [ngày 1 của `from`, ngày 1 của tháng sau `to`): so sánh cột DATE, không qua múi giờ.
        occurredAt: { gte: ymdToDate(`${range.from}-01`), lt: ymdToDate(`${addMonths(range.to, 1)}-01`) },
      },
      select: { payerId: true, totalAmount: true, occurredAt: true, shares: { select: { userId: true, amount: true } } },
    }),
    prisma.groupMember.findMany({ where: { groupId }, select: { userId: true, leftAt: true, user: { select: { name: true } } } }),
    groupNet(prisma, groupId),
  ]);

  let stats;
  try {
    stats = computeStats(rows.map((b) => ({ ...b, occurredAt: dateToYmd(b.occurredAt) })), months);
  } catch (err) {
    throw fromDomainError(err);
  }

  const info = new Map(members.map((m) => [m.userId, { name: m.user.name, isActive: m.leftAt === null }]));
  // Người đang ở nhóm luôn hiện (kể cả 0 ₫); người đã rời chỉ hiện khi có số trong khoảng này.
  const byId = new Map(stats.byMember.map((m) => [m.userId, m]));
  const byMember = [...members.filter((m) => m.leftAt === null || byId.has(m.userId)).map((m) => byId.get(m.userId) ?? { userId: m.userId, paid: 0, consumed: 0 })]
    .sort((a, b) => b.paid - a.paid || compareId(a.userId, b.userId))
    .map((m) => ({ ...m, name: info.get(m.userId)?.name ?? "", isActive: info.get(m.userId)?.isActive ?? false }));

  const debtor = [...net].filter(([, v]) => v < 0).sort(([ia, a], [ib, b]) => a - b || compareId(ia, ib))[0];
  return {
    from: range.from,
    to: range.to,
    totalSpent: stats.totalSpent,
    billCount: stats.billCount,
    byMonth: stats.byMonth,
    byMember,
    topPayer: stats.topPayer ? { ...stats.topPayer, name: info.get(stats.topPayer.userId)?.name ?? "" } : null,
    topDebtor: debtor ? { userId: debtor[0], name: info.get(debtor[0])?.name ?? "", amount: -debtor[1] } : null,
  };
}

export type GroupStats = Awaited<ReturnType<typeof getGroupStats>>;

const HIGHLIGHT_LIMIT = 5;
const LATEST_BILLS = 10;

/**
 * Tóm tắt cho trang chủ (FR-S5, FR-S6) của một người, chỉ trong các nhóm họ ĐANG ở (và nhóm chưa xóa):
 * - `groups`: mỗi nhóm có `myNet` (số dư của bạn) và `mySpent` (tổng các phần BẠN phải chịu trong nhóm, như "đã tiêu" ở FR-S4).
 * - `highlights`: các khoản nợ nổi bật, lấy từ đúng danh sách "Để cả nhóm hết nợ" của từng nhóm (`me.owes`, `me.owedBy`),
 *   lớn nhất trước, tối đa 5. Vì cùng nguồn nên khớp với trang nhóm.
 * - `latestBills`: tối đa 10 bill mới nhất của các nhóm đó.
 */
export async function getMySummary(userId: string) {
  const memberships = await prisma.groupMember.findMany({
    where: { userId, leftAt: null, group: { deletedAt: null } },
    orderBy: { joinedAt: "desc" },
    select: { role: true, group: { select: { id: true, name: true } } },
  });
  const groupIds = memberships.map((m) => m.group.id);
  const [balances, myShares, bills] = await Promise.all([
    Promise.all(groupIds.map((id) => getBalances(userId, id))),
    prisma.billShare.findMany({
      where: { userId, bill: { deletedAt: null, groupId: { in: groupIds } } },
      select: { amount: true, bill: { select: { groupId: true } } },
    }),
    prisma.bill.findMany({
      where: { deletedAt: null, groupId: { in: groupIds } },
      orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
      take: LATEST_BILLS,
      select: {
        id: true,
        title: true,
        occurredAt: true,
        totalAmount: true,
        group: { select: { id: true, name: true } },
        payer: { select: { id: true, name: true } },
        shares: { where: { userId }, select: { amount: true } },
      },
    }),
  ]);

  const spent = new Map<string, number>();
  for (const s of myShares) spent.set(s.bill.groupId, (spent.get(s.bill.groupId) ?? 0) + s.amount);

  const groups = memberships.map((m, i) => ({ id: m.group.id, name: m.group.name, role: m.role, memberCount: balances[i].members.filter((x) => x.isActive).length, myNet: balances[i].me.net, mySpent: spent.get(m.group.id) ?? 0 }));
  const highlights = memberships
    .flatMap((m, i) => [
      ...balances[i].me.owes.map((o) => ({ kind: "owe" as const, groupId: m.group.id, groupName: m.group.name, userId: o.userId, name: o.name, amount: o.amount })),
      ...balances[i].me.owedBy.map((o) => ({ kind: "owed" as const, groupId: m.group.id, groupName: m.group.name, userId: o.userId, name: o.name, amount: o.amount })),
    ])
    .sort((a, b) => b.amount - a.amount || compareId(a.userId, b.userId) || compareId(a.groupId, b.groupId))
    .slice(0, HIGHLIGHT_LIMIT);
  const latestBills = bills.map((b) => ({
    id: b.id,
    title: b.title,
    occurredAt: dateToYmd(b.occurredAt),
    totalAmount: b.totalAmount,
    group: b.group,
    payer: b.payer,
    myShare: b.shares[0]?.amount ?? null, // null: bạn không tham gia bill này
  }));
  return { groups, highlights, latestBills };
}

export type MySummary = Awaited<ReturnType<typeof getMySummary>>;
