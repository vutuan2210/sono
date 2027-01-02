# Giải thích mã nguồn, từng file

Phiên bản 0.2, ngày 2026-12-17, cập nhật tới hết **M4.4** (bill và ảnh hóa đơn). Tài liệu này dùng để ôn trước buổi bảo vệ. Quy tắc giữ cho nó đầy đủ: **mỗi file mới phải có mục ở đây, viết ngay trong lượt tạo file đó** (xem `CLAUDE.md`).

Cách đọc từng mục:
- **Vai trò:** file để làm gì, nói trong một câu.
- **Nguồn gốc:** *tự viết* / *công cụ sinh rồi sửa* / *công cụ sinh, giữ nguyên*.
- **Bên trong:** các phần quan trọng, kèm số dòng.
- **Vì sao:** lý do thiết kế.
- **Nếu bị hỏi:** câu cô hay hỏi, kèm gợi ý trả lời.

---

## Tổng quan: công nghệ và cấu trúc project

### Mô hình
Ứng dụng web **full-stack trong một project Next.js**: cùng một codebase chứa cả frontend (các trang) lẫn backend (REST API `/api/*`). Dữ liệu nằm ở **PostgreSQL** chạy trong Docker. Mọi thứ chạy trên máy local, không deploy lên cloud.

```
┌────────────────────── Máy tính (localhost) ──────────────────────┐
│                                                                   │
│  Trình duyệt ──HTTP──►  Next.js server (Node.js 22)               │
│                          ├─ Frontend: React Server Components     │
│                          │            + Client Components         │
│                          └─ Backend : Route Handlers /api/*       │
│                                        │ Prisma (TCP 5433)        │
│                                        ▼                          │
│                          Docker container: PostgreSQL 16          │
│                          (dữ liệu nằm ở volume pgdata)            │
└───────────────────────────────────────────────────────────────────┘
```

### Frontend (FE)
| Thành phần | Công nghệ | Dùng để làm gì |
|---|---|---|
| Framework | **Next.js 16.5** (App Router) | Định tuyến theo thư mục (`src/app/groups/[groupId]/page.tsx` → `/groups/abc`), render ở server |
| Thư viện UI | **React 19** | Dựng giao diện bằng component |
| Ngôn ngữ | **TypeScript 5** (strict) | JavaScript có kiểu, bắt lỗi lúc viết code |
| CSS | **Tailwind CSS 4** | Viết style bằng class (`text-muc`, `px-4`), đọc token từ `globals.css` |
| Component | **shadcn/ui** (trên **Base UI**) | Nút, ô nhập, hộp thoại… được chép vào `src/components/ui`, sửa theo thiết kế riêng |
| Form | **react-hook-form** + **zod** | Quản lý form, kiểm dữ liệu ngay trên trình duyệt bằng **cùng schema** với server |
| Icon / thông báo | **lucide-react** / **sonner** | Icon nét mảnh / thông báo nổi |
| Biểu đồ | **shadcn chart** (Recharts), từ M6 | Thống kê chi tiêu theo tháng, theo người |
| Font | Be Vietnam Pro + Bricolage Grotesque (`next/font`) | Có subset tiếng Việt, tự host |

### Backend (BE)
| Thành phần | Công nghệ | Dùng để làm gì |
|---|---|---|
| Môi trường chạy | **Node.js 22** | Chạy server Next.js |
| API | **Next.js Route Handlers** (REST + JSON) | `GET/POST/PUT/DELETE /api/...`, đặc tả trong `docs/api-specification.md` |
| Kiểm dữ liệu vào | **zod** (`.strict()`) | Body sai hoặc có trường lạ thì trả 400 |
| Xác thực | **Tự viết**: session lưu trong DB, cookie `httpOnly` | Đăng nhập, đăng xuất (M2) |
| Băm mật khẩu | **bcryptjs** | Không bao giờ lưu mật khẩu gốc |
| Xử lý ảnh | **sharp** | Ảnh hóa đơn, avatar: kiểm định dạng, chuyển sang webp, xóa EXIF (M4.4) |
| Tổ chức code | `src/server/` (http, services, auth) + `src/domain/` (tính toán thuần) | Tách cổng API / nghiệp vụ / thuật toán |

### Cơ sở dữ liệu (DB)
| Thành phần | Công nghệ | Dùng để làm gì |
|---|---|---|
| Hệ quản trị | **PostgreSQL 16** | CSDL quan hệ: transaction, khóa dòng, ràng buộc CHECK |
| Chạy bằng | **Docker Compose** (`postgres:16-alpine`) | Một lệnh là có DB, ai clone về cũng giống nhau |
| ORM | **Prisma 6.19.3** | Định nghĩa bảng trong `schema.prisma`, sinh migration SQL, truy vấn có kiểu |
| Migration | `prisma/migrations/` | Lịch sử thay đổi cấu trúc DB, cộng phần SQL viết tay |

### Công cụ phát triển và kiểm thử
| Công cụ | Dùng để làm gì |
|---|---|
| **Vitest** | Unit test (`npm test`) |
| **ESLint** | Dò lỗi code (`npm run lint`) |
| **tsc** | Kiểm kiểu (`npm run typecheck`) |
| **Playwright** (Python) | Mở trang thật trong trình duyệt, chụp ảnh ở nhiều khổ màn hình, thử bàn phím |
| **21st check**, **web-design-guidelines** | Review giao diện theo quy tắc trợ năng và thiết kế |
| **git** | Quản lý phiên bản (nhánh `main`) |
| **Claude Code** | Trợ lý AI, làm theo luật trong `CLAUDE.md` |

### Cây thư mục
```
de3/                         ← gốc repo git = gốc project Next.js
├─ README.md                 giới thiệu, cách chạy
├─ CLAUDE.md  AGENTS.md      luật cho trợ lý AI
├─ package.json              lệnh npm + danh sách thư viện
├─ package-lock.json         khóa phiên bản thư viện
├─ next.config.ts            cấu hình Next (security header, cacheComponents)
├─ tsconfig.json             cấu hình TypeScript
├─ eslint.config.mjs         cấu hình lint
├─ vitest.config.mts         cấu hình test
├─ components.json           cấu hình CLI shadcn
├─ docker-compose.yml        PostgreSQL 16 trong Docker
├─ .env.example              mẫu biến môi trường (.env thật không có trong git)
│
├─ docs/                     TÀI LIỆU: yêu cầu, kiến trúc, CSDL, API, giao diện, kế hoạch, file này
├─ design/                   BẢN MẪU GIAO DIỆN + tham khảo (không thuộc app)
│
├─ prisma/                   ── CƠ SỞ DỮ LIỆU ──
│  ├─ schema.prisma          định nghĩa 7 bảng + 2 enum
│  └─ migrations/            SQL tạo bảng + ràng buộc CHECK viết tay
│
├─ src/                      ── MÃ NGUỒN ──
│  ├─ app/                   FRONTEND (trang) + BACKEND (app/api/*/route.ts)
│  │  ├─ layout.tsx          khung HTML gốc, font
│  │  ├─ globals.css         design token
│  │  ├─ page.tsx            trang chủ: danh sách nhóm + tạo nhóm (M3)
│  │  ├─ (auth)/             trang khách: login, register
│  │  ├─ profile/            trang hồ sơ
│  │  ├─ groups/[groupId]/   trang nhóm: bill gần đây, thành viên, mã mời, đổi tên (M3, M4)
│  │  │  └─ bills/           danh sách bill (phân trang) và trang thêm bill (M4)
│  │  ├─ bills/[billId]/     chi tiết bill và trang sửa bill (M4)
│  │  ├─ join/[code]/        trang xác nhận vào nhóm bằng link mời (M3)
│  │  └─ api/                REST API: auth/*, me, groups/*, invites/*, bills/*
│  ├─ components/            component giao diện
│  │  ├─ ui/                 shadcn: button, input, label, sonner
│  │  ├─ auth/               form đăng nhập, đăng ký, hồ sơ, nút đăng xuất, UserMenu (M2)
│  │  ├─ groups/             form tạo nhóm, vào nhóm bằng mã, đổi tên, bảng mã mời, nút vào nhóm (M3)
│  │  ├─ bills/              form bill, ô nhập tiền, chọn cách chia, danh sách bill, nút xóa (M4)
│  │  ├─ form-field.tsx      TextField, FormError dùng chung mọi form
│  │  └─ layout/             AppShell (khung trang)
│  ├─ lib/                   tiện ích dùng cả 2 phía: cn(), định dạng VND, ngày, safe-next, api-client, invite-link, bill-draft
│  ├─ server/                CHỈ CHẠY Ở SERVER
│  │  ├─ db.ts               kết nối Prisma
│  │  ├─ http.ts             cổng chung của API: CSRF, validate, lỗi
│  │  ├─ auth/               session.ts, password.ts, rate-limit.ts (M2)
│  │  ├─ groups/             invite-code.ts: sinh mã mời (M3)
│  │  ├─ page-errors.ts      đổi lỗi 404 của service thành trang 404 (M3)
│  │  └─ services/           errors.ts, access.ts, auth.service.ts (M2), group.service.ts (M3), bill.service.ts (M4)
│  ├─ domain/                thuật toán thuần, không import gì ngoài domain (M1)
│  │  ├─ types.ts            kiểu dùng chung: Share, Transfer, BillLike...
│  │  ├─ errors.ts           DomainError và 8 mã lỗi
│  │  ├─ money.ts            kiểm tiền, thứ tự nhận đồng dư
│  │  ├─ split.ts            4 cách chia bill
│  │  ├─ balance.ts          số dư ròng của từng người
│  │  └─ settle.ts           gợi ý ai trả ai, nợ theo cặp
│  ├─ schemas/               auth.ts, group.ts, bill.ts: schema zod dùng chung FE/BE
│  └─ proxy.ts               chuyển người chưa đăng nhập về /login
│
├─ tests/                    test Vitest
│  ├─ server/                http, rate-limit, password, invite-code, bill.service (.test.ts; bill.service chạy trên DB thật)
│  ├─ lib/ và schemas/       safe-next, invite-link, bill-draft; schemas auth, group, bill (.test.ts)
│  ├─ domain/                money, split, balance, settle (.test.ts) + helpers.ts
│  └─ empty.ts               file rỗng thay cho gói server-only
├─ http/                     file .http để gọi thử API (groups.http: M3; bills.http: M4)
├─ public/                   file tĩnh
└─ storage/uploads/          ảnh người dùng upload (không có trong git)
```

Quy tắc đọc cây này:
- `src/app` vừa là FE vừa là BE: file `page.tsx` là một trang, file `route.ts` trong `api/` là một endpoint API.
- Mọi thứ trong `src/server` **không bao giờ** gửi xuống trình duyệt.
- `src/domain` **không biết** gì về DB hay HTTP, nên test được độc lập.

---

## 0. Bức tranh tổng: một request đi qua những đâu

```
Trình duyệt (điện thoại / máy tính)
   │  1. Mở trang  ───────────────►  src/app/**/page.tsx       (Server Component: đọc dữ liệu, render HTML)
   │                                     │ gọi thẳng service
   │  2. Bấm "Lưu" (fetch POST) ──►  src/app/api/**/route.ts   (Route Handler = REST API)
   │                                     │ bọc bởi handler()  ← src/server/http.ts
   │                                     │   ├─ assertSameOrigin: chống CSRF
   │                                     │   ├─ parseJson + zod: kiểm dữ liệu vào
   │                                     │   └─ bắt lỗi → JSON { error: { code, message } }
   │                                     ▼
   │                              src/server/services/*.ts     (nghiệp vụ + KIỂM QUYỀN, từ M2)
   │                                     │
   │                                     ├──► src/domain/*.ts  (tính toán thuần: chia tiền, số dư, từ M1)
   │                                     ▼
   │                              src/server/db.ts → Prisma → PostgreSQL (Docker)
   │                                                              └─ ràng buộc CHECK chặn dữ liệu sai lần cuối
   ◄── JSON / HTML ──────────────────────┘
```

Tóm lại thành 4 tầng, mỗi tầng một việc:
- **Giao diện:** `src/app`, `src/components`.
- **Cổng API:** `http.ts` và các `route.ts`.
- **Nghiệp vụ:** `services/` và `domain/`.
- **Dữ liệu:** `db.ts`, `prisma/` và PostgreSQL.

Tầng trên chỉ gọi xuống tầng dưới, không bao giờ gọi ngược lại.

Đến hết M1 đã có: **cổng API** (`http.ts`), **lỗi** (`errors.ts`), **kết nối DB** (`db.ts`), **schema DB**, **giao diện nền** và **toàn bộ lõi tính tiền** (`domain/`, mục C2). Từ M2 có thêm **xác thực** (mục C3). Từ M3 có nhóm (mục C4), từ M4 có bill (mục C5), từ M5 có thanh toán, sổ nợ và quản lý thành viên (mục C6).

---

## A. File ở gốc repo

### `package.json`
- **Vai trò:** "chứng minh thư" của dự án: tên dự án, các lệnh chạy, danh sách thư viện.
- **Nguồn gốc:** create-next-app sinh ra, mình sửa phần tên, lệnh và thư viện.
- **Bên trong:** `scripts` là các lệnh `npm run …`:

  | Lệnh | Làm gì |
  |---|---|
  | `dev` | Chạy server phát triển (tự nạp lại khi sửa code) |
  | `build` / `start` | Build bản production / chạy bản đã build |
  | `lint` | ESLint dò lỗi và code không theo quy ước |
  | `test` | Chạy toàn bộ test Vitest một lần |
  | `typecheck` | `next typegen` sinh kiểu cho route, rồi `tsc` kiểm kiểu toàn bộ dự án |
  | `db:up` | Bật Postgres bằng Docker |
  | `db:migrate` | Tạo hoặc áp migration lên DB |
  | `db:reset` | Dọn `storage/uploads`, xóa DB, tạo lại từ migration rồi chạy seed |
  | `db:seed` | Chỉ chạy seed (thêm dữ liệu mẫu, không xóa gì) |

  **`dependencies`** là thư viện chạy cùng app:

  | Gói | Vì sao có |
  |---|---|
  | `next`, `react`, `react-dom` | Framework web (cả giao diện lẫn API) |
  | `@prisma/client` | Thư viện truy vấn DB có kiểu, sinh từ `schema.prisma` |
  | `zod` | Kiểm dữ liệu đầu vào. Cùng một schema dùng cho cả form và API |
  | `react-hook-form`, `@hookform/resolvers` | Quản lý form, nối với zod để báo lỗi ngay tại ô nhập |
  | `bcryptjs` | Băm mật khẩu (M2). Viết bằng JS thuần nên cài trên Windows không cần build native |
  | `sharp` | Xử lý ảnh hóa đơn: kiểm tra, chuyển sang webp, xóa EXIF (M4.4) |
  | `server-only` | Báo lỗi lúc build nếu code server bị import nhầm vào phía trình duyệt |
  | `@base-ui/react`, `class-variance-authority`, `cn`, `shadcn`, `tw-animate-css` | Nền của các component shadcn/ui (nút, ô nhập…) |
  | `lucide-react` | Bộ icon |
  | `sonner` | Thông báo nổi ("Đã lưu bill") |

  **`devDependencies`** chỉ dùng khi phát triển: `typescript`, `eslint`, `tailwindcss`, `prisma` (CLI), `vitest`, các gói `@types/*`.

  **`optionalDependencies`** có `@rolldown/binding-win32-x64-msvc`: phần native mà Vitest cần trên Windows. Để "optional" để máy Mac/Linux không bị lỗi khi cài.
