# Thiết kế cơ sở dữ liệu

Phiên bản 0.2, ngày 2026-12-14, trạng thái **đã duyệt**. Bản này thay thế bản nháp cũ (đã chuyển vào `design/archive/`).
Nguồn: review của Database Engineer. `schema.prisma` bên dưới đã chạy `prisma@6.19.3 validate` và hợp lệ. Phần SQL raw đã nằm trong migration `init` và đã áp lên Postgres 16 (2026-12-14). Đã thử: số tiền âm, from = to, email viết hoa, hai trưởng nhóm cùng lúc đều bị DB từ chối.

## 1. Nguyên tắc
- **Tiền** là số nguyên VND, kiểu `Int` (tối đa khoảng 2,1 tỷ). Không dùng float. Không dùng BigInt, vì JSON không serialize được BigInt. Giới hạn nghiệp vụ là 1 ≤ x ≤ 1.000.000.000.
- **Không lưu bảng nợ.** Số dư luôn được tính ra từ Bill, BillShare và Payment (BR4).
- **Xóa mềm**:
  - `GroupMember.leftAt`
  - `Bill.deletedAt`
  - `Payment.deletedAt`
- **Chống ghi đè** khi hai người cùng sửa: Bill và Payment có cột `version Int`. Câu UPDATE kèm `WHERE version = ?`, không khớp dòng nào thì trả 409.
- **Phần trăm** lưu bằng basis point nguyên trong `percentBp` (0–10000). Không dùng Decimal.
- **Ngày phát sinh bill** dùng kiểu `@db.Date` để thống kê theo tháng không lệch múi giờ.
- **Trưởng nhóm** xác định bằng `GroupMember.role`. `Group.createdById` chỉ là thông tin lịch sử, vì quyền trưởng nhóm có thể chuyển cho người khác.
- **Vào lại nhóm** thì kích hoạt lại dòng `GroupMember` cũ: đặt `leftAt = null`, `joinedAt = now()`, `role = MEMBER`.
- **Chưa làm** các bảng của tính năng mở rộng: BillComment, BillPayer, quỹ nhóm.

## 2. ERD

```mermaid
erDiagram
    User ||--o{ Session : "đăng nhập"
    User ||--o{ GroupMember : "tham gia"
    Group ||--o{ GroupMember : "có"
    User ||--o{ Group : "tạo (lịch sử)"
    Group ||--o{ Bill : "chứa"
    Group ||--o{ Payment : "chứa"
    User ||--o{ Bill : "trả (payer)"
    User ||--o{ Bill : "tạo"
    Bill ||--|{ BillShare : "chia thành"
    User ||--o{ BillShare : "chịu phần"
    User ||--o{ Payment : "chuyển"
    User ||--o{ Payment : "nhận"
    User ||--o{ Payment : "ghi nhận"

    User { string id PK
           string email UK "lowercase"
           string phone "nullable"
           string passwordHash
           string name
           string avatarPath "nullable" }
    Session { string id PK "sha256(token)"
              string userId FK
              datetime expiresAt }
    Group { string id PK
            string name
            string inviteCode UK
            string createdById FK }
    GroupMember { string groupId PK
                  string userId PK
                  enum role "OWNER|MEMBER"
                  datetime joinedAt
                  datetime leftAt "null = đang ở nhóm" }
    Bill { string id PK
           string groupId FK
           string title
           int totalAmount "> 0"
           string payerId FK
           enum splitType "EQUAL|EXACT|PERCENT"
           date occurredAt
           string receiptPath "nullable"
           string createdById FK
           datetime deletedAt
           int version }
    BillShare { string billId PK
                string userId PK
                int amount "> 0, tổng = totalAmount"
                int percentBp "nullable" }
    Payment { string id PK
              string groupId FK
              string fromUserId FK
              string toUserId FK "<> from"
              int amount "> 0"
              datetime paidAt
              string createdById FK
              datetime deletedAt
              int version }
```

## 3. schema.prisma (ghim Prisma 6)
Ghim Prisma 6. Prisma 7 bỏ `url` khỏi khối datasource, bắt buộc có `prisma.config.ts` và driver adapter `@prisma/adapter-pg`. Đồ án chỉ có 3 tuần, không nên gánh thêm phần chuyển đổi này.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum GroupRole {
  OWNER
  MEMBER
}

enum SplitType {
  EQUAL
  EXACT
  PERCENT
}

