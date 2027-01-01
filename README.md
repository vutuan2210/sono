# Sổ nợ nhóm: hệ thống chia sẻ chi phí nhóm cho sinh viên (Đề 3)

Ứng dụng web giúp nhóm sinh viên ghi lại các bill chung và các lần trả tiền. Hệ thống tự tính **ai nợ ai, bao nhiêu**.

> Trạng thái: kiến trúc và lộ trình **đã duyệt ngày 2026-12-14**. Đang làm M0 (nền tảng).

## Tài liệu
| File | Nội dung |
|---|---|
| [docs/requirements.md](docs/requirements.md) | Đặc tả yêu cầu (SRS), các quyết định đã chốt, câu hỏi còn mở |
| [docs/architecture.md](docs/architecture.md) | Kiến trúc, công nghệ, phân quyền, nhất quán dữ liệu, cấu trúc thư mục |
| [docs/database-design.md](docs/database-design.md) | ERD, `schema.prisma`, ràng buộc SQL, index, dữ liệu mẫu |
| [docs/api-specification.md](docs/api-specification.md) | Đặc tả REST API, quy tắc chia tiền và các thuật toán |
| [docs/design-system.md](docs/design-system.md) | Hướng hình ảnh "vở ô li", token, wireframe, route, component |
| [docs/code-walkthrough.md](docs/code-walkthrough.md) | **Công nghệ FE/BE/DB, cây thư mục, giải thích từng file**, câu hỏi khi bảo vệ |
| [docs/business-logic.md](docs/business-logic.md) | **Luật nghiệp vụ và code cốt lõi**: đoạn code trích nguyên văn, ví dụ tính tay, luật nào test nào |
| [docs/development-roadmap.md](docs/development-roadmap.md) | Các module, task, tiêu chí nghiệm thu, lịch 3 tuần |
| `design/` | Trang mẫu thiết kế (`specimen.html`) và tài liệu tham khảo |

## Cấu trúc repo
```
de3/
├─ docs/      tài liệu phân tích, thiết kế
├─ design/    bản mẫu giao diện, ảnh tham khảo
├─ src/       mã nguồn Next.js (app/, server/, domain/, components/, lib/)
├─ prisma/    schema và migration
├─ tests/     test Vitest
├─ http/      file .http để thử API
└─ public/    file tĩnh
```

Đề bài gốc: `D:\project1\topic\de3.pdf`.

## Công nghệ (dự kiến)
Next.js (App Router, TypeScript) · Tailwind CSS + shadcn/ui · Prisma 6 · PostgreSQL 16 (Docker) · Vitest

## Chạy thử (bản đang phát triển)
Cần Node 22 và Docker Desktop.
```bash
cp .env.example .env        # rồi đổi POSTGRES_PASSWORD và DATABASE_URL cho khớp
npm install
npm run db:up               # Postgres 16 ở 127.0.0.1:5433
npx prisma migrate deploy
npm run dev                 # http://localhost:3000
```
**Chạy `npm test` cần Postgres đang chạy** (`npm run db:up`): test của `bill.service` ghi vào DB thật (dữ liệu tự dọn sau mỗi lần chạy).
Hướng dẫn đầy đủ sẽ được hoàn thiện ở task M9.2.