- **Vì sao ghim phiên bản `next`, `prisma`:** tránh tự nâng lên bản có thay đổi phá vỡ, đặc biệt là Prisma 7.
- **Nếu bị hỏi** "dependencies và devDependencies khác gì?": nhóm đầu cần để app chạy, nhóm sau chỉ cần lúc viết code, test, build.

### `package-lock.json`
- **Vai trò:** ghi lại **chính xác** phiên bản của mọi gói, kể cả gói con, để máy khác `npm ci` ra đúng y hệt.
- **Nguồn gốc:** npm tự sinh. **Không sửa tay.**

### `.gitignore`
- **Vai trò:** danh sách file **không** đưa lên git.
- **Bên trong:**
  - `node_modules` (cài lại được)
  - `.next` (kết quả build)
  - `.env*` (mật khẩu), nhưng giữ lại `!.env.example`
  - `/storage/` (ảnh người dùng upload)
  - `*.tsbuildinfo`, `next-env.d.ts` (file sinh tự động)
- **Nếu bị hỏi** "sao không đưa `.env` lên git?": vì trong đó có mật khẩu DB. Ai cũng có thể xem lịch sử git, mà mật khẩu đã lộ thì xóa cũng không lấy lại được.

### `.env.example` (và `.env`, không nằm trong git)
- **Vai trò:** khai báo biến môi trường. `.env.example` là **mẫu** để đưa lên git, `.env` là **bản thật** trên máy.
- **Bên trong:**
  - `POSTGRES_*`: tài khoản, cổng của DB
  - `DATABASE_URL`: chuỗi kết nối Prisma dùng
  - `COOKIE_SECURE`: bật cờ Secure cho cookie khi chạy HTTPS
  - `UPLOAD_DIR`: thư mục lưu ảnh
- **Vì sao:** cấu hình và bí mật tách khỏi code, nên mỗi máy hoặc môi trường dùng giá trị riêng mà không phải sửa code. Mật khẩu trong `.env` được sinh ngẫu nhiên.

### `docker-compose.yml`
- **Vai trò:** mô tả cách chạy PostgreSQL 16 trong container Docker bằng một lệnh `npm run db:up`.
- **Nguồn gốc:** tự viết.
- **Bên trong:**
  - `name: sono-no-nhom`: tên project cố định, không phụ thuộc tên thư mục.
  - `image: postgres:16-alpine`.
  - `environment`: đọc từ `.env`. Thiếu mật khẩu thì dừng luôn và báo lỗi.
  - `ports: "127.0.0.1:5433:5432"`: **chỉ máy này** kết nối được. Máy khác trong wifi KTX không vào được. Dùng cổng 5433 vì máy đã có một Postgres khác ở cổng 5432.
  - `volumes: pgdata`: dữ liệu nằm ngoài container, nên tắt hay xóa container thì dữ liệu vẫn còn.
  - `healthcheck`: `pg_isready` để biết lúc nào DB sẵn sàng nhận kết nối.
- **Nếu bị hỏi** "vì sao dùng Docker?": ai clone dự án về cũng có đúng Postgres 16 mà không phải tự cài hay cấu hình. Muốn làm lại từ đầu thì chỉ cần xóa volume.

### `next.config.ts`
- **Vai trò:** cấu hình Next.js.
- **Nguồn gốc:** create-next-app sinh ra, mình bổ sung.
- **Bên trong:**
  - Dòng 3–8: **security header** gắn vào mọi response:

    | Header | Chống |
    |---|---|
    | `X-Content-Type-Options: nosniff` | Trình duyệt tự "đoán" loại file (ví dụ coi ảnh như script) |
    | `X-Frame-Options: DENY` | Trang bị nhúng vào iframe để lừa người dùng bấm (clickjacking) |
    | `Referrer-Policy` | Lộ đường dẫn đầy đủ (có thể chứa mã mời) sang trang khác |
    | `Permissions-Policy` | Trang tự xin quyền camera, mic, vị trí |

  - Dòng 11: `poweredByHeader: false`. Không quảng cáo cho người ngoài biết server chạy Next.
  - Dòng 13: `cacheComponents: true`, mặc định của Next 16.5. Dữ liệu mặc định là **động**, tức đọc mới mỗi request. Quy tắc dự án: không bao giờ `use cache` cho dữ liệu của người dùng, để số dư không bị hiển thị cũ.
  - Dòng 16: `serverExternalPackages`. `sharp` và Prisma có phần native nên không đóng gói chung bundle.

### `tsconfig.json`
- **Vai trò:** cấu hình TypeScript.
- **Bên trong:**
  - `strict: true`: bắt lỗi kiểu chặt nhất, ví dụ quên trường hợp `null`.
  - `paths: "@/*" → "./src/*"`: viết `@/server/db` thay vì `../../../server/db`.
  - `exclude: design, storage, report`: không kiểm code tham khảo trong `design/` và script dựng báo cáo trong `report/`.

### `eslint.config.mjs`
- **Vai trò:** quy tắc lint (bộ của Next + TypeScript). Lint dò lỗi thường gặp: biến không dùng, hook React dùng sai, ảnh thiếu `alt`…
- **Bên trong:** `globalIgnores` bỏ qua `.next`, `design/**`, `report/**`, `storage/**`.

### `vitest.config.mts`
- **Vai trò:** cấu hình test.
- **Bên trong:**
  - alias `@` giống `tsconfig`
  - alias `server-only` → `tests/empty.ts`: gói `server-only` cố tình ném lỗi khi không chạy trong môi trường server của Next, nên lúc test thay bằng file rỗng
  - chỉ chạy `tests/**/*.test.ts`

### `components.json`
- **Vai trò:** cấu hình cho CLI `shadcn`. Khi chạy `npx shadcn add button`, CLI đọc file này để biết đặt component ở đâu và sửa file CSS nào.
- **Nguồn gốc:** `shadcn init` sinh ra, giữ nguyên.
- **Nếu bị hỏi** "shadcn là thư viện à?": không hẳn. shadcn **chép mã nguồn component vào dự án** (`src/components/ui`), nên mình sở hữu và sửa được code đó. Mình đã sửa thật: xem mục C.

### `AGENTS.md`
- **Vai trò:** Next.js tự sinh, nhắc trợ lý AI đọc tài liệu Next đúng phiên bản đã cài (`node_modules/next/dist/docs/`).
- **Nguồn gốc:** Next sinh, giữ nguyên. `CLAUDE.md` nạp file này bằng dòng `@AGENTS.md`.

### `CLAUDE.md`
- **Vai trò:** "nội quy" của dự án dành cho trợ lý AI (Claude Code) mà mình dùng để hỗ trợ.
- **Bên trong:**
  - quy trình làm theo phase có duyệt
  - các quy tắc kỹ thuật bắt buộc: tiền là `Int`, kiểm quyền trong service, xóa mềm…
  - các lệnh, ghi chú môi trường
- **Nếu bị hỏi** "em có dùng AI không?": nên trả lời thẳng là có. Mình làm chủ phần phân tích và quyết định (các câu Q0–Q10 trong `requirements.md` đều do mình chốt), còn AI làm theo luật ghi trong file này. File này là bằng chứng cho việc kiểm soát AI.

### `README.md`
- **Vai trò:** trang giới thiệu dự án: mục đích, danh sách tài liệu, cấu trúc thư mục, cách chạy.

---

## B. `prisma/`: cơ sở dữ liệu

### `prisma/schema.prisma`
- **Vai trò:** **nguồn sự thật duy nhất** về cấu trúc DB. Prisma đọc file này để sinh SQL migration và sinh thư viện truy vấn có kiểu (`@prisma/client`).
- **Nguồn gốc:** tự thiết kế, chi tiết trong `docs/database-design.md`.
- **Bên trong:**
  - Dòng 10–19, 2 enum:
    - `GroupRole` (OWNER = trưởng nhóm, MEMBER)
    - `SplitType`: EQUAL (chia đều), EXACT (theo số tiền), PERCENT (theo %)
  - 7 bảng:

    | Bảng (dòng) | Lưu gì | Điểm cần nói |
    |---|---|---|
    | `User` (21) | Tài khoản | `email @unique`; chỉ lưu `passwordHash`, không bao giờ lưu mật khẩu gốc |
    | `Session` (41) | Phiên đăng nhập (M2) | `id` = sha256(token): DB có lộ thì kẻ xấu cũng không dùng được để đăng nhập. `onDelete: Cascade`: xóa user thì xóa luôn các phiên |
    | `Group` (54) | Nhóm | `inviteCode @unique`: mã mời |
    | `GroupMember` (68) | Ai ở nhóm nào, vai trò gì | **Khóa chính kép** `@@id([groupId, userId])`, nên một người không thể vào một nhóm hai lần. `leftAt`: rời nhóm thì đánh dấu thời điểm, không xóa dòng |
    | `Bill` (81) | Một khoản chi chung | `totalAmount Int`; `payerId` là người trả; `occurredAt @db.Date` chỉ lưu ngày; `deletedAt` cho xóa mềm; `version` chống ghi đè |
    | `BillShare` (105) | Phần mỗi người chịu trong một bill | Khóa kép `(billId, userId)`. `percentBp` = phần trăm × 100 (basis point). `onDelete: Cascade`: xóa hẳn bill thì xóa luôn phần chia |
    | `Payment` (117) | Một lần trả nợ A → B | `deletedAt`, `version` giống Bill; `createdById` ghi người nhập khoản này |
  - Các `@@index`: tăng tốc truy vấn hay dùng. Ví dụ dòng 101 lấy bill của nhóm, sắp xếp mới nhất trước.
- **Vì sao không có bảng "Nợ":** nợ là **kết quả tính toán** từ Bill, BillShare và Payment. Nếu lưu riêng thì mỗi lần sửa hay xóa bill phải cập nhật bảng nợ, sót một chỗ là số liệu lệch. Tính lại mỗi lần đọc thì luôn đúng.
- **Nếu bị hỏi** "xóa mềm là gì?": không `DELETE` dòng mà đặt `deletedAt = now()`, rồi mọi truy vấn lọc `deletedAt IS NULL`. Nhờ vậy lịch sử vẫn còn, và người đã rời nhóm vẫn hiện trong các bill cũ.
- **Nếu bị hỏi** "`version` để làm gì?": A và B cùng mở form sửa một bill. A lưu trước, version tăng từ 3 lên 4. B lưu sau nhưng vẫn gửi version 3, nên server trả lỗi 409 "dữ liệu đã thay đổi, hãy tải lại" thay vì lặng lẽ ghi đè lên sửa đổi của A. Kỹ thuật này gọi là *optimistic locking*.

### `prisma/migrations/20261214165227_init/migration.sql`
- **Vai trò:** câu lệnh SQL thật đã chạy trên Postgres để tạo toàn bộ bảng. Prisma lưu lại từng migration theo thứ tự thời gian, giống lịch sử thay đổi của DB.
- **Nguồn gốc:** phần trên do Prisma sinh từ schema. **Phần cuối mình viết tay**, vì Prisma 6 không khai báo được các ràng buộc này trong schema:
  - Dòng 178–185, 8 ràng buộc `CHECK`:
    - tổng bill > 0, phần chia > 0, `percentBp` trong khoảng 1..10000
    - thanh toán > 0, người trả ≠ người nhận
    - thời điểm rời nhóm ≥ thời điểm vào
    - email phải viết thường
    - mã mời đúng định dạng `A–Z/0–9`, dài 8–12 ký tự
  - Dòng 187: **partial unique index** `GroupMember_one_active_owner`. Mỗi nhóm chỉ có **một** trưởng nhóm *đang hoạt động*: chỉ xét các dòng `role = OWNER AND leftAt IS NULL`.
- **Bằng chứng:** ngày 2026-12-14 đã thử chèn tiền âm, tự trả cho chính mình, email viết hoa, hai trưởng nhóm. Postgres từ chối cả 4.
- **Nếu bị hỏi** "app đã kiểm rồi, sao DB còn kiểm?": để **phòng thủ nhiều lớp**. Lỡ có một chỗ trong code quên kiểm (hoặc ai đó sửa thẳng trong DB) thì dữ liệu sai vẫn không lọt vào. DB là lớp cuối cùng.

### `prisma/seed.ts` (M7)
- **Vai trò:** dựng dữ liệu mẫu cho demo và kiểm tay: 5 người dùng (An, Bình, Chi, Dũng, Em; email `an@demo.vn`, `binh@demo.vn`, `chi@demo.vn`, `dung@demo.vn`, `em@demo.vn`; mật khẩu chung `Matkhau12345`), 3 nhóm, 15 bill và 7 thanh toán trải từ tháng 10 đến 12/2026, đúng bảng trong `database-design.md` §7.
- **Nguồn gốc:** tự viết cho đề này. Chạy bằng `tsx` (devDependency mới) qua cấu hình `prisma.seed` trong `package.json`.
- **Bên trong:** mỗi nhóm là một khai báo (thành viên, bill, thanh toán). Số tiền chia **không ghi cứng**: `sharesOf` gọi `splitEqual`, `splitExact`, `splitPercent` của `domain/`, nên làm tròn đúng quy tắc của app (100.000/3 ra 33.334, 33.333, 33.333 với người trả đứng đầu). Hash mật khẩu bằng `bcryptjs` cost 12 giống `password.ts` (không import trực tiếp vì file đó có `server-only`). Cuối mỗi nhóm seed tự kiểm: Σ phần = tổng bill (BR2), `computeNet` báo lỗi nếu Σ số dư khác 0 (BR3), người đã rời (An ở CLB Guitar) có số dư 0, Phòng 302 có ít nhất một người 0 ₫ (Dũng) để demo rời nhóm. Bill "Bill nhập nhầm" và khoản Chi trả An 50.000 được đánh dấu xóa mềm để kiểm "đã xóa thì không tính".
- **Số dư sau seed (âm là đang nợ):** Phòng 302: An +66.667, Bình −23.334, Chi −43.333, Dũng 0. Đà Lạt: An 0, Bình +8.333, Chi +23.333, Em −31.666 (Chi trả dư nên chiều nợ đảo). CLB Guitar: An 0, Chi +115.003, Dũng −9.995, Em −105.008.
- **Vì sao:** để người chấm có sẵn dữ liệu đủ các ca khó (làm tròn, người trả không tham gia, trả dư, người đã rời). Seed không xóa gì; chạy lần hai sẽ lỗi trùng email (muốn chạy lại thì `db:reset`).
- **Nếu bị hỏi:** "Vì sao không ghi thẳng số 33.333?" Để seed chứng minh hàm chia tiền chạy đúng thay vì chép lại kết quả.

### `scripts/clear-uploads.mjs`
- **Vai trò:** xóa ảnh trong `UPLOAD_DIR` trước khi `db:reset`, vì sau reset không còn bill nào trỏ tới các file đó.
- **Bên trong:** chỉ xóa bên trong thư mục, và từ chối nếu thư mục nằm ngoài dự án.

### `prisma/migrations/migration_lock.toml`
- **Vai trò:** Prisma ghi loại DB (`postgresql`) để chặn việc lỡ áp migration lên loại DB khác. Tự sinh, không sửa.

---

## C. `src/`: mã nguồn app

