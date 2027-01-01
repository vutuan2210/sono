/**
 * Dữ liệu mẫu (M7.1), theo kịch bản trong docs/database-design.md §7.
 * Chạy bằng `npm run db:reset` (xóa DB, migrate lại, rồi chạy file này) hoặc riêng `npx prisma db seed`.
 *
 * Không ghi số tiền chia cứng: mọi phần chia do `splitEqual`, `splitExact`, `splitPercent` của domain/ tính,
 * nên seed dùng đúng quy tắc làm tròn của app. Cuối file tự kiểm BR2 (Σ phần = tổng bill) và BR3 (Σ số dư = 0).
 */
import { PrismaClient, type SplitType } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomInt } from "node:crypto";
import { computeNet } from "../src/domain/balance";
import { splitEqual, splitExact, splitPercent } from "../src/domain/split";
import type { Share } from "../src/domain/types";
import { ymdToDate } from "../src/lib/dates";

const prisma = new PrismaClient();
const PASSWORD = "Matkhau12345"; // mật khẩu demo chung cho 5 tài khoản

const USERS = [
  { key: "A", name: "An", email: "an@demo.vn" },
  { key: "B", name: "Bình", email: "binh@demo.vn" },
  { key: "C", name: "Chi", email: "chi@demo.vn" },
  { key: "D", name: "Dũng", email: "dung@demo.vn" },
  { key: "E", name: "Em", email: "em@demo.vn" },
] as const;
type Key = (typeof USERS)[number]["key"];

const inviteCode = () => Array.from({ length: 10 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randomInt(32)]).join("");
const at = (ymd: string, hour = 9) => new Date(`${ymd}T0${hour}:00:00+07:00`); // mốc giờ Việt Nam, để createdAt có thứ tự hợp lý

type BillSpec =
  | { kind: "equal"; title: string; date: string; total: number; payer: Key; who: Key[]; deleted?: boolean }
  | { kind: "exact"; title: string; date: string; payer: Key; parts: Partial<Record<Key, number>> }
  | { kind: "percent"; title: string; date: string; total: number; payer: Key; bp: Partial<Record<Key, number>> };
interface PaySpec { from: Key; to: Key; amount: number; date: string; note?: string; deleted?: boolean }
interface GroupSpec { name: string; owner: Key; members: Key[]; left?: { key: Key; date: string }; joined: string; bills: BillSpec[]; payments: PaySpec[] }

const GROUPS: GroupSpec[] = [
  {
    name: "Phòng 302", owner: "A", members: ["A", "B", "C", "D"], joined: "2026-10-01",
    bills: [
      { kind: "equal", title: "Tiền điện", date: "2026-10-05", total: 600000, payer: "A", who: ["A", "B", "C", "D"] }, // chia đều chẵn
      { kind: "equal", title: "Lẩu", date: "2026-10-18", total: 100000, payer: "B", who: ["A", "B", "C"] }, //          làm tròn 100.000/3
      { kind: "exact", title: "Đi chợ", date: "2026-11-02", payer: "C", parts: { A: 100000, B: 50000, C: 120000, D: 80000 } },
      { kind: "percent", title: "Internet", date: "2026-11-10", total: 300000, payer: "D", bp: { A: 4000, B: 2000, C: 2000, D: 2000 } },
      { kind: "equal", title: "Trả hộ", date: "2026-12-01", total: 90000, payer: "A", who: ["B", "C", "D"] }, //       người trả không tham gia
      { kind: "equal", title: "Bill nhập nhầm", date: "2026-12-05", total: 200000, payer: "B", who: ["A", "B"], deleted: true },
    ],
    payments: [
      { from: "B", to: "A", amount: 200000, date: "2026-11-20", note: "Trả tiền điện, tiền lẩu" },
      { from: "D", to: "A", amount: 20000, date: "2026-12-02" }, //                                                  D về 0 ₫: demo rời nhóm
      { from: "C", to: "A", amount: 50000, date: "2026-12-03", deleted: true },
    ],
  },
  {
    name: "Đà Lạt", owner: "B", members: ["A", "B", "C", "E"], joined: "2026-11-15",
    bills: [
      { kind: "equal", title: "Xe khách", date: "2026-11-20", total: 800000, payer: "B", who: ["A", "B", "C", "E"] },
      { kind: "percent", title: "Homestay", date: "2026-11-20", total: 1500000, payer: "E", bp: { A: 3000, B: 3000, C: 2000, E: 2000 } },
      { kind: "exact", title: "Ăn tối", date: "2026-11-21", payer: "A", parts: { A: 100000, B: 125000, C: 110000, E: 120000 } },
      { kind: "equal", title: "Cà phê", date: "2026-11-22", total: 50000, payer: "C", who: ["B", "C", "E"] }, //         dư 2 đồng
      { kind: "equal", title: "Vé tham quan", date: "2026-11-22", total: 400000, payer: "B", who: ["A", "B", "C", "E"] },
    ],
    payments: [
      { from: "A", to: "E", amount: 395000, date: "2026-11-25" },
      { from: "C", to: "B", amount: 300000, date: "2026-11-26" },
      { from: "C", to: "E", amount: 400000, date: "2026-11-27", note: "Chuyển dư, chiều nợ đảo lại" }, //              trả dư
    ],
  },
  {
    name: "CLB Guitar", owner: "C", members: ["C", "D", "E", "A"], left: { key: "A", date: "2026-10-20" }, joined: "2026-10-01",
    bills: [
      { kind: "equal", title: "Thuê phòng", date: "2026-10-12", total: 300000, payer: "C", who: ["A", "C", "D", "E"] }, // có người đã rời
      { kind: "exact", title: "Dây đàn", date: "2026-11-15", payer: "D", parts: { C: 60000, D: 100000, E: 80000 } },
      { kind: "percent", title: "Nước", date: "2026-12-03", total: 125000, payer: "E", bp: { C: 3333, D: 3333, E: 3334 } }, // làm tròn khi chia %
      { kind: "equal", title: "Pizza", date: "2026-12-10", total: 100000, payer: "C", who: ["C", "D", "E"] },
    ],
    payments: [{ from: "A", to: "C", amount: 75000, date: "2026-10-15", note: "Trả phần thuê phòng trước khi rời" }], // A về 0 ₫
  },
];

