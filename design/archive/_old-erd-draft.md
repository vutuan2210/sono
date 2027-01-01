# Đề 3 — Thiết kế dữ liệu (ERD)

Bản nháp: `schema.prisma` bên dưới sẽ được dùng làm schema thật khi khởi tạo project. Dữ liệu chạy trên PostgreSQL, truy cập qua Prisma.

## Các quyết định đã chốt
- **Tiền** là số nguyên VND, kiểu `Int` (32-bit, tối đa khoảng 2,1 tỷ ₫ mỗi dòng, quá đủ cho bill sinh viên). Không dùng float. Không dùng `BigInt`, vì `JSON.stringify` không serialize được BigInt, và tổng tính trong JS vẫn chính xác tuyệt đối dưới 2^53.
- **Không có bảng `Debt`.** Công nợ luôn được tính ra từ `Bill`, `BillShare` và `Payment` (xem phân tích, mục 4). Vì vậy sửa hay xóa bill thì công nợ tự đúng lại.
- **Xóa mềm**: `GroupMember.leftAt` và `Bill.deletedAt`. Lịch sử không bao giờ mất.
- **`BillShare.amount`** là số tiền mỗi người phải chịu, đã làm tròn xong và Σ amount = `Bill.totalAmount`. `BillShare.percent` chỉ ghi lại giá trị người dùng nhập khi chọn kiểu chia PERCENT, không dùng để tính.
- **`Payment`** được phép giữa hai thành viên bất kỳ trong nhóm và chỉ làm thay đổi số dư ròng (net).
- Bill và các `BillShare` của nó được ghi trong cùng một transaction.

## Sơ đồ

```mermaid
erDiagram
    User ||--o{ GroupMember : "tham gia"
    Group ||--o{ GroupMember : "có"
    Group ||--o{ Bill : "chứa"
    Group ||--o{ Payment : "chứa"
    User ||--o{ Bill : "trả (payer)"
    Bill ||--|{ BillShare : "chia thành"
    User ||--o{ BillShare : "chịu phần"
    User ||--o{ Payment : "chuyển (from)"
    User ||--o{ Payment : "nhận (to)"
    Bill ||--o{ BillComment : "có"
    User ||--o{ BillComment : "viết"

    User {
        string id PK
        string email UK
        string phone UK "nullable"
        string passwordHash
        string name
        string avatarUrl "nullable"
    }
    Group {
        string id PK
        string name
        string inviteCode UK
        string createdById FK
        datetime createdAt
    }
    GroupMember {
        string groupId PK,FK
        string userId PK,FK
        enum role "OWNER | MEMBER"
        datetime joinedAt
        datetime leftAt "nullable = đang ở nhóm"
    }
    Bill {
        string id PK
        string groupId FK
        string title
        string description "nullable"
        int totalAmount "VND > 0"
        string payerId FK
        enum splitType "EQUAL | EXACT | PERCENT"
        datetime occurredAt
        string imageUrl "nullable"
        string createdById FK
        datetime deletedAt "nullable"
    }
    BillShare {
        string billId PK,FK
        string userId PK,FK
        int amount "VND, Σ = totalAmount"
        decimal percent "nullable, chỉ để hiển thị"
        datetime confirmedAt "nullable, mở rộng (6)"
    }
    Payment {
        string id PK
        string groupId FK
        string fromUserId FK
        string toUserId FK
        int amount "VND > 0"
        string note "nullable"
        datetime paidAt
        string createdById FK
    }
    BillComment {
        string id PK
        string billId FK
        string userId FK
        string body
        datetime createdAt
    }
```

## schema.prisma (bản nháp)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
// Lưu ý: cú pháp generator/datasource đổi theo phiên bản Prisma. Khi khởi tạo, chạy `prisma validate` với đúng bản đã cài.

enum GroupRole { OWNER MEMBER }
enum SplitType { EQUAL EXACT PERCENT }