### `src/app/layout.tsx`
- **Vai trò:** **khung HTML gốc** bọc mọi trang (`<html>`, `<body>`).
- **Nguồn gốc:** create-next-app sinh ra, mình viết lại.
- **Bên trong:**
  - Nạp 2 font qua `next/font/google`, có **subset `vietnamese`** để dấu tiếng Việt hiển thị đúng:
    - **Be Vietnam Pro** cho chữ thường
    - **Bricolage Grotesque** cho tiêu đề và số tiền lớn

    Next tự tải font về máy chủ nên khi chạy không gọi tới Google.
  - `lang="vi"`: trình đọc màn hình đọc đúng giọng tiếng Việt.
  - `metadata`: tiêu đề tab có dạng "Tên trang · Sổ nợ nhóm".
  - `<Toaster>`: chỗ hiện thông báo nổi.

### `src/app/globals.css`
- **Vai trò:** **design token** (màu, cỡ chữ, bo góc) và style nền cho toàn app.
- **Nguồn gốc:** `shadcn init` sinh ra, mình viết lại theo `docs/design-system.md`.
- **Bên trong:**
  - Dòng 6–7, `@source not`: Tailwind không quét `design/` và `docs/` (không phải code app).
  - Dòng 10, `@custom-variant dark`: các class `dark:` chỉ chạy khi có lớp `.dark`, mà app không bao giờ đặt lớp đó. Nhờ vậy điện thoại bật dark mode không làm hỏng màu. Dark mode chưa nằm trong phạm vi MVP.
  - Dòng 13, `@theme inline`: khai báo màu và cỡ chữ thành class Tailwind:
    - màu: `text-muc`, `bg-giay`, `border-oli`…
    - cỡ chữ: `text-caption` 13/16, `text-body` 16/24, `text-title` 20/24, `text-h1` 31/40, `text-amount-xl` 48/56
  - Dòng 77, `:root`: 6 màu "vở ô li":

    | Màu | Mã | Vai trò |
    |---|---|---|
    | Giấy | `#FCFCFE` | Nền |
    | Chì | `#2B2D36` | Chữ, tương phản 13,4:1 |
    | Chì nhạt | `#646876` | Chữ phụ, 5,4:1 |
    | Mực xanh | `#2340A8` | Màu chính, "được nợ", 8,7:1 |
    | Bút đỏ | `#B8261C` | "Bạn nợ", lỗi, 6,2:1 |
    | Ô li | `#D6D0F0` | Đường kẻ |
    | Viền ô nhập | `#7D70C0` | Viền input, 4,1:1 |

    Sau đó **ánh xạ biến của shadcn** (`--primary`, `--border`…) sang các màu này, để mọi component shadcn tự đổi theo. `--radius: 6px` (dòng 111).
  - Dòng 114, `@layer base`:
    - `color-scheme: light`
    - `touch-action: manipulation`: bỏ độ trễ chạm hai lần trên điện thoại
    - `:focus-visible` (dòng 129): viền 2px màu mực khi dùng bàn phím
  - Dòng 135, `num`: chữ số đều độ rộng (`tabular-nums`) để các cột số tiền thẳng hàng, không xuống dòng giữa số.
  - Dòng 142, `paper-grid`: nền kẻ ô li, chỉ dùng ở màn sổ nợ.
  - Dòng 150: người dùng bật "giảm chuyển động" trong hệ điều hành thì tắt animation.
- **Nếu bị hỏi** "số 4,1:1 là gì?": tỉ lệ tương phản theo chuẩn **WCAG** (chuẩn trợ năng web). Chữ thường cần ≥ 4,5:1, viền của control cần ≥ 3:1. Mình đã đo từng màu.

### `src/app/page.tsx`
- **Vai trò:** trang chủ sau đăng nhập: **danh sách các nhóm của bạn**, form tạo nhóm mới và ô nhập mã hoặc link mời để vào nhóm (M3.3). Trước đó (M0) file này là trang tạm để kiểm font, màu, lưới ô li.
- **Bên trong:** `GroupsContent` (server component, bọc trong `<Suspense>` vì đọc cookie) gọi `requirePageUser("/")` rồi `getMySummary` (từ M6, thay cho `listMyGroups`; `listMyGroups` nay chỉ còn phục vụ `GET /api/groups`). Chưa có nhóm thì hiện lời hướng dẫn; có thì mỗi nhóm là một dòng link tới `/groups/<id>` kèm số người, số bạn đã tiêu và số dư, rồi tới mục khoản nợ nổi bật và bill mới nhất (mục C7).
- **Chưa có:** số dư của bạn trong từng nhóm (cần bill, thanh toán): M5.2, M6.2.

### `src/app/favicon.ico`
- **Vai trò:** icon trên tab trình duyệt. Hiện là icon mặc định của Next, sẽ thay ở M8.

### `src/components/layout/app-shell.tsx`
- **Vai trò:** khung chung cho các màn sau đăng nhập: thanh trên có tên app, vùng nội dung `<main>`.
- **Nguồn gốc:** tự viết.
- **Bên trong:**
  - **skip link** "Bỏ qua, tới nội dung chính": chỉ hiện khi bấm Tab, giúp người dùng bàn phím hoặc trình đọc màn hình bỏ qua thanh điều hướng
  - `<main id="main">` là đích của skip link
  - giới hạn chiều rộng `max-w-5xl`, lề theo lưới 8px

### `src/components/ui/button.tsx`, `input.tsx`, `label.tsx`, `sonner.tsx`
- **Vai trò:** component giao diện cơ bản.
- **Nguồn gốc:** shadcn chép vào (dựng trên **Base UI**), **mình đã sửa**:

  | Sửa | Vì sao |
  |---|---|
  | Nút và ô nhập cao 32px → **40px** | Dễ bấm bằng ngón tay, vẫn là bội số của 8 |
  | Viền focus từ 50% độ đậm → **đậm hẳn**, thêm khoảng cách 2px ở nút | Bản gốc chỉ đạt 2,56:1 (< 3:1 WCAG). Không có khoảng cách thì viền dính vào nút cùng màu, trông như nút to ra |
  | `transition-all` → liệt kê thuộc tính | Chỉ animate những gì cần, theo guideline |
  | Ô nhập bỏ `md:text-sm`, label dùng `text-body` | Giữ 16px theo thang chữ; iOS tự phóng to nếu ô nhập dưới 16px |
  | `sonner.tsx` bỏ `next-themes` | Không có dark mode, nên bỏ bớt một thư viện |

### `src/lib/utils.ts`
- **Vai trò:** xuất hàm `cn(...)` để gộp class Tailwind. Ví dụ `cn("px-2", điều_kiện && "px-4")` → `"px-4"`, class sau thắng class trước. shadcn sinh, giữ nguyên.

### `src/lib/format-vnd.ts`
- **Vai trò:** định dạng tiền.
  - `formatAmount(1234567)` → `"1.234.567"`
  - `formatVnd(…)` → `"1.234.567 ₫"`, với khoảng trắng không ngắt dòng để ₫ không bị rớt xuống dòng dưới
- **Vì sao dùng `Intl.NumberFormat('vi-VN')`:** chuẩn có sẵn của trình duyệt và Node, dùng dấu chấm phân cách hàng nghìn đúng kiểu Việt Nam, không phải tự viết.

### `src/server/db.ts`
- **Vai trò:** tạo **một** đối tượng `prisma` dùng chung để truy vấn DB.
- **Bên trong:**
  - Dòng 1, `import "server-only"`: nếu file này bị import vào code chạy trên trình duyệt thì **build báo lỗi luôn**, nên chuỗi kết nối DB không bao giờ lọt xuống client.
  - Dòng 5–11: lưu `prisma` vào `globalThis`. Khi dev, mỗi lần sửa code Next nạp lại module. Nếu mỗi lần lại tạo `PrismaClient` mới thì số kết nối tới Postgres tăng dần tới khi hết.
  - Log: khi dev ghi cả `warn` lẫn `error`, khi production chỉ ghi `error`.

### `src/server/services/errors.ts`
- **Vai trò:** định nghĩa **lỗi nghiệp vụ** dùng thống nhất toàn app.
- **Bên trong:**
  - `ErrorCode` (dòng 2): danh sách mã lỗi cố định, khớp `docs/api-specification.md` §1.
  - `STATUS` (dòng 27): ánh xạ mã → HTTP status. Ví dụ `VALIDATION_ERROR` → 400, `SHARE_SUM_MISMATCH` → 422, `STALE_VERSION` → 409.
  - `class AppError` (dòng 53): mang `code`, `message` tiếng Việt cho người dùng, `fields` (lỗi theo từng ô nhập).
  - `notFound()`, `forbidden()` (dòng 67–68): viết tắt cho hai lỗi hay dùng.
  - `rateLimited(seconds)`: lỗi 429 kèm header `Retry-After`, dùng chung cho đăng nhập, đổi mật khẩu và mã mời (M3 chuyển từ `auth.service.ts` sang đây để khỏi chép lại).
- **Nếu bị hỏi** "vì sao người ngoài nhóm nhận 404 mà không phải 403?": 403 nghĩa là "có, nhưng anh không được xem", tức là đã **thừa nhận nhóm đó tồn tại**. 404 thì không tiết lộ gì, nên kẻ xấu không dò được id nào là nhóm thật.

### `src/server/http.ts`
- **Vai trò:** **cổng chung của mọi API**. Mỗi `route.ts` sau này đều bọc bằng `handler()`.
- **Nguồn gốc:** tự viết.
- **Bên trong:**
  - `assertSameOrigin` (dòng 11): **chống CSRF**. Với POST, PUT, PATCH, DELETE, header `Origin` phải trùng `Host`, sai hoặc thiếu thì trả 403 `BAD_ORIGIN`. Không tin header `x-forwarded-host`, vì header đó ai cũng tự gửi được.
  - `isNextControlError` (dòng 32): nhận ra lỗi điều khiển luồng của Next (redirect, dừng prerender) để ném lại, không đổi thành 500 (M2).
  - `errorResponse` (dòng 40): đổi lỗi thành JSON `{ error: { code, message, fields? } }`. Lỗi **không lường trước** chỉ ghi log ở server, người dùng chỉ nhận "Có lỗi xảy ra phía máy chủ", **không lộ** nội dung lỗi (có thể chứa SQL hay đường dẫn file).
  - `validationError` (dòng 58): đổi lỗi zod thành `fields`, ví dụ `{ "name": "Bắt buộc" }`, để giao diện hiện lỗi ngay dưới ô nhập.
  - `parseJson` (dòng 72): trước hết bắt buộc `Content-Type: application/json` (thiếu hoặc sai thì 415 `UNSUPPORTED_TYPE`, M8.2), rồi đọc body và kiểm bằng schema zod. Body không phải JSON hoặc sai schema thì trả 400. Schema dùng `.strict()`, **có trường lạ cũng bị từ chối**, nên client không lén gửi được `createdById` hay `role`.
  - `parseUpload` (dòng 93): đọc body multipart **từng mảnh** và dừng ngay khi vượt giới hạn (5 MB + 64 KB), kể cả khi client không khai `Content-Length`; rồi lấy ra một file ở trường `file`. Thêm ở M4.4, xem `business-logic.md` 3D.11.
  - `handler` (dòng 136): bọc route = kiểm Origin → chạy → bắt mọi lỗi. **Kiểm quyền cố ý không đặt ở đây** mà ở service, vì quyền phụ thuộc vào dữ liệu cụ thể (ví dụ ai là người tạo bill).
- **Nếu bị hỏi** "CSRF là gì?": bạn đang đăng nhập app, rồi mở một trang độc. Trang đó tự gửi form POST tới app; trình duyệt **tự đính kèm cookie** của bạn, nên app tưởng chính bạn gửi. App chặn bằng hai lớp:
  - cookie phiên đặt `SameSite=Lax` (trình duyệt không gửi cookie trong POST từ trang khác)
  - kiểm header `Origin`, header mà trang độc không giả được

---

## C2. `src/domain/`: lõi tính toán tiền (M1)

**Đặc điểm chung:** toàn bộ là hàm thuần. Không import database, HTTP, React hay Next, chỉ import lẫn nhau. Vì thế test được độc lập, và cùng đầu vào luôn cho cùng đầu ra. Nguồn gốc: *tự viết*, theo `docs/api-specification.md` §3–4.

### `types.ts`
- **Vai trò:** các kiểu dữ liệu dùng chung: `Share` (phần một người chịu), `Transfer` (A phải trả B bao nhiêu), `BillLike`, `PaymentLike`.
- **Vì sao có `Like`:** bản ghi Prisma `Bill` và `Payment` có thêm nhiều trường khác. Hàm domain chỉ khai báo những trường nó cần, nên không phụ thuộc vào Prisma mà vẫn nhận được bản ghi Prisma.

### `errors.ts`
- **Vai trò:** `DomainError` với 8 mã lỗi (`INVALID_AMOUNT`, `SHARE_SUM_MISMATCH`, `PERCENT_SUM_NOT_100`, `TOTAL_LESS_THAN_PARTICIPANTS`, `ZERO_SHARE`, …).
- **Vì sao không dùng `AppError`:** `AppError` thuộc tầng server và biết về HTTP status. Domain không được biết những chuyện đó. Service (M4) sẽ bắt `DomainError` rồi đổi thành lỗi 422 trả cho người dùng.

### `money.ts`
- **`assertMoney`:** tiền phải là số nguyên trong 1..1.000.000.000. Từ chối số âm, số lẻ (1,5), `NaN`, và số quá lớn.
- **`priorityOrder(ids, payerId)`:** thứ tự nhận **đồng dư** khi làm tròn: người trả đứng đầu (nếu có tham gia), rồi các người còn lại theo id tăng dần. Mọi hàm chia đều dùng chung hàm này nên kết quả luôn nhất quán.
- **`compareId`:** so sánh chuỗi bằng `<`, không dùng `localeCompare`, để thứ tự không đổi theo ngôn ngữ của máy.
- **Nếu bị hỏi** "vì sao người trả nhận đồng dư?": 100.000 chia 3 thì dư 1 đồng, phải có người chịu. Nếu người nợ chịu thì họ nợ nhiều hơn phần công bằng. Người trả nhận thì họ chỉ bị "thiệt" 1 đồng trên số tiền họ đã ứng ra, và đúng bằng phần họ phải chịu.

### `split.ts`: 4 cách chia bill
| Hàm | Cách chia | Ví dụ |
|---|---|---|
| `splitEqual` | `floor(T/n)` cho mọi người, `r` đồng dư cộng thêm 1 đồng cho `r` người đầu trong `priorityOrder`. Yêu cầu `T ≥ n` | 100.000 chia A, B, C, B trả → B **33.334**, A 33.333, C 33.333 |
| `splitExact` | Dùng đúng số nhập, mỗi phần ≥ 1, tổng phải bằng T | A 80k, B 70k, C 100k (ví dụ trong đề) |
| `splitPercent` | Phương pháp **phần dư lớn nhất** (xem dưới). `bp` = phần trăm × 100, tổng đúng 10.000 | 33,33 / 33,33 / 33,34 % của 125.000 |
| `itemsToExact` | Mỗi món chia đều cho những người tick, rồi cộng dồn từng người | Món 100k (A, B) và món 50k (B, C) → A 50k, B 75k, C 25k |

