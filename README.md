# Sổ nợ nhóm: hệ thống chia sẻ chi phí nhóm cho sinh viên (Đề 3)

Ứng dụng web giúp nhóm sinh viên ghi lại các bill chung và các lần trả tiền. Hệ thống tự tính **ai nợ ai, bao nhiêu**.

> Trạng thái: đã xong M0 đến M8 (nền tảng, tính tiền, bill, thanh toán, thống kê, dữ liệu mẫu, rà bảo mật). Đang làm M9 (báo cáo và demo).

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
| [docs/demo-script.md](docs/demo-script.md) | **Kịch bản demo 7 phút** trên dữ liệu mẫu, số liệu tính tay sẵn |
| [docs/development-roadmap.md](docs/development-roadmap.md) | Các module, task, tiêu chí nghiệm thu, lịch 3 tuần |
| `design/` | Trang mẫu thiết kế (`specimen.html`) và tài liệu tham khảo |


## Công nghệ
Next.js 16 (App Router, TypeScript) · Tailwind CSS 4 + shadcn/ui · Prisma 6 · PostgreSQL 16 (Docker) · Vitest

## Chạy từ máy trắng
**Cần có:** Node.js 22 trở lên, npm, Docker Desktop (đang bật), Git. Đã thử trọn quy trình này trên bản clone sạch, Windows 11, Node 26.15.1, Docker 29. Chưa thử trên Node 22 và trên macOS/Linux.

### 1. Lấy mã và cài thư viện
```bash
git clone https://github.com/vutuan2210/sono.git
cd sono
npm install
```
`npm install` tự chạy `prisma generate` (tạo Prisma Client), không cần làm riêng.

### 2. Tạo file `.env`
Bash / Git Bash: `cp .env.example .env`. PowerShell: `Copy-Item .env.example .env`.

Mở `.env`, thay **cả hai chỗ** `doi-mat-khau-nay` bằng cùng một mật khẩu do bạn đặt: một ở `POSTGRES_PASSWORD`, một trong `DATABASE_URL`. Hai chỗ lệch nhau thì app không vào được database. Nên dùng mật khẩu chỉ gồm chữ và số; ký tự đặc biệt như `@` `:` `/` phải mã hóa URL trong `DATABASE_URL`. **Không commit `.env`** (đã nằm trong `.gitignore`).

| Biến | Ý nghĩa |
|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Tài khoản và tên database mà Docker tạo |
| `POSTGRES_PORT` | Cổng trên máy bạn, mặc định `5433` (Postgres chỉ mở ở `127.0.0.1`, máy khác trong mạng không vào được) |
| `DATABASE_URL` | Chuỗi kết nối của app; phải khớp bốn biến trên |
| `COOKIE_SECURE` | `false` khi chạy `http://localhost`; đặt `true` khi chạy qua HTTPS |
| `UPLOAD_DIR` | Thư mục lưu ảnh hóa đơn, ngoài `public/`; tự tạo khi có ảnh đầu tiên |

### 3. Bật database, tạo bảng, nạp dữ liệu mẫu
```bash
npm run db:up                # Postgres 16 trong Docker, chờ ~10 giây tới khi healthy
npx prisma migrate deploy    # tạo bảng
npm run db:seed              # 5 tài khoản, 3 nhóm, 15 bill, 7 khoản thanh toán
```
`db:seed` chỉ chạy được trên database **trống**. Muốn nạp lại từ đầu, xem mục "Đưa dữ liệu về trạng thái ban đầu" bên dưới.

### 4. Chạy app
```bash
npm run dev                  # http://localhost:3000
```
Muốn chạy bản build thật: `npm run build` rồi `npm start`.

### 5. Đăng nhập thử
Mật khẩu chung của mọi tài khoản mẫu: `Matkhau12345`.

| Email | Vai trò trong dữ liệu mẫu |
|---|---|
| `an@demo.vn` | Trưởng nhóm Phòng 302, thành viên Đà Lạt, đã rời CLB Guitar |
| `binh@demo.vn` | Trưởng nhóm Đà Lạt, thành viên Phòng 302 |
| `chi@demo.vn` | Trưởng nhóm CLB Guitar, thành viên Phòng 302 và Đà Lạt |
| `dung@demo.vn` | Phòng 302 (số dư 0 ₫), CLB Guitar |
| `em@demo.vn` | Đà Lạt, CLB Guitar |