model User {
  id              String        @id @default(cuid())
  email           String        @unique // lowercase + trim ở service
  phone           String?
  passwordHash    String
  name            String
  avatarPath      String?
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt
  sessions        Session[]
  memberships     GroupMember[]
  groupsCreated   Group[]       @relation("GroupCreator")
  billsPaid       Bill[]        @relation("BillPayer")
  billsCreated    Bill[]        @relation("BillCreator")
  shares          BillShare[]
  paymentsOut     Payment[]     @relation("PaymentFrom")
  paymentsIn      Payment[]     @relation("PaymentTo")
  paymentsCreated Payment[]     @relation("PaymentCreator")
}

model Session {
  id         String   @id // sha256(token) hex; token thô chỉ nằm trong cookie
  userId     String
  expiresAt  DateTime
  createdAt  DateTime @default(now())
  lastSeenAt DateTime @default(now())
  userAgent  String?
  user       User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([expiresAt])
}

model Group {
  id                  String        @id @default(cuid())
  name                String
  inviteCode          String        @unique
  inviteCodeUpdatedAt DateTime      @default(now())
  createdById         String
  createdAt           DateTime      @default(now())
  updatedAt           DateTime      @updatedAt
  createdBy           User          @relation("GroupCreator", fields: [createdById], references: [id])
  members             GroupMember[]
  bills               Bill[]
  payments            Payment[]
}

model GroupMember {
  groupId  String
  userId   String
  role     GroupRole @default(MEMBER)
  joinedAt DateTime  @default(now())
  leftAt   DateTime?
  group    Group     @relation(fields: [groupId], references: [id])
  user     User      @relation(fields: [userId], references: [id])

  @@id([groupId, userId])
  @@index([userId])
}

model Bill {
  id          String      @id @default(cuid())
  groupId     String
  title       String
  description String?
  totalAmount Int
  payerId     String
  splitType   SplitType
  occurredAt  DateTime    @db.Date
  receiptPath String?
  createdById String
  createdAt   DateTime    @default(now())
  updatedAt   DateTime    @updatedAt
  deletedAt   DateTime?
  version     Int         @default(0)
  group       Group       @relation(fields: [groupId], references: [id])
  payer       User        @relation("BillPayer", fields: [payerId], references: [id])
  createdBy   User        @relation("BillCreator", fields: [createdById], references: [id])
  shares      BillShare[]

  @@index([groupId, occurredAt(sort: Desc), createdAt(sort: Desc)])
  @@index([payerId])
}

model BillShare {
  billId    String
  userId    String
  amount    Int
  percentBp Int?
  bill      Bill   @relation(fields: [billId], references: [id], onDelete: Cascade)
  user      User   @relation(fields: [userId], references: [id])

  @@id([billId, userId])
  @@index([userId])
}

model Payment {
  id          String    @id @default(cuid())
  groupId     String
  fromUserId  String
  toUserId    String
  amount      Int
  note        String?
  paidAt      DateTime  @default(now())
  createdById String
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
  deletedAt   DateTime?
  version     Int       @default(0)
  group       Group     @relation(fields: [groupId], references: [id])
  from        User      @relation("PaymentFrom", fields: [fromUserId], references: [id])
  to          User      @relation("PaymentTo", fields: [toUserId], references: [id])
  createdBy   User      @relation("PaymentCreator", fields: [createdById], references: [id])

  @@index([groupId, paidAt(sort: Desc)])
  @@index([fromUserId])
  @@index([toUserId])
}
```

`BillShare` dùng `onDelete: Cascade` mà không mâu thuẫn với xóa mềm, vì bill không bao giờ bị xóa cứng. Khi sửa bill, chạy `deleteMany` rồi `createMany` các share, cùng một transaction với bước kiểm tra version.

## 4. Ràng buộc thêm bằng SQL
Prisma không biểu diễn được các ràng buộc này. Quy trình: chạy `prisma migrate dev --create-only`, dán SQL dưới đây vào cuối file migration, rồi chạy `migrate dev`.

```sql
ALTER TABLE "Bill"        ADD CONSTRAINT "Bill_total_pos"       CHECK ("totalAmount" > 0);
ALTER TABLE "BillShare"   ADD CONSTRAINT "BillShare_amount_pos" CHECK ("amount" > 0);
ALTER TABLE "BillShare"   ADD CONSTRAINT "BillShare_bp_range"   CHECK ("percentBp" IS NULL OR "percentBp" BETWEEN 1 AND 10000);
ALTER TABLE "Payment"     ADD CONSTRAINT "Payment_amount_pos"   CHECK ("amount" > 0);
ALTER TABLE "Payment"     ADD CONSTRAINT "Payment_from_ne_to"   CHECK ("fromUserId" <> "toUserId");
ALTER TABLE "GroupMember" ADD CONSTRAINT "GroupMember_left_after_join" CHECK ("leftAt" IS NULL OR "leftAt" >= "joinedAt");
ALTER TABLE "User"        ADD CONSTRAINT "User_email_lower"     CHECK ("email" = lower("email"));
ALTER TABLE "Group"       ADD CONSTRAINT "Group_invite_format"  CHECK ("inviteCode" ~ '^[A-Z0-9]{8,12}$');
-- mỗi nhóm có tối đa 1 trưởng nhóm đang hoạt động
CREATE UNIQUE INDEX "GroupMember_one_active_owner"
  ON "GroupMember"("groupId") WHERE "role" = 'OWNER' AND "leftAt" IS NULL;