- **Phương pháp phần dư lớn nhất** (`splitPercent`): mỗi người nhận phần nguyên `floor(T·bp/10000)`. Đồng còn dư được phát, mỗi người 1 đồng, cho những người có **phần lẻ lớn nhất**. Bằng nhau thì theo `priorityOrder`. Ví dụ 125.000 chia 33,33 / 33,33 / 33,34 %: phần nguyên là 41.662 / 41.662 / 41.675 (tổng 124.999), dư 1 đồng, hai người đầu có phần lẻ 5000 bằng nhau nên người trả (A) nhận → 41.663 / 41.662 / 41.675.
- **Vì sao lưu % dạng số nguyên (`bp`):** 33,33% là số lẻ nhị phân, cộng lại dễ lệch. 3333 bp là số nguyên nên chính xác. Tích lớn nhất `T·bp` khoảng 1e13, nhỏ hơn 2^53 nên máy tính vẫn không làm tròn sai.
- **Vì sao không cho phần chia 0 đồng:** người không tham gia thì loại khỏi danh sách, chứ không để họ "tham gia 0 đồng". Chia theo % mà tổng tiền quá nhỏ làm ai đó ra 0 thì báo `ZERO_SHARE`.
- Mọi kết quả được sắp theo userId, nên không phụ thuộc thứ tự người dùng nhập.

### `balance.ts`
- **`computeNet(bills, payments)`:** số dư ròng của từng người:
  `net(u) = Σ bill u trả − Σ phần u chịu + Σ u đã chuyển đi − Σ u đã nhận`.
  - `net > 0`: người khác đang nợ u. `net < 0`: u đang nợ người khác.
  - Bill và thanh toán có `deletedAt` (xóa mềm) bị bỏ qua.
  - Kiểm tổng các phần bằng tổng bill, nếu không thì báo `SHARE_SUM_MISMATCH`.
  - **Luôn kiểm tổng số dư cả nhóm bằng 0** (`assertBalanced`). Tiền không tự sinh ra hay mất đi, nên tổng khác 0 nghĩa là dữ liệu hỏng và phải dừng lại thay vì hiển thị số sai.
- **Ví dụ trong đề:** bill 300.000 do A trả, chia đều A, B, C → A +200.000, B −100.000, C −100.000. Sau đó B chuyển A 50.000 → A +150.000, B −50.000, C −100.000.
- **Vì sao không lưu bảng nợ:** số dư được tính lại từ dữ liệu gốc mỗi lần, nên không thể lệch (xem mục B).

### `settle.ts`
| Hàm | Làm gì | Dùng ở đâu |
|---|---|---|
| `simplifyDebts(net)` | Thuật toán **tham lam**: ghép con nợ lớn nhất với chủ nợ lớn nhất, chuyển `min(nợ, có)`, lặp lại. Tối đa (số người còn dư − 1) giao dịch | Màn Sổ nợ, gợi ý "ai trả ai" |
| `pairwiseDebts(bills, payments)` | Nợ theo cặp, có **bù trừ hai chiều** (A nợ B 50k, B nợ A 30k → A nợ B 20k) | Truy ngược về từng bill |
| `pairwiseForBill(bill)` | Ai nợ người trả bao nhiêu trong **riêng một** bill | Màn chi tiết bill |

- **Ví dụ "tối ưu" trong đề:** B nợ A 50k, C nợ A 30k, A nợ D 20k. Theo cặp là 3 khoản như đề. Tham lam tính số dư (A +60k, B −50k, C −30k, D +20k) rồi ghép ra B→A 50k, C→A 10k, C→D 20k, cũng 3 giao dịch **nhưng A không còn vừa nhận vừa phải trả cho D**. Khi nhóm đông, số giao dịch giảm rõ rệt.
- **Tham lam có tối ưu tuyệt đối không?** Không. Tìm số giao dịch nhỏ nhất thực chất là bài toán NP-khó (liên quan bài toán chia tập con có tổng bằng nhau). Tham lam không đảm bảo ít nhất, nhưng luôn cho tối đa n−1 giao dịch, chạy nhanh, và kết quả cố định. Với nhóm sinh viên vài người đến vài chục người thì đủ tốt. Nên nói thẳng điều này với cô, đừng nói là "tối ưu nhất".
- **Vì sao chọn tham lam ở sổ nợ, theo cặp ở chi tiết bill (Q7):** tham lam không bao giờ sinh nợ vòng tròn (B→A→D→B), nhưng không truy ngược được về từng bill. Theo cặp thì truy ngược được nhưng có thể có vòng tròn. Mỗi cái dùng đúng chỗ.

### `tests/domain/`: 71 test mới
| File | Kiểm gì |
|---|---|
| `helpers.ts` | Không phải test. Bộ sinh số giả ngẫu nhiên **có seed** (mulberry32): chạy lại luôn ra đúng dãy số cũ nên lỗi tái hiện được. Cùng hàm sinh nhóm người, sinh tỷ lệ |
| `money.test.ts` | Số hợp lệ và không hợp lệ; thứ tự ưu tiên; danh sách rỗng, trùng người |
| `split.test.ts` | Các ví dụ trong đề; làm tròn (100.000/3, người trả có hoặc không tham gia, T = n, T < n); 3 hàm lỗi; **2000 ca ngẫu nhiên × 3 hàm**: tổng luôn đúng T, mọi phần ≥ 1, lệch tối đa 1 đồng, đảo thứ tự đầu vào không đổi kết quả |
| `balance.test.ts` | 3 ví dụ trong đề; xóa mềm; trả dư; tổng các phần lệch; **2000 nhóm ngẫu nhiên**: tổng số dư luôn bằng 0 |
| `settle.test.ts` | Ví dụ "tối ưu" trong đề; bù trừ hai chiều; **2000 nhóm ngẫu nhiên**: làm theo hết các gợi ý thì mọi người về 0, số giao dịch ≤ n−1, người được nợ không bao giờ phải chuyển tiền, và số dư suy ra từ nợ theo cặp trùng với `computeNet` |

- **Cách chứng minh test có tác dụng:** mình cố ý làm hỏng code (đổi người nhận đồng dư; sửa phép trừ trong tham lam) thì lần lượt 4 và 5 test báo đỏ.
- **Nếu bị hỏi** "test ngẫu nhiên thì sao biết nó đúng?": đây là kiểm theo *tính chất* (property-based). Không cần biết đáp số trước. Chỉ cần những điều **luôn phải đúng** (tổng phần chia = tổng bill, tổng số dư = 0, làm theo gợi ý thì hết nợ), thử với hàng nghìn ca. Seed cố định nên chạy lại ra đúng ca đó.

---

## C3. Xác thực (M2)

Chi tiết cách chạy bên trong từng đoạn code, ví dụ tính tay và bảng thử nghiệm nằm ở `business-logic.md` **mục 3B**. Ở đây chỉ nói mỗi file để làm gì. Nguồn gốc: *tự viết*, theo `architecture.md` §5.

### Tầng dữ liệu vào: `src/schemas/auth.ts`, `src/lib/`
| File | Vai trò | Bên trong | Nếu bị hỏi |
|---|---|---|---|
| `src/schemas/auth.ts` | Schema zod cho đăng ký, đăng nhập, đổi mật khẩu, sửa hồ sơ. **Dùng chung cho form (trình duyệt) và API (server)** | Email được cắt khoảng trắng và đổi chữ thường trước khi kiểm. Mật khẩu 8 ký tự, tối đa 72 **byte**. Mọi schema đều `.strict()` | "Sao form và API dùng chung schema?" Một nguồn luật duy nhất: sửa một chỗ, cả hai cùng đổi, và form báo lỗi trước khi gửi còn server vẫn kiểm lại (không tin client) |
| `src/lib/safe-next.ts` | Lọc tham số `?next=` để không bị chuyển hướng sang trang lạ (open redirect) | Chỉ nhận đường dẫn bắt đầu bằng `/`, từ chối `//`, `/\`, URL tuyệt đối, ký tự điều khiển, và `/login`, `/register` | "Làm sao chặn `?next=//evil.com`?" Bảng 6 ca ở `business-logic.md` 3B.6, và test `safe-next.test.ts` |
| `src/lib/session-cookie.ts` | Hằng số tên cookie `sid` | 1 dòng | Tách riêng vì `proxy.ts` không được import `session.ts` (file đó kéo theo Prisma) |
| `src/lib/api-client.ts` | Hàm `apiFetch` gọi API JSON, và `applyFieldErrors` gắn lỗi server vào đúng ô nhập | `apiFetch` không ném lỗi mà trả `{ok, status, data/error}`, mất mạng thì trả mã `NETWORK`. Từ M4.4, `body` là `FormData` (tải file) thì gửi nguyên và **không đặt** `Content-Type` (trình duyệt tự thêm boundary) | "Lỗi 409 email trùng hiện ở đâu?" `fields.email` của phản hồi được gắn vào ô Email và đưa focus vào đó |

### Tầng server: `src/server/auth/`, `services/`
| File | Vai trò | Bên trong |
|---|---|---|
| `server/auth/password.ts` | Băm và so sánh mật khẩu bằng **bcryptjs, cost 12** | `hashPassword`, `verifyPassword`, `verifyAgainstDummy` (so sánh với hash giả khi email không tồn tại, để thời gian phản hồi giống nhau). Chọn bcryptjs vì không cần biên dịch native trên Windows |
| `server/auth/session.ts` | Tạo, tìm, xóa phiên; đặt và xóa cookie | DB chỉ lưu `sha256(token)`, cookie giữ token gốc. `findSession` kiểm hạn và xóa dòng hết hạn. `PUBLIC_USER_SELECT` là danh sách trường được phép trả ra, **không có `passwordHash`** |
| `server/auth/rate-limit.ts` | Giới hạn số lần sai: đăng nhập và đổi mật khẩu 5 lần, đoán mã mời 10 lần, mỗi lần 15 phút | Lớp `FailureLimiter` nhận đồng hồ giả để test được. Bộ đếm trong bộ nhớ, tối đa 10.000 khóa. Không có `server-only` để test được |
| `server/services/auth.service.ts` | Nghiệp vụ: `register`, `login`, `logout`, `updateProfile`, `changePassword` | Bắt lỗi `P2002` đổi thành `EMAIL_TAKEN`. Đăng nhập tạo phiên mới và xóa phiên cũ. Đổi mật khẩu dùng transaction để xóa các phiên khác |
| `server/services/access.ts` | `getCurrentUser()`, `requireUser()`, `requirePageUser()` (cho trang: chưa đăng nhập thì chuyển tới `/login?next=`), và từ M3: `requireMember`, `requireOwner`, `lockGroup` | `requireUser` ném 401 nếu chưa đăng nhập. `requireMember` ném **404** nếu không phải thành viên đang ở nhóm; `requireOwner` ném 403 nếu không phải trưởng nhóm; `lockGroup` khóa dòng Group trong transaction. Giải thích chi tiết ở `business-logic.md` 3C.1 và 3C.2 |
| `server/http.ts` *(sửa)* | Thêm `isNextControlError` | `errorResponse` ném lại lỗi điều khiển luồng của Next (redirect, dừng prerender) thay vì đổi thành 500. Xem `business-logic.md` 3B.8 |

### Các route API: `src/app/api/`
Mỗi file chỉ 5 đến 10 dòng, đều có dạng `export const POST = handler(async (req) => {...})`: đọc body bằng `parseJson(req, schema)`, gọi một hàm service, trả JSON. **Không chứa nghiệp vụ.**
| Route | Làm gì | Mã trả về |
|---|---|---|
| `POST /api/auth/register` | Tạo tài khoản, đăng nhập luôn (đặt cookie) | 201, 400, 409 |
| `POST /api/auth/login` | Đăng nhập | 200, 400, 401, 429 |
| `POST /api/auth/logout` | Xóa phiên, xóa cookie | 204, 401 |
| `GET /api/auth/me` | Trả người đang đăng nhập | 200, 401 |
| `PATCH /api/me` | Sửa tên, số điện thoại | 200, 400, 401 |
| `POST /api/me/password` | Đổi mật khẩu, xóa các phiên khác | 204, 401, 422, 429 |

### Giao diện: `src/proxy.ts`, `src/components/`, `src/app/`
| File | Vai trò | Ghi chú |
|---|---|---|
| `src/proxy.ts` | Người chưa có cookie thì chuyển về `/login?next=...` | **Không phải lớp bảo mật** (chỉ thấy cookie có tồn tại), xem 3B.7. Matcher bỏ qua `/api`, `_next`, file có đuôi |
| `components/form-field.tsx` | `TextField` (nhãn, ô nhập, gợi ý, lỗi) và `FormError` (lỗi cả form, dải đỏ bên trái) | id sinh bằng `useId()`, lý do ở 3B.9. Lỗi gắn `aria-invalid`, `aria-describedby`, `aria-live` |
| `components/auth/login-form.tsx`, `register-form.tsx` | Form đăng nhập, đăng ký (react-hook-form + zodResolver) | Báo lỗi tại ô, đang gửi thì nút chuyển "Đang đăng nhập…" và bị khóa. Thành công thì `router.replace(safeNext(next))` |
| `components/auth/profile-forms.tsx` | `ProfileForm` (tên, số điện thoại) và `ChangePasswordForm` | Thành công thì hiện toast (sonner). Đổi mật khẩu xong thì xóa trắng form |
| `components/auth/logout-button.tsx` | Nút đăng xuất | Nhận 401 (phiên đã hết hạn sẵn) vẫn coi là đăng xuất thành công. Trạng thái "đang chuyển trang" dùng `useTransition` chứ không dùng `useState`: Next giữ trang cũ ở trạng thái ẩn, state kẹt ở "đang đăng xuất" sẽ hiện lại sau khi đăng nhập lại (lỗi đã gặp, sửa sau M3) |
| `components/auth/user-menu.tsx` | Tên người dùng (link tới `/profile`) và nút đăng xuất ở thanh trên | Server component, đọc cookie nên được bọc trong `<Suspense>` |
| `components/layout/app-shell.tsx` *(sửa)* | Thêm `<UserMenu />` vào thanh trên | |
| `app/(auth)/layout.tsx` | Khung trang khách: không có thanh người dùng, căn giữa | `(auth)` là **route group**: tên thư mục trong ngoặc không xuất hiện trong URL, chỉ để gom hai trang dùng chung khung |
| `app/(auth)/login/page.tsx`, `register/page.tsx` | Trang đăng nhập, đăng ký | Đã đăng nhập thì `redirect` đi luôn. Đọc `searchParams` và cookie trong `<Suspense>` |
| `app/profile/page.tsx` | Trang hồ sơ: sửa tên, số điện thoại, đổi mật khẩu | Chưa đăng nhập thì chuyển về `/login?next=/profile` |

### Test của M2 (39 test mới, tổng 121)
| File | Kiểm gì |
|---|---|
| `tests/lib/safe-next.test.ts` | Đường dẫn hợp lệ, 9 kiểu chuyển hướng độc hại, giá trị không phải chuỗi, quay lại trang đăng nhập |
| `tests/server/rate-limit.test.ts` | Lần sai thứ 5 thì khóa, thời gian chờ giảm dần, hết cửa sổ thì mở lại, reset khi đăng nhập đúng, mỗi email đếm riêng, giới hạn bộ nhớ (đồng hồ giả, không phải chờ thật) |
| `tests/server/password.test.ts` | Băm rồi so sánh đúng sai, có salt, cost 12, hash giả |
| `tests/schemas/auth.test.ts` | Chuẩn hóa email, 8 ký tự, **72 byte** (24 chữ "ệ" hợp lệ, 30 chữ "ệ" bị từ chối), tên, số điện thoại, trường lạ bị từ chối |
| `tests/server/http.test.ts` *(thêm 2)* | Lỗi điều khiển luồng của Next được ném lại; lỗi có `digest` khác vẫn là 500 |