function sharesOf(b: BillSpec): { total: number; split: SplitType; shares: (Share & { percentBp?: number })[] } {
  if (b.kind === "equal") return { total: b.total, split: "EQUAL", shares: splitEqual(b.total, b.who.map((k) => id[k]), id[b.payer]) };
  if (b.kind === "exact") {
    const inputs = Object.entries(b.parts).map(([k, amount]) => ({ userId: id[k as Key], amount: amount! }));
    return { total: inputs.reduce((s, x) => s + x.amount, 0), split: "EXACT", shares: splitExact(inputs.reduce((s, x) => s + x.amount, 0), inputs) };
  }
  const inputs = Object.entries(b.bp).map(([k, bp]) => ({ userId: id[k as Key], bp: bp! }));
  const bpOf = new Map(inputs.map((x) => [x.userId, x.bp]));
  return { total: b.total, split: "PERCENT", shares: splitPercent(b.total, inputs, id[b.payer]).map((s) => ({ ...s, percentBp: bpOf.get(s.userId) })) };
}

const id = {} as Record<Key, string>;

async function main() {
  const passwordHash = await bcrypt.hash(PASSWORD, 12);
  for (const u of USERS) id[u.key] = (await prisma.user.create({ data: { email: u.email, name: u.name, passwordHash } })).id;

  const report: string[] = [];
  for (const g of GROUPS) {
    const group = await prisma.group.create({
      data: {
        name: g.name, inviteCode: inviteCode(), createdById: id[g.owner],
        members: {
          create: g.members.map((k) => ({
            userId: id[k], role: k === g.owner ? ("OWNER" as const) : ("MEMBER" as const),
            joinedAt: at(g.joined), leftAt: g.left?.key === k ? at(g.left.date) : null,
          })),
        },
      },
    });

    const billsForCheck: { payerId: string; totalAmount: number; shares: Share[]; deletedAt?: Date | null }[] = [];
    for (const b of g.bills) {
      const { total, split, shares } = sharesOf(b);
      const sum = shares.reduce((s, x) => s + x.amount, 0);
      if (sum !== total) throw new Error(`BR2: "${b.title}" có tổng các phần ${sum}, khác tổng bill ${total}`); // BR2
      const deletedAt = b.kind === "equal" && b.deleted ? at(b.date, 9) : null;
      await prisma.bill.create({
        data: {
          groupId: group.id, title: b.title, totalAmount: total, payerId: id[b.payer], splitType: split,
          occurredAt: ymdToDate(b.date), createdById: id[b.payer], createdAt: at(b.date), deletedAt,
          shares: { create: shares.map((s) => ({ userId: s.userId, amount: s.amount, percentBp: s.percentBp ?? null })) },
        },
      });
      billsForCheck.push({ payerId: id[b.payer], totalAmount: total, shares, deletedAt });
    }
    const paymentsForCheck = [];
    for (const p of g.payments) {
      const deletedAt = p.deleted ? at(p.date, 9) : null;
      await prisma.payment.create({
        data: { groupId: group.id, fromUserId: id[p.from], toUserId: id[p.to], amount: p.amount, note: p.note ?? null, paidAt: at(p.date), createdById: id[p.from], createdAt: at(p.date), deletedAt },
      });
      paymentsForCheck.push({ fromUserId: id[p.from], toUserId: id[p.to], amount: p.amount, deletedAt });
    }

    const net = computeNet(billsForCheck, paymentsForCheck); // BR3: tự assert tổng số dư = 0
    const name = (uid: string) => USERS.find((u) => id[u.key] === uid)!.name;
    report.push(`${g.name}: ` + [...net].map(([uid, v]) => `${name(uid)} ${v.toLocaleString("vi-VN")}`).join(", "));
    if (g.left && (net.get(id[g.left.key]) ?? 0) !== 0) throw new Error(`${g.name}: người đã rời phải có số dư 0`);
    if (g.name === "Phòng 302" && ![...net.values()].some((v) => v === 0)) throw new Error("Phòng 302 cần ít nhất một người có số dư 0 để demo rời nhóm");
  }

  console.log("Seed xong: 5 người dùng, 3 nhóm. Mật khẩu chung:", PASSWORD);
  console.log("Tài khoản:", USERS.map((u) => u.email).join(", "));
  console.log("Số dư (âm: đang nợ):\n  " + report.join("\n  "));
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
