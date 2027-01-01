import "server-only";
import { Prisma } from "@prisma/client";
import { inviteCodeParam, type CreateGroupInput, type UpdateGroupInput } from "@/schemas/group";
import { inviteLimiter } from "../auth/rate-limit";
import { prisma } from "../db";
import { generateInviteCode } from "../groups/invite-code";
import { lockGroup, requireMember, requireOwner } from "./access";
import { groupNet } from "./balance.service";
import { notFound, rateLimited } from "./errors";

/** Chỉ đếm người ĐANG ở nhóm (leftAt = null). */
const ACTIVE_COUNT = { select: { members: { where: { leftAt: null } } } } as const;

/** Lỗi P2002 (vi phạm UNIQUE) xảy ra đúng ở cột mã mời? Prisma báo `meta.target` là mảng cột hoặc tên index. */
function isInviteCodeCollision(err: unknown): boolean {
  if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== "P2002") return false;
  const target = err.meta?.target;
  return Array.isArray(target) ? target.includes("inviteCode") : String(target ?? "").includes("inviteCode");
}

/** Thử tối đa 3 lần với mã mời mới; 36^10 mã nên trùng gần như không bao giờ, nhưng DB UNIQUE mới là chỗ chặn chắc chắn. */
async function withFreshInviteCode<T>(attempt: (code: string) => Promise<T>): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await attempt(generateInviteCode());
    } catch (err) {
      if (i < 3 && isInviteCodeCollision(err)) continue;
      throw err;
    }
  }
}

/** Các nhóm mà người này ĐANG ở, mới tham gia gần nhất trước. */
export async function listMyGroups(userId: string) {
  const rows = await prisma.groupMember.findMany({
    where: { userId, leftAt: null, group: { deletedAt: null } },
    orderBy: { joinedAt: "desc" },
    select: { role: true, group: { select: { id: true, name: true, _count: ACTIVE_COUNT } } },
  });
  // `myNet`: số dư của bạn trong từng nhóm (dương: được nợ, âm: đang nợ). Tính từ bill và thanh toán, không lưu ở đâu.
  const nets = await Promise.all(rows.map((r) => groupNet(prisma, r.group.id)));
  return rows.map((r, i) => ({ id: r.group.id, name: r.group.name, myRole: r.role, memberCount: r.group._count.members, myNet: nets[i].get(userId) ?? 0 }));
}

/** Tạo nhóm; người tạo thành trưởng nhóm. Nhóm và dòng thành viên được tạo trong cùng một transaction. */
export async function createGroup(userId: string, input: CreateGroupInput) {
  return withFreshInviteCode((inviteCode) =>
    prisma.group.create({
      data: {
        name: input.name,
        inviteCode,
        createdById: userId,
        members: { create: { userId, role: "OWNER" } },
      },
      select: { id: true, name: true, inviteCode: true },
    }),
  );
}

export async function getGroup(userId: string, groupId: string) {
  const member = await requireMember(userId, groupId);
  const group = await prisma.group.findUniqueOrThrow({
    where: { id: groupId },
    select: { id: true, name: true, inviteCode: true, _count: ACTIVE_COUNT },
  });
  const spent = await prisma.bill.aggregate({ where: { groupId, deletedAt: null }, _sum: { totalAmount: true } });
  return { id: group.id, name: group.name, inviteCode: group.inviteCode, myRole: member.role, memberCount: group._count.members, totalSpent: spent._sum.totalAmount ?? 0 };
}

export async function updateGroup(userId: string, groupId: string, input: UpdateGroupInput) {
  await requireOwner(userId, groupId);
  return prisma.group.update({ where: { id: groupId }, data: { name: input.name }, select: { id: true, name: true } });
}

/** Đổi mã mời: mã cũ hết hiệu lực ngay (cột inviteCode bị ghi đè). */
export async function regenerateInviteCode(userId: string, groupId: string) {
  await requireOwner(userId, groupId);
  return withFreshInviteCode((inviteCode) =>
    prisma.group.update({
      where: { id: groupId },
      data: { inviteCode, inviteCodeUpdatedAt: new Date() },
      select: { inviteCode: true },
    }),
  );
}