**Kiểm bằng trình duyệt thật** (không nằm trong `npm test`): kịch bản Playwright chạy ở 390px và 1280px, 44 kiểm tra đạt: chuyển hướng `?next`, báo lỗi tại ô, đăng ký, đổi tên, đổi mật khẩu, đăng xuất, `?next=//evil.com` bị bỏ qua, không id trùng, không tràn ngang, bàn phím, không lỗi console.

---

## C4. Nhóm và mã mời (M3)

Chi tiết code, ví dụ và bảng thử nghiệm nằm ở `business-logic.md` **mục 3C**. Ở đây chỉ nói mỗi file để làm gì. Nguồn gốc: *tự viết*, theo `architecture.md` §5–7 và `api-specification.md` §2.2.

### Tầng server
| File | Vai trò | Bên trong | Nếu bị hỏi |
|---|---|---|---|
| `src/schemas/group.ts` | Schema zod: tên nhóm (1 đến 60 ký tự sau khi cắt khoảng trắng), tạo và đổi tên nhóm, mã mời trên URL (`inviteCodeParam`, được `group.service.ts` dùng khi tra mã) | Mọi schema `.strict()`. `inviteCodeParam` cắt khoảng trắng, đổi chữ HOA, kiểm mẫu `^[A-Z0-9]{8,12}$` giống CHECK của DB | "Sao mã mời gõ chữ thường vẫn được?" Chuẩn hóa sang chữ HOA trước khi so, nên không phải đoán hoa hay thường |
| `src/server/groups/invite-code.ts` | Sinh mã mời 10 ký tự | `randomInt(36)` cho từng ký tự, 51,7 bit. Không có `server-only` để test được | "Sao không dùng `Math.random`?" Không an toàn về mật mã, đoán được dãy kế tiếp. Xem 3C.4 |
| `src/server/services/group.service.ts` | Nghiệp vụ nhóm: `listMyGroups`, `createGroup`, `getGroup`, `updateGroup`, `regenerateInviteCode`, `listMembers`, `previewInvite`, `joinByInvite` | Mỗi hàm gọi `requireMember`/`requireOwner` ở dòng đầu (trừ tra mã mời, vốn dành cho người chưa là thành viên). `memberCount` chỉ đếm người `leftAt = null` | "Người rời nhóm rồi vào lại thì sao?" Dòng cũ được kích hoạt lại (BR13), xem 3C.5 |
| `src/server/page-errors.ts` | `orNotFound(promise)`: đổi lỗi `NOT_FOUND` của service thành trang 404 của Next | Dùng ở trang `/groups/[groupId]` | "Trang và API có cùng luật 404?" Có, vì cùng gọi service |

### Các route API mới
Cùng dạng `handler(async (req, ctx) => {...})`, `ctx.params` là Promise (Next 16), kiểu `RouteContext<"/api/groups/[groupId]">`.
| Route | Làm gì | Mã trả về |
|---|---|---|
| `GET /api/groups` | Các nhóm tôi đang ở | 200, 401 |
| `POST /api/groups` | Tạo nhóm, tôi là trưởng nhóm | 201, 400, 401 |
| `GET /api/groups/:gid` | Chi tiết nhóm, có mã mời | 200, 404 |
| `PATCH /api/groups/:gid` | Đổi tên (trưởng nhóm) | 200, 400, 403, 404 |
| `POST /api/groups/:gid/invite-code` | Đổi mã mời (trưởng nhóm); mã cũ hết hiệu lực | 200, 403, 404 |
| `GET /api/groups/:gid/members?includeLeft=true` | Danh sách thành viên, trưởng nhóm đứng đầu | 200, 404 |
| `GET /api/invites/:code` | Xem trước nhóm (không ghi gì) | 200, 404, 429 |
| `POST /api/invites/:code/join` | Vào nhóm; gọi lại vẫn cho cùng kết quả | 200, 404, 429 |

### Giao diện
| File | Vai trò | Ghi chú |
|---|---|---|
| `app/groups/[groupId]/page.tsx` | Trang nhóm: tên, thành viên, bảng mã mời; trưởng nhóm thấy thêm form đổi tên | Không phải thành viên thì hiện giao diện 404 (HTTP status của trang vẫn 200 vì nội dung được stream, nhưng không lộ dữ liệu; xem `business-logic.md` 3C.6b). Sau này M4, M5 thêm các tab bill, sổ nợ vào đây |
| `app/join/[code]/page.tsx` | Trang xác nhận lời mời | Chưa đăng nhập thì sang `/login?next=/join/<mã>` rồi quay lại. **Chỉ đọc** (GET); vào nhóm khi bấm nút. Mã sai hoặc bị khóa thì hiện thông báo thân thiện chứ không phải trang 404 |
| `components/groups/create-group-form.tsx` | Form tạo nhóm, xong thì chuyển tới trang nhóm | react-hook-form + schema dùng chung |
| `components/groups/join-group-form.tsx` | Ô "Mã hoặc link mời" ở trang chủ. Bấm "Xem nhóm" thì mở `/join/<mã>` | Không gọi API: chỉ tách mã rồi chuyển trang, việc vào nhóm thật vẫn nằm ở nút xác nhận của `join-button.tsx`. Nhập sai dạng thì báo lỗi ngay tại ô. Trạng thái "đang mở" dùng `useTransition` (lý do như `logout-button.tsx`). "Sao không vào nhóm luôn khi bấm?" Vì GET/điều hướng không được thay đổi dữ liệu, và người dùng còn thấy tên nhóm để xác nhận trước khi vào |
| `src/lib/invite-link.ts` | `extractInviteCode(raw)`: lấy mã mời từ link đầy đủ, đường dẫn `/join/…` hoặc mã trần | Tìm đoạn sau `/join/` (bỏ query, hash), rồi kiểm bằng `inviteCodeParam` (cắt khoảng trắng, đổi HOA, 8 đến 12 ký tự chữ số). Trả `null` nếu không giống mã. Chỉ kiểm dạng, mã có tồn tại hay không do trang `/join` báo |
| `components/groups/rename-group-form.tsx` | Form đổi tên | Chỉ hiển thị cho trưởng nhóm, server vẫn kiểm lại (403) |
| `components/groups/invite-panel.tsx` | Hiện mã mời (có chữ ẩn "Mã mời:" cho trình đọc màn hình), nút Sao chép link, Sao chép mã, Đổi mã mới (chỉ trưởng nhóm) | Link dựng từ `window.location.origin` nên đúng ở mọi địa chỉ; sao chép thất bại thì báo bằng toast |
| `components/groups/join-button.tsx` | Nút **Vào nhóm** (POST) | Đang gửi thì khóa nút; lỗi hiện ngay trên nút |
| `app/page.tsx` *(thay bản tạm M0)* | Danh sách nhóm và form tạo nhóm | Mô tả ở mục C |

### Test của M3 (11 test mới, tổng 132)
| File | Kiểm gì |
|---|---|
| `tests/lib/invite-link.test.ts` | Mã trần (thường, thừa khoảng trắng), link đầy đủ có query/hash, đường dẫn; từ chối rỗng, quá ngắn, quá dài, ký tự lạ, link không phải `/join/` |
| `tests/server/invite-code.test.ts` | Dài 10 ký tự, khớp mẫu CHECK của DB (500 mã), không trùng trong 5000 lần sinh, có cả chữ và số |
| `tests/schemas/group.test.ts` | Cắt khoảng trắng tên nhóm, từ chối rỗng và dài hơn 60, `.strict()` từ chối `createdById`/`inviteCode`, chuẩn hóa mã mời, từ chối mã sai mẫu |

**Kiểm bằng curl** (`business-logic.md` 3C): người ngoài 404 ở 4 endpoint, thành viên thường 403 khi sửa và đổi mã, mã cũ 404 sau khi đổi, vào hai lần chỉ một dòng, trưởng nhóm bấm link mình vẫn là trưởng nhóm, rời rồi vào lại dùng lại dòng cũ, đoán mã sai: lần thứ 10 trả 429 cả ở GET và POST.
**Kiểm bằng trình duyệt thật:** Playwright với 3 người dùng (3 context), ở 390px, 768px và 1280px, mỗi khổ 23 kiểm tra đạt: tạo nhóm, sao chép link vào clipboard, người chưa đăng nhập mở link mời được chuyển qua đăng nhập/đăng ký rồi quay lại, GET chưa tạo thành viên, bấm Vào nhóm, đổi mã làm mã cũ báo lỗi, người ngoài thấy 404, đổi tên, không tràn ngang, không id trùng, không lỗi console.

## C5. Bill (M4.1 đến M4.4)

Chi tiết code, ví dụ tính tay và bảng thử nghiệm nằm ở `business-logic.md` **mục 3D**. Ở đây chỉ nói mỗi file để làm gì. Nguồn gốc: *tự viết*, theo `architecture.md` §6 và `api-specification.md` §2.3, §4.

### Tầng server và dùng chung
| File | Vai trò | Bên trong | Nếu bị hỏi |
|---|---|---|---|
| `src/server/services/bill.service.ts` | Nghiệp vụ bill: `createBill`, `getBill`, `updateBill`, `deleteBill`, `listBills`, `computeShares` | Mọi thao tác ghi: kiểm thành viên, `lockGroup`, kiểm quyền và `version`, ghi bill cùng phần chia trong **một transaction** | "Hai người sửa cùng lúc thì sao?" Người sau nhận 409 `STALE_VERSION`, xem 3D.5. "Người đã rời nhóm còn trong bill thì sao?" Bill khóa tiền, xem 3D.6 |
| `src/schemas/bill.ts` | Schema zod của bill (tạo, sửa, query danh sách), `percentToBp` | `discriminatedUnion("splitType")`: mỗi kiểu chia chỉ nhận đúng trường của nó, mọi object `.strict()`. `percentField` kiểm tối đa 2 chữ số thập phân bằng sai số 1e-6 | "Sao không kiểm `p*100` là số nguyên?" Vì `4.35*100 = 434.99999999999994`, xem 3D.2 |
| `src/lib/dates.ts` | Ngày của bill: kiểm ngày có thật, hôm nay theo giờ Việt Nam, cộng ngày, đổi qua lại với cột DATE, hiển thị `DD-MM-YYYY` (`formatYmd`) và đọc ô nhập DD-MM-YYYY (`parseDmy`) | Mọi phép tính trên chuỗi và UTC, không dùng getter theo giờ máy | "Sao ngày bill không dùng `new Date()`?" Vì server và trình duyệt khác múi giờ sẽ ra hai ngày khác nhau, xem 3D.8 |
| `src/lib/bill-draft.ts` | Logic của form bill dạng hàm thuần: đọc ô nhập tiền và %, `computePreview` (phần xem trước), `buildParticipants` | `computePreview` gọi `splitEqual`, `splitPercent` của `domain/`, chính là code server dùng | "Sao phần xem trước khớp server?" Cùng một đoạn code, có test 2000 ca, xem 3D.9 |
| `src/server/services/errors.ts` *(sửa)* | Thêm mã lỗi `INVALID_AMOUNT`, `NO_PARTICIPANTS`, `DUPLICATE_PARTICIPANT`, `ZERO_SHARE` (422) và hàm `fromDomainError` | Đổi `DomainError` của lớp tính toán thành `AppError`; `BALANCE_MISMATCH` thành 500 | "Sao domain không ném thẳng AppError?" Domain không được biết gì về HTTP, xem 3D.2 |
| `src/server/services/access.ts` *(sửa)* | `requireMember` nhận thêm tham số `db` (mặc định `prisma`) | Trong transaction truyền `tx` để kiểm thành viên khi đang giữ khóa nhóm | "Sao phải kiểm thành viên hai lần?" Lần đầu chặn người ngoài sớm, lần hai kiểm lại khi đã giữ khóa, xem 3D.4 |
| `src/components/ui/button.tsx` *(sửa)* | `buttonVariants` chạy qua `cn` (tailwind-merge) | Lỗi đã gặp: `<Link className={buttonVariants({ variant: "outline" })}>` mất viền vì `border-transparent` của lớp nền không bị `border-border` thay thế | "Sao link giả nút không có viền?" Thiếu bước gộp lớp của tailwind-merge |
| `src/server/storage/image.ts` | Kiểm loại ảnh bằng magic bytes và nén lại thành WebP bằng sharp | `detectImageType` đọc vài byte đầu; `toReceiptWebp` xoay theo EXIF, thu về cạnh dài 1600, WebP chất lượng 80, **bỏ EXIF**, giới hạn 24 triệu điểm ảnh | "Sao không tin đuôi file hay `Content-Type`?" Client đặt được tên tùy ý: SVG chứa `<script>` đổi tên `.jpg` vẫn qua. "Sao phải nén lại?" Ảnh ta lưu là ảnh sharp vẽ lại, nên không mang theo mã độc hay GPS |
| `src/server/storage/files.ts` | Đọc, ghi, xóa file ảnh trên đĩa | Thư mục lấy từ `UPLOAD_DIR`, nằm ngoài `public/`; tên là UUID + `.webp`, ghi bằng cờ `wx` (không ghi đè); **tên đọc từ DB cũng bị kiểm bằng regex** trước khi ghép đường dẫn | "Path traversal là gì?" Tên kiểu `../../.env` để đọc file ngoài thư mục. Regex chỉ cho đúng dạng UUID.webp nên chặn hết |
| `src/server/services/receipt.service.ts` | `setReceipt`, `deleteReceipt`, `getReceipt` | `groupId` lấy từ bản ghi bill; quyền giống sửa bill (`canModify`); nén ảnh ngoài khóa, ghi DB trong transaction có `lockGroup`, lỗi thì dọn file mới | "Sao không tăng `version`?" Ảnh không đổi tiền; tăng thì form sửa bill đang mở bị báo sai là có người sửa |
| `src/server/http.ts` *(sửa)* | Thêm `parseUpload` | Xem dòng `parseUpload` ở mục `http.ts` phía trên | "Sao không dùng `req.formData()`?" Nó đọc hết body vào RAM rồi mới cho kiểm 5 MB |
| `src/server/services/bill.service.ts` *(sửa)* | `canModify` được `export` | Để `receipt.service.ts` dùng chung quyền sửa bill | |
| `src/lib/api-client.ts` *(sửa)* | `apiFetch` nhận `FormData` | Xem dòng `api-client.ts` ở phần lib | |
| `src/lib/receipt-file.ts` | Giới hạn ảnh hóa đơn ở trình duyệt: loại JPEG/PNG/WebP, tối đa 5 MB (`checkReceiptFile`) | Dùng chung cho `receipt-panel.tsx` và ô chọn ảnh của form tạo bill. Chỉ để báo lỗi sớm, server kiểm lại | "Kiểm ở trình duyệt rồi còn kiểm ở server làm gì?" Trình duyệt là đồ của người dùng, họ sửa được hoặc gọi API thẳng bằng curl |