```
Lưu ý khi dùng:
- Khi chuyển quyền trưởng nhóm, phải hạ trưởng nhóm cũ xuống MEMBER trước, rồi mới nâng người mới. Lý do: index trên không thể hoãn kiểm tra tới cuối transaction.
- Chạy lại `migrate dev` sau đó. Nếu Prisma tự sinh lệnh `DROP INDEX "GroupMember_one_active_owner"`, xóa dòng đó đi.
- `amount > 0`: vì vậy chia EQUAL yêu cầu tổng tiền T ≥ số người tham gia. PERCENT không chấp nhận người nào được 0%.
- Không dùng trigger để ép Σ share = total. Service kiểm tra điều này trong transaction (BR2, BR7).

## 5. Index và query sử dụng
| Index | Dùng cho |
|---|---|
| `Bill(groupId, occurredAt DESC, createdAt DESC)` | Danh sách bill, thống kê theo tháng, phần "đã trả" khi tính số dư |
| PK `BillShare(billId, userId)` | Join share khi tính số dư và xem chi tiết bill |
| `BillShare(userId)` | Trang chủ: phần "tôi chịu" trong từng nhóm (FR-S4, FR-S5) |
| `Bill(payerId)` | Trang chủ: "tôi đã trả", và tìm người trả nhiều nhất |
| `Payment(groupId, paidAt DESC)` | Lịch sử thanh toán (FR-D4), phần payment khi tính số dư |
| `Payment(fromUserId)`, `(toUserId)` | Trang chủ: số dư của người dùng ở mọi nhóm |
| `GroupMember(userId)` | "Nhóm của tôi" (khóa chính bắt đầu bằng groupId nên không dùng được) |
| `Session(userId)`, `(expiresAt)` | Đăng xuất mọi phiên, dọn phiên hết hạn |

## 6. Tính số dư
**Quyết định:** tính trong TypeScript bằng hàm thuần `domain/balance.ts`. Đầu vào là bill, share và payment lấy bằng Prisma với điều kiện `deletedAt: null`.
- Lý do: test được bất biến BR2 và BR3 mà không cần DB. Với vài trăm dòng, thời gian tính dưới 1 ms.
- Câu CTE SQL bên dưới chỉ để đối chiếu trong test và đưa vào báo cáo.

```sql
WITH b AS (SELECT id, "payerId", "totalAmount" FROM "Bill" WHERE "groupId" = $1 AND "deletedAt" IS NULL),
paid AS (SELECT "payerId" uid, SUM("totalAmount") amt FROM b GROUP BY 1),
owed AS (SELECT s."userId" uid, SUM(s.amount) amt FROM "BillShare" s JOIN b ON b.id = s."billId" GROUP BY 1),
p    AS (SELECT * FROM "Payment" WHERE "groupId" = $1 AND "deletedAt" IS NULL),
sent AS (SELECT "fromUserId" uid, SUM(amount) amt FROM p GROUP BY 1),
recv AS (SELECT "toUserId"   uid, SUM(amount) amt FROM p GROUP BY 1)
SELECT m."userId", (COALESCE(paid.amt,0) - COALESCE(owed.amt,0) + COALESCE(sent.amt,0) - COALESCE(recv.amt,0))::int AS net
FROM "GroupMember" m
LEFT JOIN paid ON paid.uid = m."userId" LEFT JOIN owed ON owed.uid = m."userId"
LEFT JOIN sent ON sent.uid = m."userId" LEFT JOIN recv ON recv.uid = m."userId"
WHERE m."groupId" = $1;
```
Hai điểm cần giữ trong câu này:
- **Không lọc bỏ thành viên đã rời.** Nếu bỏ họ ra, tổng số dư của nhóm sẽ khác 0.
- **Phải ép kiểu `::int`.** `SUM` trả về `bigint`, kéo theo đúng vấn đề BigInt đã nói ở mục 1.

## 7. Dữ liệu mẫu (seed)
Gồm 5 người dùng A–E, mật khẩu demo chung, và 3 nhóm:
- "Phòng 302": 6 bill, trong đó có 1 bill đã xóa mềm, có trường hợp làm tròn 100.000/3, và có người trả không tham gia bill.
- "Đà Lạt": 5 bill, có trường hợp trả dư.
- "CLB Guitar": 4 bill, có 1 thành viên đã rời nhóm, và có trường hợp làm tròn khi chia theo %.

Tổng cộng 15 bill (9 chia đều, 3 theo số tiền, 3 theo %) và 7 payment (1 đã xóa), trải qua các tháng 10–12/2026.

Seed **gọi đúng các hàm chia tiền của `domain/`** chứ không ghi số cứng. Cuối seed tự kiểm tra:
- tổng các phần của mỗi bill = tổng tiền bill
- tổng số dư của mỗi nhóm = 0
- có ít nhất một thành viên có số dư bằng 0, để demo chức năng rời nhóm

Kịch bản seed. Số dư mong đợi **không ghi cứng ở đây**: `seed.ts` sẽ tính bằng hàm trong `domain/`, theo quy tắc chia phần dư người trả trước, rồi tự assert (task M7.1).

| Nhóm (trưởng nhóm, thành viên) | Bill: ngày, tiền, người trả, kiểu chia | Trường hợp cần phủ |
|---|---|---|
| **Phòng 302** (A; A, B, C, D) | B1 Tiền điện 05/10, 600.000, A, đều 4 người | Chia đều chẵn |
| | B2 Lẩu 18/10, 100.000, B, đều A/B/C | **Làm tròn** 100.000/3 |
| | B3 Đi chợ 02/11, 350.000, C, số tiền 100k/50k/120k/80k | EXACT |
| | B4 Internet 10/11, 300.000, D, % 40/20/20/20 | PERCENT chẵn |
| | B5 Trả hộ 01/12, 90.000, A, đều B/C/D | **Người trả không tham gia** |
| | B6 05/12, 200.000, B, đều A/B, **đã xóa mềm** | Bill đã xóa không được tính |
| | Thanh toán: B→A 200.000; D→A 20.000; C→A 50.000 (**đã xóa mềm**) | Thanh toán đã xóa không được tính |
| **Đà Lạt** (B; A, B, C, E) | B7 Xe khách 20/11, 800.000, B, đều 4 người | |
| | B8 Homestay 20/11, 1.500.000, E, % 30/30/20/20 | PERCENT |
| | B9 Ăn tối 21/11, 455.000, A, số tiền 100k/125k/110k/120k | EXACT |
| | B10 Cà phê 22/11, 50.000, C, đều B/C/E | **Làm tròn, dư 2 đồng** |
| | B11 Vé tham quan 22/11, 400.000, B, đều 4 người | |
| | Thanh toán: A→E 395.000; C→B 300.000; C→E 400.000 | **Trả dư** (chiều nợ đảo lại) |
| **CLB Guitar** (C; C, D, E + A **đã rời** 20/10) | B12 Thuê phòng 12/10, 300.000, C, đều A/C/D/E | Bill có người đã rời, bị khóa tiền |
| | B13 Dây đàn 15/11, 240.000, D, số tiền 60k/100k/80k | |
| | B14 Nước 03/12, 125.000, E, % 33,33/33,33/33,34 | **Làm tròn khi chia %** |
| | B15 Pizza 10/12, 100.000, C, đều C/D/E | |
| | Thanh toán: A→C 75.000 (15/10, trước khi A rời) | Người đã rời có số dư = 0 |

Seed điều chỉnh số tiền thanh toán (nếu cần) để: số dư của A ở CLB Guitar = 0, và có ít nhất một thành viên Phòng 302 có số dư = 0 để demo chức năng rời nhóm.