> Các mật khẩu và tài khoản này chỉ dành cho dữ liệu mẫu trên máy cá nhân. Đừng dùng lại mật khẩu thật.

Kịch bản demo có số liệu tính tay sẵn nằm ở [docs/demo-script.md](docs/demo-script.md).

## Các lệnh
| Lệnh | Làm gì |
|---|---|
| `npm run dev` | Chạy app ở chế độ phát triển (port 3000) |
| `npm run build`, `npm start` | Build và chạy bản production |
| `npm test` | 248 test Vitest. **Cần Postgres đang chạy** (`npm run db:up`): test của các service ghi vào database thật và tự dọn phần dữ liệu của chính nó |
| `npm run typecheck`, `npm run lint` | Kiểm tra kiểu và quy tắc code |
| `npm run db:up` | Bật Postgres (Docker) |
| `npm run db:seed` | Nạp dữ liệu mẫu (database phải trống) |
| `npm run db:reset` | **Xóa sạch** database và ảnh đã upload, tạo lại bảng, nạp lại dữ liệu mẫu |
| `npm run db:migrate` | Tạo migration mới khi sửa `schema.prisma` (chỉ dùng khi phát triển) |

### Đưa dữ liệu về trạng thái ban đầu
`npm run db:reset` **xóa toàn bộ dữ liệu** trong database `sono` và mọi ảnh trong `UPLOAD_DIR`. Chạy trước buổi demo để bỏ dữ liệu thử.

### Tắt database
`docker compose down` giữ dữ liệu. `docker compose down -v` xóa luôn dữ liệu.

## Lỗi thường gặp
| Triệu chứng | Nguyên nhân và cách xử lý |
|---|---|
| `POSTGRES_PASSWORD` báo "Đặt POSTGRES_PASSWORD trong .env" | Chưa tạo `.env` hoặc chưa điền mật khẩu (bước 2) |
| `Can't reach database server at 127.0.0.1:5433` | Docker chưa bật, hoặc chưa `npm run db:up`. Kiểm tra bằng `docker compose ps` |
| `password authentication failed` | Mật khẩu trong `DATABASE_URL` khác `POSTGRES_PASSWORD`. Nếu đã đổi mật khẩu sau lần `db:up` đầu: `docker compose down -v` rồi `db:up` lại (mất dữ liệu) |
| Cổng 5433 hoặc 3000 đã bị chiếm | Đổi `POSTGRES_PORT` (nhớ đổi cả trong `DATABASE_URL`), hoặc `npm run dev -- -p 3100` |
| `@prisma/client did not initialize yet` | Chưa chạy `prisma generate`. Chạy `npx prisma generate` |
| `EPERM` khi `prisma generate` trên Windows | Dev server đang giữ file thư viện. Tắt `npm run dev`, chạy lại. Nếu schema không đổi thì bỏ qua được |
| `db:seed` báo lỗi lần thứ hai | Seed chỉ chạy trên database trống. Dùng `npm run db:reset` |
| Nút "Nhắc" không sao chép được | Trình duyệt chỉ cho ghi clipboard ở `localhost` hoặc HTTPS |
| `npm audit` báo 6 lỗ hổng | Các gói nằm trong công cụ dòng lệnh của Prisma (`effect`, `deepmerge-ts`, `minimatch`), chỉ chạy lúc phát triển, không có trong server. Chưa nâng vì Prisma được ghim ở bản 6 |

## Cấu trúc repo
```
├─ docs/      tài liệu phân tích, thiết kế, kịch bản demo
├─ design/    bản mẫu giao diện, ảnh tham khảo
├─ src/       mã nguồn Next.js (app/, server/, domain/, components/, lib/)
├─ prisma/    schema, migration, seed
├─ tests/     test Vitest
├─ http/      file .http để thử từng API (34 endpoint)
├─ scripts/   script dọn ảnh upload
└─ public/    file tĩnh
```
Đề bài gốc: `D:\project1\topic\de3.pdf`.