### API
| Endpoint | Việc | Mã trả về |
|---|---|---|
| `GET /api/groups/:gid/bills` | Danh sách bill, phân trang, lọc `from`, `to` (`app/api/groups/[groupId]/bills/route.ts`) | 200, 400, 404 |
| `POST /api/groups/:gid/bills` | Tạo bill | 201, 400, 404, 422 |
| `GET /api/bills/:bid` | Chi tiết bill (`app/api/bills/[billId]/route.ts`) | 200, 404 |
| `PUT /api/bills/:bid` | Sửa bill, kèm `version` | 200, 400, 403, 404, 409, 422 |
| `DELETE /api/bills/:bid` | Xóa mềm | 204, 403, 404, 409 |
| `POST /api/bills/:bid/receipt` | Tải ảnh hóa đơn lên (`app/api/bills/[billId]/receipt/route.ts`) | 200, 400, 403, 404, 413, 415 |
| `GET /api/bills/:bid/receipt` | Xem ảnh (thành viên nhóm) | 200, 304, 404 |
| `DELETE /api/bills/:bid/receipt` | Xóa ảnh | 204, 403, 404 |

### Tầng giao diện
| File | Vai trò | Bên trong | Nếu bị hỏi |
|---|---|---|---|
| `app/groups/[groupId]/page.tsx` *(sửa)* | Thêm mục "Bill gần đây" (5 bill) và nút Thêm bill | Gọi `listBills` cùng `Promise.all` với thông tin nhóm | "Sao trang nhóm chưa có tab Sổ nợ / Bill như thiết kế?" Sổ nợ làm ở M5.2; hiện trang nhóm xếp dọc: bill, thành viên, mời bạn |
| `app/groups/[groupId]/bills/page.tsx` | Danh sách bill của nhóm, 20 bill mỗi trang | Số trang lấy từ `?page=`; không hợp lệ thì về trang 1 | "Sao không dùng cuộn vô hạn?" Phân trang bằng link thì có URL riêng cho từng trang, quay lại được và không cần JavaScript |
| `app/groups/[groupId]/bills/new/page.tsx` | Trang thêm bill | Ngày mặc định tính ở server, truyền xuống làm prop | "Sao không dùng `ResponsiveSheet` như thiết kế?" Trang riêng có URL, quay lại được, đỡ xử lý focus trap và bàn phím ảo |
| `app/bills/[billId]/page.tsx` | Chi tiết bill: tổng, người trả, phần từng người, ai nợ ai, nút Sửa và Xóa | Chỉ người tạo hoặc trưởng nhóm thấy nút; bill bị khóa thì ẩn nút Xóa | Server vẫn kiểm lại (403), nút chỉ là tiện ích |
| `app/bills/[billId]/edit/page.tsx` | Trang sửa bill | Không có quyền sửa thì chuyển về trang chi tiết. `key={bill.version}` để form dựng lại sau mỗi lần lưu | "Sao phải có `key`?" Next giữ trang cũ ở trạng thái ẩn, form cũ còn `version` cũ sẽ báo 409 oan |
| `components/bills/bill-form.tsx` | Form tạo và sửa bill, có xem trước | Không dùng react-hook-form: danh sách người tham gia đổi theo kiểu chia nên dùng state thường; validate bằng đúng schema zod của server. Lỗi thì đưa con trỏ về ô lỗi đầu tiên; form tạo có ô chọn ảnh hóa đơn (không bắt buộc, theo wireframe 5.4): ảnh được gửi SAU khi bill đã lưu vì `POST /receipt` cần id bill, ảnh lỗi thì bill vẫn còn và có cảnh báo. Nút Hủy là link về đúng trang (không dùng `router.back()`, vì mở trang bằng tab mới thì không có lịch sử để quay lại) | "Sao client còn validate nếu server đã validate?" Để báo lỗi tại ô ngay, server vẫn là nơi quyết định |
| `components/bills/vnd-input.tsx` | Ô nhập tiền: gõ `300000` hay `300.000` đều được, hiển thị lại có dấu chấm | Giá trị giữ là số nguyên hoặc null, `inputMode="numeric"` cho bàn phím số. Hook `useMoneyInput` giữ con trỏ đúng chỗ khi định dạng lại, và Backspace ngay sau dấu chấm thì xóa chữ số đứng trước; `MoneyCell` là bản không nhãn cho từng dòng người tham gia | "Sao không dùng `type=number`?" Nó cho gõ `e`, dấu `-`, `.` và không hiện dấu chấm ngăn cách. "Sao phải xử lý con trỏ?" Định dạng lại mỗi lần gõ làm trình duyệt đẩy con trỏ về cuối, gõ chữ số ở giữa sẽ sai chỗ (lỗi đã gặp) |
| `components/bills/split-mode-picker.tsx` | Chọn cách chia (3 ô lớn) | Radio thật của trình duyệt, chỉ đổi giao diện | "Sao không tự vẽ nút chọn?" Radio thật có sẵn bàn phím (mũi tên) và trình đọc màn hình; nhãn lớn `<label>` bao ngoài nên bấm đâu trong ô cũng chọn được |
| `components/bills/bill-list.tsx` | Danh sách bill, mỗi dòng là link | Server component; hiện "Phần bạn X" hoặc "Bạn không tham gia" | "Phần bạn lấy từ đâu?" `listBills` chỉ kèm dòng `BillShare` của chính người xem (`shares: { where: { userId } }`), không tải phần của người khác |
| `components/bills/delete-bill-button.tsx` | Xóa bill hai bước | Hỏi xác nhận ngay tại chỗ, không dùng `window.confirm`; trạng thái chuyển trang dùng `useTransition`. Bàn phím: bấm "Xóa bill" thì con trỏ nhảy sang "Giữ lại" (lựa chọn an toàn), hủy thì quay về "Xóa bill" | |
| `components/bills/receipt-panel.tsx` | Mục "Ảnh hóa đơn" trên trang chi tiết bill: xem, thêm, đổi, xóa | Kiểm loại và 5 MB ở trình duyệt chỉ để báo lỗi sớm (server kiểm lại). Ảnh tải bằng `<img>` thường, không dùng `next/image` vì ảnh cần cookie đăng nhập. `?v=` lấy từ `updatedAt` để đổi ảnh là thấy ngay. Ảnh nằm trong khung cố định (`object-contain`) nên ảnh dọc hay ngang đều không làm trang giật. Nút chọn file dùng `aria-disabled` thay vì `disabled` để không làm mất con trỏ bàn phím; xóa xong con trỏ nhảy sang "Thêm ảnh" | "Sao không hiện ảnh ngay khi chọn file?" Chờ server nén và lưu xong mới hiện, để thứ người dùng thấy đúng là thứ đã lưu |

### Test của M4 (41 test mới, tổng 190)
| File | Kiểm gì |
|---|---|
| `tests/server/bill.service.test.ts` (15) | **Chạy trên DB thật**, tự dọn dữ liệu. Chia đều (phần dư cho người trả), người trả không tham gia, chia %, tổng lệch 422 và không ghi gì, người không ở nhóm 422 đúng ô lỗi, người ngoài 404 ở mọi thao tác, thành viên thường 403, người tạo và trưởng nhóm sửa được, sửa tăng version, version cũ 409, **hai lần sửa đồng thời đúng một thắng**, xóa mềm và `ALREADY_DELETED`, BR8, phân trang và lọc ngày |
| `tests/schemas/bill.test.ts` (17) | `.strict()` từ chối `createdById`, mỗi kiểu chia đúng trường, tiền không hợp lệ, phần trăm 4,35 và 0,57 (dễ lệch số thực), ngày, `percentToBp`, query danh sách, `todayInVietnam` lúc 17:30 UTC |
| `tests/lib/bill-draft.test.ts` (9) | Đọc ô nhập, các thông báo thiếu hoặc thừa, và **2000 ca ngẫu nhiên**: phần xem trước bằng đúng `computeShares` của server |
| `tests/lib/receipt-file.test.ts` (3) | Nhận 3 loại ảnh và đúng 5 MB; từ chối SVG, PDF; quá 5 MB một byte cũng bị từ chối |
| `tests/server/image.test.ts` (8) | Magic bytes (nhận JPEG/PNG/WebP, từ chối SVG, HTML, rỗng, WAV có chữ RIFF), đổi sang WebP, thu nhỏ về 1600, **xóa EXIF**, xoay theo EXIF, SVG và file giả dạng ảnh bị 415, ảnh 30 triệu điểm ảnh bị 413 |
| `tests/server/receipt.service.test.ts` (9) | **Chạy trên DB thật** và thư mục ảnh tạm. Chưa có ảnh là 404; người tạo tải lên, ai trong nhóm cũng xem được; người ngoài 404; thành viên khác 403; thay ảnh xóa file cũ; file xấu không để lại file; tên `../../../.env` trong DB là 404; xóa hai lần; bill đã xóa mềm là 404 |

**Kiểm ảnh hóa đơn (M4.4):** script HTTP 27 kiểm tra (tải lên, xem, 304, người ngoài 404, thành viên 403, SVG 415, 6 MB 413, 8 MB kiểu chunked bị cắt kết nối, ảnh 30 triệu điểm ảnh 413, EXIF bị xóa, trưởng nhóm đổi được ảnh của người khác, xóa hai lần) và Playwright ở 390/768/1280px (54 kiểm tra: chọn file, thay ảnh, thành viên chỉ xem, xóa hai bước, focus sau khi tải lên và xóa, khung ảnh không giật, không tràn ngang, không lỗi console ngoài dòng 415 cố ý) cùng 12 kiểm tra cho ô chọn ảnh ở form tạo bill.

**Kiểm bằng HTTP thật:** 18 yêu cầu bằng script (tạo 201, khóa lạ 400, tổng lệch 422, thiếu Origin 403, người ngoài 404 cùng thông điệp với bill không tồn tại, 403 cho thành viên thường, version cũ 409, xóa hai lần 409, `pageSize=500` là 400, chưa đăng nhập 401).
**Kiểm bằng trình duyệt thật:** Playwright 3 người dùng, ở 390px, 768px và 1280px, mỗi khổ 30 kiểm tra đạt: tạo bill ở cả 3 kiểu chia (so phần xem trước với số đã lưu), thông báo thiếu hoặc thừa, không lưu được khi lệch, danh sách và chi tiết, sửa hai lần liên tiếp (không báo 409 oan), thành viên thường không thấy nút Sửa và gõ thẳng `/edit` bị chuyển về, người ngoài không thấy dữ liệu, hai tab sửa cùng lúc thì tab sau báo "vừa được người khác sửa", xóa hai bước, bill đã xóa biến khỏi danh sách, không tràn ngang, không lỗi console.

---

## C6. Thanh toán, sổ nợ, thành viên (M5)

Chi tiết code, ví dụ tính tay nằm ở `business-logic.md` **mục 3E**. Ở đây chỉ nói mỗi file để làm gì. Nguồn gốc: các file mới tự viết cho đề này; giao diện bám `design/specimen.html` và `docs/design-system.md` §5.5; nút, ô nhập dùng lại `components/ui` (shadcn, Base UI) và `VndInput` của M4.

### Tầng server
| File | Vai trò | Bên trong | Nếu bị hỏi |
|---|---|---|---|
| `src/server/services/balance.service.ts` | `groupNet` (số dư ròng mọi người) và `getBalances` (sổ nợ cho giao diện) | Đọc bill và thanh toán chưa xóa, gọi `computeNet` rồi `simplifyDebts`. `groupNet` nhận `tx` và `excludePaymentId` | "Sao không lưu số dư?" Không có bảng nợ (BR4), tính lại mỗi lần nên không bao giờ lệch |
| `src/server/services/payment.service.ts` | `createPayment`, `getPayment`, `updatePayment`, `deletePayment`, `listPayments` | Quyền Q8 (`canRecord`), `assertPair`, cảnh báo trả dư, khóa tiền BR8, `version` | "Người thứ ba xóa được không?" Không, 403. Người nhận xóa được |
| `src/server/services/membership.service.ts` | `leaveGroup`, `removeMember`, `transferOwnership`, `deleteGroup` | Mỗi hàm là một transaction bắt đầu bằng `lockGroup`, kiểm số dư bằng `groupNet(tx)` | "Rời nhóm lúc có người đang ghi thanh toán thì sao?" Khóa nhóm xếp hàng, có test đua |
| `src/schemas/payment.ts` | Schema zod: tạo, sửa, query danh sách; `paidAt` dạng YYYY-MM-DD, không sau hôm nay | `.strict()` nên `createdById` bị từ chối | "Sao không cho ngày mai?" Không có lý do nghiệp vụ, tránh gõ nhầm |
| `src/schemas/group.ts` *(sửa)* | Thêm `transferOwnershipSchema` | | |
| `src/server/services/access.ts` *(sửa)* | `requireMember` và `lockGroup` bỏ qua nhóm đã xóa | Nhóm có `deletedAt` thì 404 | "Sao xóa nhóm là xóa mềm?" Giữ dữ liệu, gỡ khỏi mọi truy vấn |
| `src/server/services/errors.ts` *(sửa)* | Mã lỗi mới `PAYMENT_LOCKED_INACTIVE_MEMBER` (409) | | |
| `src/server/services/group.service.ts` *(sửa)* | `listMyGroups` thêm `myNet`, `getGroup` thêm `totalSpent`, lọc nhóm đã xóa | | |
| `prisma/schema.prisma` *(sửa)* và migration `20270101103718_group_soft_delete` | Cột `Group.deletedAt` | `ALTER TABLE "Group" ADD COLUMN "deletedAt" TIMESTAMP(3)` | |

### API
| Endpoint | Việc | Mã trả về |
|---|---|---|
| `GET, POST /api/groups/:gid/payments` (`app/api/groups/[groupId]/payments/route.ts`) | Lịch sử, ghi thanh toán | 200, 201, 400, 403, 404, 422 |
| `GET /api/groups/:gid/balances` (`.../balances/route.ts`) | Sổ nợ | 200, 404 |
| `GET, PUT, DELETE /api/payments/:pid` (`app/api/payments/[paymentId]/route.ts`) | Xem, sửa, xóa | 200, 204, 403, 404, 409 |
| `POST /api/groups/:gid/leave` (`.../leave/route.ts`) | Rời nhóm | 204, 409 |
| `DELETE /api/groups/:gid/members/:uid` (`.../members/[userId]/route.ts`) | Xóa thành viên | 204, 403, 404, 409, 422 |
| `POST /api/groups/:gid/transfer-ownership` (`.../transfer-ownership/route.ts`) | Chuyển quyền | 204, 403, 422 |
| `DELETE /api/groups/:gid` *(thêm vào route cũ)* | Xóa nhóm | 204, 403, 409 |