model User {
  id           String        @id @default(cuid())
  email        String        @unique
  phone        String?       @unique
  passwordHash String
  name         String
  avatarUrl    String?
  createdAt    DateTime      @default(now())
  memberships  GroupMember[]
  billsPaid    Bill[]        @relation("BillPayer")
  billsCreated Bill[]        @relation("BillCreator")
  shares       BillShare[]
  paymentsOut  Payment[]     @relation("PaymentFrom")
  paymentsIn   Payment[]     @relation("PaymentTo")
  paymentsMade Payment[]     @relation("PaymentCreator")
  groupsMade   Group[]
  comments     BillComment[]
}

model Group {
  id          String        @id @default(cuid())
  name        String
  inviteCode  String        @unique
  createdById String
  createdBy   User          @relation(fields: [createdById], references: [id])
  createdAt   DateTime      @default(now())
  members     GroupMember[]
  bills       Bill[]
  payments    Payment[]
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
}

model Bill {
  id          String      @id @default(cuid())
  groupId     String
  title       String
  description String?
  totalAmount Int
  payerId     String
  splitType   SplitType
  occurredAt  DateTime
  imageUrl    String?
  createdById String
  createdAt   DateTime    @default(now())
  updatedAt   DateTime    @updatedAt
  deletedAt   DateTime?
  group       Group       @relation(fields: [groupId], references: [id])
  payer       User        @relation("BillPayer", fields: [payerId], references: [id])
  createdBy   User        @relation("BillCreator", fields: [createdById], references: [id])
  shares      BillShare[]
  comments    BillComment[]
  @@index([groupId, occurredAt])
}

model BillShare {
  billId      String
  userId      String
  amount      Int
  percent     Decimal?  @db.Decimal(5, 2)
  confirmedAt DateTime?
  bill        Bill      @relation(fields: [billId], references: [id], onDelete: Cascade)
  user        User      @relation(fields: [userId], references: [id])
  @@id([billId, userId])
}

model Payment {
  id          String   @id @default(cuid())
  groupId     String
  fromUserId  String
  toUserId    String
  amount      Int
  note        String?
  paidAt      DateTime @default(now())
  createdById String
  group       Group    @relation(fields: [groupId], references: [id])
  from        User     @relation("PaymentFrom", fields: [fromUserId], references: [id])
  to          User     @relation("PaymentTo", fields: [toUserId], references: [id])
  createdBy   User     @relation("PaymentCreator", fields: [createdById], references: [id])
  @@index([groupId, paidAt])
}

model BillComment {
  id        String   @id @default(cuid())
  billId    String
  userId    String
  body      String
  createdAt DateTime @default(now())
  bill      Bill     @relation(fields: [billId], references: [id], onDelete: Cascade)
  user      User     @relation(fields: [userId], references: [id])
}
```

Ràng buộc mà Prisma không tự kiểm tra, phải tự đặt trong migration SQL hoặc code nghiệp vụ:
- `CHECK (totalAmount > 0)` và `CHECK (amount > 0)` trên Payment. Thêm `CHECK (fromUserId <> toUserId)`.
- Σ `BillShare.amount` = `Bill.totalAmount`: kiểm trong service, cùng transaction với lúc ghi bill.
- Người trả và mọi người tham gia phải đang là thành viên nhóm (`leftAt IS NULL`).

Mỗi bill chỉ có **một người trả** (`Bill.payerId`), đúng như đề yêu cầu. Cho nhiều người cùng trả một bill là tính năng mở rộng: thêm bảng `BillPayer(billId, userId, amount)`, và công thức net(u) đổi từ "Σ total bill u trả" sang "Σ BillPayer.amount của u".

Bản này mới phủ phần cốt lõi và tính năng mở rộng (6) bình luận/xác nhận. Quỹ nhóm và nhắc nợ sẽ thêm bảng sau, nếu làm tới.