export async function listMembers(userId: string, groupId: string, includeLeft: boolean) {
  await requireMember(userId, groupId);
  const rows = await prisma.groupMember.findMany({
    where: { groupId, ...(includeLeft ? {} : { leftAt: null }) },
    // Postgres xếp enum theo thứ tự KHAI BÁO (OWNER trước MEMBER), nên "asc" là trưởng nhóm đứng đầu; sau đó người vào sớm xếp trước.
    orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
    select: { userId: true, role: true, joinedAt: true, leftAt: true, user: { select: { name: true } } },
  });
  return rows.map((m) => ({ userId: m.userId, name: m.user.name, role: m.role, joinedAt: m.joinedAt, leftAt: m.leftAt }));
}

/**
 * Tra nhóm theo mã mời, có giới hạn đoán mã. Chỉ lần tra TRƯỢT mới bị đếm (10 lần/15 phút/người dùng):
 * mã đúng không tốn lượt. Mã sai định dạng cũng tính là trượt, để không lách bằng cách gửi rác.
 * Dùng chung cho GET (xem trước) và POST (vào nhóm), nếu không POST sẽ thành đường vòng để dò mã.
 */
async function findGroupByInviteCode(userId: string, rawCode: string) {
  const key = `inv:${userId}`;
  const locked = inviteLimiter.retryAfterSeconds(key);
  if (locked > 0) throw rateLimited(locked);

  // inviteCodeParam: cắt khoảng trắng, đổi chữ HOA, kiểm mẫu giống CHECK của DB. Sai mẫu thì coi như không tìm thấy.
  const parsed = inviteCodeParam.safeParse(rawCode);
  const code = parsed.success ? parsed.data : null;
  const group = code
    ? await prisma.group.findUnique({ where: { inviteCode: code, deletedAt: null }, select: { id: true, name: true, _count: ACTIVE_COUNT } })
    : null;
  if (!code || !group) {
    const lockedNow = inviteLimiter.recordFailure(key);
    if (lockedNow > 0) throw rateLimited(lockedNow);
    throw notFound();
  }
  return { code, group };
}

/** Xem trước nhóm trước khi vào. KHÔNG ghi gì vào DB (GET phải an toàn, link mời bị bot xem trước cũng không sao). */
export async function previewInvite(userId: string, rawCode: string) {
  const { group } = await findGroupByInviteCode(userId, rawCode);
  const member = await prisma.groupMember.findUnique({ where: { groupId_userId: { groupId: group.id, userId } } });
  return {
    groupId: group.id,
    name: group.name,
    memberCount: group._count.members,
    alreadyMember: member !== null && member.leftAt === null,
  };
}

/**
 * Vào nhóm bằng mã mời. Gọi lại bao nhiêu lần cũng cho cùng kết quả (idempotent). Ba trường hợp:
 *  - đang ở nhóm: không đổi gì (trưởng nhóm bấm link của chính mình vẫn là trưởng nhóm);
 *  - từng rời (leftAt khác null): kích hoạt lại dòng cũ, vai trò MEMBER, joinedAt = bây giờ (BR13);
 *  - chưa từng vào: tạo dòng mới.
 */
export async function joinByInvite(userId: string, rawCode: string): Promise<{ groupId: string }> {
  const { code, group } = await findGroupByInviteCode(userId, rawCode);
  try {
    await prisma.$transaction(async (tx) => {
      await lockGroup(tx, group.id);
      // Trưởng nhóm có thể vừa đổi mã giữa lúc tra và lúc khóa: mã cũ không còn hiệu lực.
      const current = await tx.group.findUnique({ where: { id: group.id }, select: { inviteCode: true } });
      if (current?.inviteCode !== code) throw notFound();

      const existing = await tx.groupMember.findUnique({ where: { groupId_userId: { groupId: group.id, userId } } });
      if (!existing) {
        await tx.groupMember.create({ data: { groupId: group.id, userId, role: "MEMBER" } });
      } else if (existing.leftAt !== null) {
        await tx.groupMember.update({
          where: { groupId_userId: { groupId: group.id, userId } },
          data: { leftAt: null, joinedAt: new Date(), role: "MEMBER" },
        });
      }
    });
  } catch (err) {
    // Đã có lock nên gần như không xảy ra; nếu hai yêu cầu vẫn đụng khóa chính thì người kia đã vào rồi = thành công.
    if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002")) throw err;
  }
  return { groupId: group.id };
}