### Tầng giao diện
| File | Vai trò | Bên trong | Nếu bị hỏi |
|---|---|---|---|
| `components/ledger/balance-headline.tsx` | Đầu sổ nợ: "Bạn được nợ / đang nợ / đã hết nợ" và các dòng [Nhắc] hoặc [Trả] | Ba trạng thái theo dấu của `me.net`; màu luôn đi kèm chữ | "Sao không chỉ dựa vào màu?" Người mù màu vẫn đọc được |
| `components/ledger/ledger-list.tsx` | Khối giấy ô li: "Để cả nhóm hết nợ" và "Số dư từng người" | Nền `paper-grid`, lề đỏ bằng `before:`, mỗi dòng cao 32px khớp ô kẻ | "Khớp specimen chưa?" Đã so ảnh 390px |
| `components/ledger/remind-button.tsx` | Nút [Nhắc]: sao chép câu nhắc soạn sẵn vào bộ nhớ tạm | `navigator.clipboard.writeText`, báo bằng toast | "Sao không gửi thật?" Q10: nhắc tự động là phần mở rộng |
| `components/payments/payment-form.tsx` | Form ghi và sửa thanh toán | Dùng lại `VndInput`; kiểm bằng cùng schema zod; trả dư thì server trả 409 `OVERPAYMENT_NOT_CONFIRMED`, form hỏi "Bạn vẫn muốn ghi nhận?" (focus ở nút an toàn "Sửa số tiền"), bấm "Vẫn ghi nhận" mới gửi lại kèm `confirmOverpayment` | "Tiền ở form có đáng tin?" Không, server kiểm lại tất cả |
| `components/payments/delete-payment-button.tsx` | Xóa hai bước, có quản lý focus | Giống `delete-bill-button` | |
| `components/groups/membership-controls.tsx` | Rời nhóm, xóa nhóm, chuyển quyền, xóa thành viên | `ConfirmAction` dùng chung: hỏi tại chỗ, lỗi 409 của server hiện ngay bên dưới. Trưởng nhóm cũng thấy "Rời nhóm" (Q12): bấm thì server từ chối kèm gợi ý | "Sao hiện nút mà lại từ chối?" Người dùng chốt Q12 như vậy: lý do nằm ở thông báo của server, không ẩn nút |
| `app/groups/[groupId]/page.tsx` *(viết lại)* | Trang nhóm: hai tab `?tab=so-no\|bill` trên điện thoại, hai cột từ 1024px | Tab là link (có URL riêng); phần không chọn ẩn bằng `max-lg:hidden` | "Sao dùng `?tab=`?" Quay lại được, không cần JavaScript |
| `app/groups/[groupId]/payments/new/page.tsx` | Trang ghi thanh toán, nhận `?to=&amount=` từ nút [Trả] | Giá trị từ URL không đáng tin nên chỉ nhận khi hợp lệ | "URL bị sửa thành `amount=-5`?" Bị bỏ qua, ô để trống |
| `app/groups/[groupId]/payments/page.tsx` | Lịch sử thanh toán, 20 khoản mỗi trang | Nút Sửa, Xóa theo `canEdit`, `canDelete` | |
| `app/payments/[paymentId]/edit/page.tsx` | Trang sửa thanh toán | Không có quyền sửa thì chuyển về lịch sử; `key={version}` | |
| `app/page.tsx` *(sửa)* | Mỗi nhóm hiện thêm "Bạn được nợ / đang nợ X" | Từ `myNet`; từ M6 lấy qua `getMySummary` | |

### Ngày hiển thị DD-MM-YYYY (sau M5)
| File | Vai trò | Bên trong | Nếu bị hỏi |
|---|---|---|---|
| `src/components/date-field.tsx` | Ô nhập ngày theo DD-MM-YYYY, dùng ở form bill (`occurredAt`) và form thanh toán (`paidAt`) | Giữ chữ người gõ trong state riêng; mỗi lần gõ đổi bằng `parseDmy` ra `YYYY-MM-DD` (không hợp lệ thì chuỗi rỗng, để zod báo lỗi dưới ô) | "Sao không dùng `<input type=\"date\">`?" Trình duyệt hiện ngày theo ngôn ngữ của máy (có máy ra MM/DD/YYYY), không ép được DD-MM-YYYY |
| `src/lib/dates.ts` *(sửa)* | `formatYmd` ra `DD-MM-YYYY` (trước là `DD/MM/YYYY`); thêm `parseDmy` | `parseDmy` nhận `05-01-2027`, `5/1/2027`, `05.01.2027`, từ chối `31-02-2027` | "Dữ liệu lưu dạng gì?" Vẫn `YYYY-MM-DD` ở API và DB, chỉ giao diện đổi |
| `tests/lib/dates.test.ts` (4) | `formatYmd`, `parseDmy`, năm nhuận, các ngày sai | | |

### Test của M5 (21 test mới, tổng 214)
| File | Kiểm gì |
|---|---|
| `tests/server/payment.service.test.ts` | **Chạy trên DB thật.** Ví dụ #4 (số dư A +60.000, B −50.000, C −30.000, D +20.000; ba giao dịch gợi ý), `me.owes`/`me.owedBy` luôn khớp danh sách gợi ý và số dư (4 người xem), xóa bill tính lại số dư, Q8, SELF/NOT_ACTIVE, trả dư chưa xác nhận thì 409 và không ghi gì, cảnh báo trả dư, sửa không báo nhầm, `STALE_VERSION`, người nhận xóa được, lọc danh sách, khóa BR8, **đua: rời nhóm với thanh toán (6 vòng)** |
| `tests/server/membership.service.test.ts` | Rời nhóm còn nợ 409 (có số tiền), trưởng nhóm phải chuyển quyền, ở một mình được gợi ý xóa nhóm, vào lại (BR13), xóa thành viên, chuyển quyền, xóa nhóm (xóa mềm, 404, mã mời hết hạn, không ghi bill được) |

**Kiểm bằng trình duyệt thật:** Playwright 3 người dùng ở 390px, 51 kiểm tra đạt (sổ nợ, hỏi xác nhận trả dư 3 trạng thái, [Trả] điền sẵn, [Nhắc] sao chép, trả dư, quyền sửa và xóa, xóa thanh toán và xóa bill làm số dư đổi, rời nhóm bị chặn rồi được, chuyển quyền, xóa nhóm); và thêm 5 trang (nhóm hai tab, lịch sử, ghi và sửa thanh toán) ở 768px và 1280px với nhóm có dữ liệu: không trang nào tràn ngang.

---

## C7. Thống kê và trang chủ (M6)

Chi tiết code, ví dụ tính tay nằm ở `business-logic.md` **mục 3F**. Nguồn gốc: file tự viết cho đề này, trừ `components/ui/chart.tsx` do `npx shadcn add chart` sinh ra (giữ nguyên như bản sinh ra, không sửa).

| File | Vai trò | Bên trong | Nếu bị hỏi |
|---|---|---|---|
| `src/domain/stats.ts` | Hàm thuần tính thống kê | `computeStats(bills, months)`: tổng, theo tháng (tháng trống = 0), đã trả và đã tiêu từng người, người trả nhiều nhất; `addMonths`, `monthsBetween`, `isMonth` làm bằng số nguyên | "Vì sao thanh toán không vào chi tiêu?" Hàm không nhận thanh toán. "Sao không dùng Date?" Tháng cắt từ chuỗi ngày, không lệch múi giờ |
| `src/schemas/stats.ts` | Kiểm `?from=&to=` | zod `.strict()`, `YYYY-MM`, `from <= to`, tối đa 24 tháng, mặc định 6 tháng gần nhất | "Chặn 24 tháng để làm gì?" Tránh yêu cầu quét cả thập kỷ |
| `src/server/services/stats.service.ts` | `getGroupStats`, `getMySummary` | Kiểm thành viên trước; bill lọc `deletedAt: null` và theo khoảng ngày; `topDebtor` từ `groupNet`; trang chủ chỉ tính nhóm còn ở | "`topDebtor` có theo tháng không?" Không, là nợ hiện tại |
| `src/app/api/groups/[groupId]/stats/route.ts`, `src/app/api/me/summary/route.ts` | Hai endpoint GET | Gọi service, trả JSON | |
| `src/components/ui/chart.tsx` | Khung biểu đồ shadcn | `ChartContainer`, `ChartTooltip` bọc Recharts | "Sao dùng Recharts?" Đã duyệt trong kiến trúc; hỗ trợ React 19 |
| `src/components/stats/monthly-chart.tsx` | Cột chi tiêu theo tháng | Một màu, cột tối đa 24px, đầu bo 4px, tooltip hiện số đầy đủ | |
| `src/components/stats/monthly-chart-lazy.tsx` | Nạp biểu đồ sau khi trang hiện | `next/dynamic`, `ssr: false`, giữ chiều cao khung | "Sao không SSR?" Recharts đo kích thước bằng trình duyệt |
| `src/components/stats/stats-chart.tsx` | Biểu đồ kèm bảng `sr-only` | `<figure>`, `role="img"`, bảng dữ liệu render ở server | "Người khiếm thị đọc thế nào?" Bằng bảng ẩn |
| `src/app/groups/[groupId]/stats/page.tsx` | Trang `/groups/:gid/stats` | Bộ lọc tháng bằng form GET (chạy cả khi chưa có JS), xem nhanh 3, 6, 12 tháng, tổng, nổi bật, bảng theo thành viên | |
| `src/app/page.tsx` (sửa) | Trang chủ đầy đủ | Mỗi nhóm có "bạn đã tiêu" và số dư; khoản nợ nổi bật có [Trả] và [Nhắc]; 10 bill mới nhất | |
| `src/lib/dates.ts` (sửa) | Thêm `formatMonth` | `2027-01` thành `01-2027` | |
| `tests/domain/stats.test.ts`, `tests/schemas/stats.test.ts`, `tests/server/stats.service.test.ts` | Test | Ví dụ tính tay, ranh giới tháng (31-10 và 01-11, 30-11 và 01-12), bill đã xóa, người ngoài nhóm 404, người đã rời, `topDebtor` không đổi theo tháng | |

**Kiểm bằng trình duyệt thật:** Playwright 30 kiểm tra đạt ở 360, 768, 1280px: biểu đồ vẽ đủ cột, không tràn ngang, bảng ẩn đủ 6 tháng, khoảng sai rơi về mặc định có thông báo, khoảng trống có lời nhắn, bộ lọc đổi URL.

---

## C8. Trang lỗi và file `.http` cho tài khoản (M8)

| File | Vai trò | Nguồn gốc | Bên trong | Vì sao | Câu có thể bị hỏi |
|---|---|---|---|---|---|
| `src/app/not-found.tsx` | Trang 404 chung (URL không khớp route nào, hoặc trang gọi `notFound()`) | Tự viết, theo `node_modules/next/dist/docs/app/api-reference/file-conventions/not-found.md`; kiểu dáng dùng chung `MessageScreen` (C9) | Component server thuần: tiêu đề, một câu giải thích, nút "Về trang chủ" | **Không đọc cookie hay phiên**, nên người xem không phải thành viên và người xem nhóm không tồn tại nhận đúng một trang giống hệt nhau (không lộ nhóm có tồn tại). Lời nhắn nhắc cả "không có quyền" | "Vì sao HTTP status của trang nhóm người ngoài là 200?" Xem `business-logic.md` 3C.6b: Next đã bắt đầu stream trước khi `notFound()` chạy. API cùng trường hợp trả 404 thật |
| `src/app/error.tsx` | Hàng rào lỗi runtime cho mọi trang | Tự viết, theo `.../file-conventions/error.md` | Client component. Next 16.5 truyền `{ error, retry }` (bản cũ là `reset`). Nút "Thử lại" gọi `retry()`; chỉ hiện `error.digest` | **Không hiện `error.message`**: lỗi có thể chứa chi tiết nội bộ. Đã thử ném lỗi có chữ `SECRET-INTERNAL-DETAIL` và kiểm chữ đó không lên màn hình | "Mã lỗi để làm gì?" Đối chiếu với dòng log của server |
| `src/app/global-error.tsx` | Lưới an toàn cuối: lỗi ở chính layout gốc | Tự viết, theo mục "Global Error" trong `error.md` | Tự có `<html>` và `<body>` (bắt buộc, vì nó thay layout gốc), import `globals.css`, dùng `<a>` thường thay `next/link` | Khi layout gốc hỏng thì bộ định tuyến có thể cũng hỏng. Đã thử bằng cách tạm ném lỗi trong layout gốc: trang hiện đúng và nút "Thử lại" dựng lại được app | "Khác `error.tsx` chỗ nào?" `error.tsx` nằm DƯỚI layout gốc nên không bắt được lỗi của nó |
| `http/auth.http` | Gọi thử API tài khoản trong VS Code | Tự viết, cùng khuôn với `groups.http` | 9 mục: đăng ký, đăng nhập, `GET /auth/me`, `PATCH /me`, đổi mật khẩu, đăng xuất, và 3 ca lỗi (thiếu Origin, sai Content-Type, trường lạ). Đã chạy thử từng mục bằng curl, đúng mã trạng thái | Hoàn tất yêu cầu "file `.http` cho mọi endpoint" của M8.2 | "Vì sao mọi request có body đều phải kèm Content-Type?" Từ M8.2 `parseJson` trả 415 nếu thiếu |

---

## C9. Giao diện 3D và sửa lỗi form (2027-01-02)

Tất cả file trong mục này là *tự viết*.

### `src/components/book/book.tsx`
- **Vai trò:** cuốn vở 3D, dùng ở trang chủ, trang đăng nhập và trang 404.
- **Bên trong:** `Book` ghép 5 mặt: bìa sau, hai cạnh giấy, trang trong, bìa trước. `coverOf` băm id nhóm ra một trong 4 màu bìa (không có đỏ, vì đỏ nghĩa là nợ), nên màu không đổi khi vào hoặc rời nhóm khác.
- **Vì sao:** dựng bằng CSS `preserve-3d` nên không cần ảnh hay Three.js, và tên nhóm trên nhãn vẫn là chữ thật.
- **Nếu bị hỏi:** "3D ở đây hoạt động thế nào?" Mỗi mặt là một thẻ `span` được xoay và đẩy ra đúng vị trí bằng `rotateX/rotateY/translateZ`; `perspective` ở thẻ cha tạo phối cảnh. CSS nằm trong `globals.css`, phần "Cuốn vở 3D".

### `src/components/book/tilt.tsx`
- **Vai trò:** nghiêng cuốn vở theo chuột.
- **Bên trong:** ghi hai biến CSS `--tx`, `--ty` lên phần tử khi con trỏ di chuyển.
- **Vì sao:** không dùng `useState`, nên rê chuột không làm React vẽ lại. Màn cảm ứng thì bỏ qua.

### `src/components/reset-on-leave.tsx`
- **Vai trò:** bảo đảm form luôn mới mỗi lần mở trang.
- **Bên trong:** hàm dọn dẹp của `useLayoutEffect` đổi `key`, React dựng lại form bên trong.
- **Vì sao:** với Cache Components, Next giấu trang cũ chứ không gỡ, nên state còn nguyên. Trước khi sửa: lưu bill xong bấm "Thêm bill" thì form vẫn điền sẵn bill vừa lưu, dễ tạo bill trùng.
- **Nếu bị hỏi:** "Sao không xóa state ngay khi lưu xong?" Vì form sẽ nháy trắng trong lúc đang chuyển trang; và cách đó không xử lý được trường hợp bấm Hủy.

### `src/components/layout/page-top.tsx`, `page-skeleton.tsx`
- **Vai trò:** `PageTop` là dải mực xanh đầu trang (link quay về, tiêu đề, nút chính). `PageSkeleton` và `SheetSkeleton` hiện trong lúc chờ dữ liệu, thay cho trang trắng.

### `src/components/layout/message-screen.tsx`
- **Vai trò:** khung chung của ba trang báo tin ở C8: `not-found.tsx`, `error.tsx`, `global-error.tsx`.
- **Bên trong:** cuốn vở mở ra trang trống trên nền mực xanh, bên cạnh là tiêu đề, lời giải thích và các nút do từng trang truyền vào.
- **Vì sao:** không đọc cookie, không dùng `next/link` hay hook, nên dùng được cả khi layout gốc hỏng. `global-error.tsx` phải tự gán hai biến font, vì font do layout gốc nạp.

### `maskDmy` trong `src/lib/dates.ts`
- **Vai trò:** tự chèn dấu gạch khi gõ ngày, `02012027` thành `02-01-2027`.
- **Vì sao:** ô ngày mở bàn phím số, nhiều điện thoại không có dấu `-` trên bàn phím đó. Có test trong `tests/lib/dates.test.ts`.

### `BlockBar` trong `src/components/stats/monthly-chart.tsx`
- **Vai trò:** vẽ cột biểu đồ hình hộp. Đỉnh của cả khối (mép trên của mặt trên) nằm đúng ở giá trị trên trục. Mặt trước thấp hơn một đoạn `d = min(DEPTH, height/2)` để chừa chỗ cho mặt trên, mặt bên lấn sang phải thêm `d` theo chiều ngang. Trước 2027-01-02 mặt trước cao đúng bằng giá trị nên đường viền ngoài cao hơn giá trị 8px; đã sửa. Ví dụ: cột 100px, `d = 8` → mặt trên chiếm 8px đầu, mặt trước 92px, tổng vẫn 100px. Cột 10px → `d = 5` (không để mặt trước âm).

### Các mối ghép trong `globals.css` và `button.tsx` (sau rà soát 2027-01-02)
- **`.sheet` và `sheet-bleed`:** `.sheet` đặt hai biến `--sheet-px`, `--sheet-py`; `sheet-bleed` dùng chính hai biến đó để tràn sát mép tờ giấy (danh sách sổ nợ). Trước đây hai chỗ cùng ghi số 16/32 bằng tay, sửa một chỗ là lệch.
- **`LONG_NAME` ở `app/page.tsx` (tên nhóm dài, 2027-01-02):** nhãn trên bìa cắt ở 2 dòng (`line-clamp-2`), bìa cố định tỉ lệ 3:4 nên không dài thêm được. Tên nhóm dài hơn 20 ký tự thì ghi đủ tên ngay dưới cuốn vở (`aria-hidden`, vì trình đọc màn hình đã đọc tên đủ ở nhãn bìa; `line-clamp` chỉ cắt về mặt hình). Ngưỡng 20 đo bằng Playwright ở 360 và 1280px với 10 tên thật: mọi tên ≤ 20 ký tự vừa bìa, từ 21 ký tự có thể bị cắt tùy chỗ ngắt từ ("Chuyến đi Vũng Tàu hè", 21 ký tự, bị cắt ở 360px nhưng không ở 1280px). Tên dài nhất được phép là 60 ký tự (`groupNameField`). Câu có thể bị hỏi: "sao không cắt tên ở server?", vì tên là dữ liệu, cắt ở đó mất thông tin; cắt chỉ là chuyện hiển thị nên nằm ở CSS.
- **`--rise` ở `app/page.tsx`:** độ cuốn vở đầu tiên chồm lên dải xanh. Khoảng đệm trong dải và `margin-top` âm của danh sách đều tính từ biến này.
- **`PRESS` ở `button.tsx`:** chỉ nút có cạnh dưới 3px (default, outline, destructive, paper) mới lún khi bấm; `ghost`, `secondary`, `link` phẳng nên không nhúc nhích. Cỡ `sm` là 44px, `lg` 48px để không nhỏ hơn cỡ mặc định.
- **Màu bìa** nằm trong `coverOf`: băm id nhóm, không có đỏ. **Token mới** (`--muc-hover`, `--muc-nhat`, `--do-dam`, `--do-hover`, `--mep-*`) thay cho mã màu viết tay.
- **Thứ tự Tab trang nhóm:** hai link "Lịch sử", "Thống kê" đứng trước thanh hành động trong DOM, vì trên điện thoại thanh này ghim ở đáy.
- **Hiệu ứng `:hover` của cuốn vở** nằm trong `@media (hover: hover)`.

---

## D. `tests/`

Test của `domain/` (71 test, thêm ở M1; cả dự án có 193 test) được mô tả ở **mục C2**, ngay dưới các file domain tương ứng. **Lưu ý:** từ M4, `npm test` cần Postgres đang chạy (`npm run db:up`) vì `tests/server/bill.service.test.ts` ghi vào DB thật. Test của xác thực (rate-limit, mật khẩu, schema, safe-next) nằm ở **mục C3**. Ở đây chỉ còn test của `http.ts`.

### `tests/server/http.test.ts`
- **Vai trò:** 13 test tự động cho `http.ts` (11 ở M0, thêm 2 ở M2). **Đây là bằng chứng kiểm thử để đưa vào báo cáo.**
- **Bên trong** (chạy `npm test`):

  | Test (dòng) | Chứng minh |
  |---|---|
  | 12 | GET không cần Origin (đọc dữ liệu không đổi trạng thái) |
  | 16 | POST cùng origin được cho qua |
  | 21 (4 trường hợp) | POST **khác origin, thiếu Origin, Origin hỏng, giả x-forwarded-host** → đều bị 403 |
  | 32 | `AppError` ra đúng status 422 và đúng định dạng JSON |
  | 43 | Lỗi lạ chứa `password=secret` → trả 500 nhưng **không lộ** chữ "secret" |
  | 82 | Body không phải JSON → 400 |
  | 86 | Sai schema hoặc có trường lạ → 400 kèm `fields` |
  | 94 | Dữ liệu hợp lệ thì đi qua nguyên vẹn |
  | 55, 65 | *(M2)* Lỗi điều khiển luồng của Next được ném lại; lỗi có `digest` lạ vẫn là 500 |

### `tests/empty.ts`
- **Vai trò:** file rỗng, thay chỗ gói `server-only` khi chạy test (xem `vitest.config.mts`).

---

## E. `docs/` và `design/`: tài liệu, dùng cho báo cáo

| File | Nội dung | Dùng cho chương báo cáo |
|---|---|---|
| `docs/requirements.md` | SRS: mục tiêu, vai trò, yêu cầu chức năng (FR), luật nghiệp vụ (BR1–BR13), yêu cầu phi chức năng, phạm vi, câu hỏi đã chốt Q0–Q10 | Phân tích yêu cầu |
| `docs/architecture.md` | Kiến trúc phân tầng, công nghệ và lý do chọn, phân quyền, nhất quán dữ liệu, bảo mật, cấu trúc thư mục, quyết định, rủi ro | Thiết kế hệ thống |
| `docs/database-design.md` | ERD, schema, ràng buộc, index, truy vấn số dư, kịch bản dữ liệu mẫu | Thiết kế CSDL |
| `docs/api-specification.md` | Toàn bộ endpoint REST, mã lỗi, thuật toán chia tiền và tối giản nợ | Thiết kế API, giải thuật |
| `docs/design-system.md` | Hướng hình ảnh "vở ô li", màu, chữ, lưới, wireframe, route, component | Thiết kế giao diện |
| `docs/development-roadmap.md` | Module, task, tiêu chí nghiệm thu, lịch 3 tuần, tiến độ | Kế hoạch thực hiện |
| `docs/code-walkthrough.md` | Tài liệu này | Ôn bảo vệ |
| `docs/business-logic.md` | Luật nghiệp vụ, code cốt lõi của từng file (trích nguyên văn), ví dụ tính tay | Ôn bảo vệ |
| `design/specimen.html` + 3 ảnh `specimen-*.png` | Bản mẫu tĩnh màn sổ nợ đã duyệt, kèm ảnh chụp desktop và mobile | Minh họa thiết kế |
| `design/ref/dribbble/` | Ảnh shot "Spliteroo" (Anik Deb) | Nguồn tham khảo, **chỉ để xem**, không chép |
| `design/ref/21st/` | 2 component tham khảo từ 21st.dev (giấy phép MIT) và README ghi rõ giữ gì, bỏ gì | Nguồn tham khảo. **Không import vào app**, sẽ tự viết lại cho đúng VND số nguyên |
| `design/archive/_old-erd-draft.md` | Bản nháp ERD đầu tiên (đã bị thay thế) | Cho thấy thiết kế được cải tiến: bỏ BillComment, đổi Decimal sang Int… |

### Chi tiết từng file trong `design/`
| File | Là gì | Ghi chú khi bị hỏi |
|---|---|---|
| `design/specimen.html` | Trang HTML tĩnh dựng màn sổ nợ bằng đúng token đã chốt | Dùng để **duyệt giao diện trước khi code**. Mở thẳng bằng trình duyệt là xem được |
| `design/specimen-desktop.png` | Ảnh chụp specimen ở khổ máy tính | Chụp bằng Playwright, dùng làm mốc so sánh khi code thật |
| `design/specimen-mobile.png` | Ảnh chụp specimen ở khổ điện thoại (toàn trang) | Như trên, khổ 390px |
| `design/specimen-mobile-fold.png` | Ảnh chụp phần nhìn thấy ngay khi mở trên điện thoại | Kiểm tra câu hỏi chính "mình nợ ai, bao nhiêu" có nằm trong màn hình đầu tiên không |
| `design/ref/dribbble/shot.jpg` | Ảnh shot "Spliteroo" tải từ Dribbble | Chỉ để **tham khảo bố cục**. Không chép màu, chữ hay hình |
| `design/ref/dribbble/page.png` | Ảnh chụp trang Dribbble chứa shot đó | Lưu nguồn gốc (tác giả, đường dẫn) để ghi trích dẫn trong báo cáo |
| `design/ref/21st/expense-splitter/expense-splitter.tsx` | Component "Expense Splitter" (MIT) lưu nguyên văn | Ý tưởng chia theo món được giữ lại. **Không import**: bản gốc tính bằng số thực nên sai với VND |
| `design/ref/21st/money-input/money-input.tsx`, `demo.tsx` | Component nhập tiền (MIT) và file demo | Thiếu file CSS đi kèm nên không chạy được. Sẽ tự viết `VndInput` (M4.2) |

---

## E2. `report/`: báo cáo PDF (M9.1)
Không thuộc app; loại khỏi `tsc` và `eslint` (`tsconfig.json`, `eslint.config.mjs`).

| Đường dẫn | Vai trò |
|---|---|
| `report/content/NN-*.html` | Nội dung 12 chương, đọc theo thứ tự tên tệp. Có hai macro: `{{svg:tên}}` chèn sơ đồ từ `assets/diagrams`, `{{code:đường/dẫn:a-b}}` chèn nguyên văn dòng a đến b của một tệp mã (để đoạn code trong báo cáo luôn khớp code thật) |
| `report/content/style.css`, `cover.html` | Giao diện theo mẫu slide của trường (navy, đỏ, Noto Sans) và trang bìa |
| `report/build/build_report.py` | Ghép nội dung, render A4 bằng Playwright, render hai lượt để điền số trang vào mục lục, thay trang bìa bằng bản không đầu chân trang, gắn bookmark bằng PyMuPDF |
| `report/build/gen_svg.py`, `diagrams.py` | Sinh sơ đồ use case, kiến trúc, ERD, luồng thanh toán (SVG viết tay) và sơ đồ tuần tự (Mermaid) |
| `report/build/shots.py`, `examples.ts` | Chụp ảnh màn hình thật; chạy các hàm domain để lấy số liệu ví dụ |
| `report/assets/` | Phông, logo, ảnh chụp, sơ đồ. Logo và ảnh bìa cắt từ mẫu của trường |

Câu có thể bị hỏi: "Số liệu trong báo cáo lấy ở đâu?" Từ code và kết quả chạy thật (đếm endpoint, ràng buộc, test), không chép từ tài liệu thiết kế. PDF chứa họ tên và MSSV nên không đưa lên dịch vụ ngoài.

## F. Thư mục chưa có file

| Thư mục | Sẽ chứa | Task |
|---|---|---|
| `http/` | File `.http` để gọi thử từng API trong VS Code (nhớ thêm header `Origin`). Hiện có `groups.http` (M3: nhóm, mã mời), `payments.http` (M5: thanh toán, sổ nợ, rời nhóm) và `bills.http` (M4: tạo bill ba kiểu chia, sửa có version, xóa), `stats.http` (M6: thống kê, tóm tắt trang chủ); `auth.http` (M2, M8.2: đăng ký, đăng nhập, đăng xuất, hồ sơ, đổi mật khẩu, kèm ca lỗi Origin, Content-Type, trường lạ). Từ M8.2 mọi endpoint đều có ví dụ | M3 đến M8 |
| `public/` | File tĩnh (icon, ảnh) | M8 |
| `storage/uploads/` | Ảnh do người dùng upload (không có trong git). Ảnh hóa đơn nằm ở `receipts/<uuid>.webp`; avatar (M6) sẽ thêm thư mục riêng | M4.4 |

---

## G. Câu hỏi khó hay gặp

1. **Vì sao tiền dùng `Int` mà không dùng float?**
   Float lưu số nhị phân gần đúng, nên `0.1 + 0.2 = 0.30000000000000004`. Cộng dồn nhiều bill sẽ lệch vài đồng. VND không có xu, nên lưu số nguyên đồng là chính xác tuyệt đối. Phần trăm cũng lưu số nguyên: 33,33% = 3333 basis point.

2. **Chia 100.000 cho 3 người thì sao?**
   Mỗi người 33.333, dư 1 đồng. Đồng dư được cộng cho **người trả trước** (nếu người đó có tham gia), sau đó tới những người khác theo thứ tự cố định. Kết quả: 33.334 / 33.333 / 33.333, tổng đúng 100.000. Người nợ không phải gánh phần làm tròn (luật BR10).

3. **Vì sao không lưu bảng nợ?** Xem mục B, `schema.prisma`: nợ được tính lại từ dữ liệu gốc nên không bao giờ lệch.

4. **Vì sao dùng route handler (REST API) mà không dùng server action?**
   - Đề yêu cầu "xây dựng backend", và REST API là phần backend **nhìn thấy và thử được** (bằng file `.http` hay Postman).
   - Ranh giới frontend/backend rõ ràng.
   - Dễ viết tài liệu API cho báo cáo.

5. **Session lưu trong DB khác JWT ở chỗ nào?**
   JWT tự chứa thông tin và hợp lệ tới khi hết hạn, nên đăng xuất xong token cũ **vẫn dùng được**. Session lưu trong DB thì đăng xuất là xóa dòng, phiên chết ngay. Đổi mật khẩu cũng xóa được mọi phiên khác. DB chỉ lưu sha256 của token.

6. **CSRF là gì, app chặn thế nào?** Xem mục C, `http.ts`.

7. **Vì sao người ngoài nhóm nhận 404?** Xem mục C, `errors.ts`.

8. **Vì sao kiểm ràng buộc ở cả app lẫn DB?** Xem mục B, `migration.sql`: phòng thủ nhiều lớp.

9. **Docker dùng để làm gì?** Xem mục A, `docker-compose.yml`.

10. **`cacheComponents` là gì?** Chế độ mặc định của Next 16.5: dữ liệu mặc định được đọc mới mỗi request. Muốn cache thì phải tự đánh dấu `use cache`. Dự án **không** cache dữ liệu người dùng, nên số dư luôn đúng ngay sau khi ghi.

11. **Vì sao Prisma 6 mà không phải Prisma 7?** Prisma 7 đổi cách cấu hình và kết nối. Với hạn 3 tuần, bản 6 ổn định và nhiều tài liệu hơn, nên ít rủi ro hơn. Phiên bản được ghim chính xác 6.19.3.

12. **Hai người cùng thêm bill một lúc thì số dư có sai không?** Không. Mọi thao tác ghi làm thay đổi số dư chạy trong **transaction**, và đầu tiên khóa dòng của nhóm (`SELECT … FOR UPDATE`). Hai thao tác trên cùng nhóm vì thế chạy lần lượt (từ M4).
