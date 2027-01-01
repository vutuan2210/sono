# Tài liệu thiết kế kiến trúc

Phiên bản 0.1, ngày 2026-12-14, trạng thái **đã duyệt**.
Tài liệu được tổng hợp từ 5 bản review chuyên môn: kiến trúc, frontend, backend, CSDL và bảo mật. Những chỗ các bản review mâu thuẫn nhau đã được quyết ở mục 9.

## 1. Bối cảnh và ràng buộc
- Một người làm, thời gian khoảng 3 tuần (hạn khoảng 2027-01-04). Chạy local, PostgreSQL trong Docker.
- Đề bài yêu cầu bốn điểm sẽ được chấm:
  - "Xây dựng backend xử lý nghiệp vụ"
  - "xác thực và phân quyền cơ bản"
  - "bảo đảm tính nhất quán khi cập nhật bill và thanh toán"
  - "thiết kế CSDL phù hợp"
- Kiến trúc dưới đây cố ý làm cho cả bốn điểm này **nhìn thấy được** trong code và trong báo cáo.

## 2. Công nghệ
| Lớp | Lựa chọn | Lý do |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript**. Ghim đúng phiên bản `create-next-app` cài về | Một repo chứa cả UI lẫn API, phù hợp với một người làm |
| UI | Tailwind CSS + **shadcn/ui**, token "vở ô li" | Xem `design-system.md` |
| Form, validate | react-hook-form + **zod**, schema dùng chung cho client và server | Validate một lần, dùng hai nơi |
| ORM, DB | **Prisma 6** (ghim bản này) + **PostgreSQL 16** trong Docker Compose | Prisma 7 đổi cách cấu hình, tốn thêm thời gian |
| Auth | **Tự viết session lưu trong DB** (bảng Session), băm mật khẩu bằng **bcryptjs** | Xem mục 5 |
| Ảnh | Lưu ở `storage/uploads/` (nằm ngoài `public/`). Xử lý bằng **sharp** | Re-encode ảnh, xóa EXIF |
| Biểu đồ | shadcn chart (Recharts), nạp bằng `next/dynamic` | |
| Toast | sonner | |
| Test | **Vitest** | Unit test phần `domain/` và vài test service |

## 3. Kiến trúc phân tầng
```
Trình duyệt
   │  fetch JSON (ghi)                    │  HTML/RSC (đọc)
   ▼                                      ▼
Route Handlers  /api/*               Server Components (app/)
(parse zod, assertSameOrigin,        (gọi thẳng service, không fetch /api)
 đổi AppError thành HTTP)                 │
   └──────────────┬───────────────────────┘
                  ▼
        Services  (src/server/services)
        - kiểm quyền ở dòng đầu (access.ts)
        - nghiệp vụ, transaction, lockGroup
                  │ gọi
        ┌─────────┴─────────┐
        ▼                   ▼
  domain/ (thuần)      Prisma + queries/  →  PostgreSQL
  split, balance,      (tầng truy cập dữ liệu)
  settle, money
```
Quy ước:
1. **Mọi thao tác ghi đều đi qua `/api` route handler.** Không dùng server action. Như vậy chỉ có một đường ghi, validate và kiểm quyền viết một lần, và ranh giới backend vẽ được rõ trong báo cáo.
2. **Đọc dữ liệu:** server component gọi service trực tiếp, nên không tốn thêm một vòng HTTP. Các GET `/api` vẫn có cho tài nguyên chính, dùng để demo bằng file `.http`.
3. **Sau khi ghi:** client gọi `router.refresh()`. App bật `cacheComponents` (mặc định của Next 16.5): dữ liệu **mặc định là động**, nên không cần (và không được) đặt `force-dynamic`. **Không bao giờ dùng `use cache` cho dữ liệu theo người dùng** (số dư, bill, nhóm). Phần đọc cookie/DB được bọc trong `<Suspense>`. Lưu ý: khi chuyển trang, route cũ được giữ trong `<Activity hidden>`, nên form phải tự reset sau khi gửi.
4. **Kiểm quyền nằm trong service, không nằm trong middleware.** Middleware (Next 16 gọi là `proxy.ts`, cần kiểm lại theo bản cài) chỉ chuyển người chưa đăng nhập về trang login. Nó không gọi Prisma và không phải lớp bảo mật.
5. **Không làm repository riêng cho từng model.** Service gọi Prisma trực tiếp và nhận tham số `db: PrismaClient | TransactionClient` để chạy được trong transaction.
6. **Service trả DTO thuần:** ngày ở dạng chuỗi ISO, tiền là số nguyên. Không trả object của Prisma ra ngoài.

## 4. Các module
| Module | Service | Thuần (`domain/`) |
|---|---|---|
| Xác thực | `auth.service`: register, login, logout, getSession, changePassword | — |
| Người dùng | `user.service`: hồ sơ (avatar đã cắt, chưa xây) | — |
| Nhóm | `group.service`: tạo, đổi tên, mã mời, join, danh sách thành viên, xóa thành viên, rời nhóm, chuyển quyền trưởng nhóm | — |
| Bill | `bill.service`: list, get, create, update, softDelete, đính kèm ảnh hóa đơn | `split.ts`: `splitEqual`, `splitExact`, `splitPercent`, `itemsToExact` |
| Thanh toán | `payment.service`: list, create, update, softDelete | — |
| Sổ nợ | `ledger.service`: getGroupBalances, getHomeSummary | `balance.ts`: `computeNet`. `settle.ts`: `pairwiseForBill`, `pairwiseDebts`, `simplifyDebts` (tham lam) |
| Thống kê | `stats.service`: theo tháng, theo thành viên, top | — |
| Upload | `upload.service`: kiểm tra magic bytes, sharp, lưu và đọc file | — |
| Dùng chung | `access.ts`: `getCurrentUser`, `requireMember`, `requireOwner`, `requireBillEditor`, `requirePaymentEditor`, `lockGroup`. `errors.ts`: `AppError` | `money.ts` |

## 5. Xác thực và phân quyền
- **Session:** token ngẫu nhiên 32 byte. Cookie `sid` mang token gốc, bảng `Session` chỉ lưu sha256 của token.
  - Cookie: `httpOnly`, `SameSite=Lax`, `path=/`, hạn 7 ngày. Cờ `Secure` bật/tắt theo biến môi trường, để vẫn demo được trên điện thoại qua `http://192.168.x.x`.
  - Mỗi lần đăng nhập tạo session mới, chống session fixation.
  - Đăng xuất thì xóa dòng session. Đổi mật khẩu thì xóa mọi session khác.
- **Vì sao không dùng Auth.js Credentials:** provider này bắt buộc dùng JWT, nên đăng xuất không thu hồi được phiên. Nó cũng không có sẵn đăng ký hay đổi mật khẩu.
- **Phương án dự phòng:** nếu phần auth tốn quá 1 ngày thì chuyển sang iron-session.
- **Mật khẩu:** bcryptjs với cost 12, độ dài 8–72 ký tự. Email được trim và chuyển chữ thường.
- **Chống đoán mật khẩu:** tối đa 5 lần sai mỗi 15 phút cho mỗi **email**, đếm trong bộ nhớ. Lần sai thứ 5 trả 429, và trong lúc bị khóa thì đúng mật khẩu cũng bị 429. (Không đếm theo IP: app chạy local không có proxy đáng tin, `X-Forwarded-For` do client tự gửi nên giả được. Đổi lại, người biết email của bạn có thể cố ý khóa đăng nhập của bạn 15 phút. Xem `business-logic.md` mục 3B.4.) Thông báo lỗi chung là "Email hoặc mật khẩu không đúng".
- **Phân quyền:**
  - Mỗi hàm service gọi helper trong `access.ts` ngay ở dòng đầu.
  - Bill và payment được tải theo id kèm điều kiện `deletedAt: null`, và **`groupId` lấy từ chính bản ghi**, không lấy từ URL.
  - Người không phải thành viên nhận **404** chứ không phải 403, để không lộ việc nhóm có tồn tại.
- **Bảng quyền:**

| Hành động | Ai được làm |
|---|---|
| Xem dữ liệu nhóm | Thành viên đang ở nhóm |
| Tạo bill | Thành viên |
| Sửa hoặc xóa bill | Người tạo bill hoặc trưởng nhóm |
| Tạo thanh toán | Người trả, người nhận, hoặc trưởng nhóm (Q8) |
| Sửa thanh toán | Người tạo khoản đó hoặc trưởng nhóm |
| Xóa thanh toán | Người tạo, trưởng nhóm, hoặc **người nhận** |
| Đổi tên nhóm, đổi mã mời, xóa thành viên, chuyển quyền | Trưởng nhóm |
| Rời nhóm | Thành viên có số dư = 0. Trưởng nhóm phải chuyển quyền trước |

## 6. Nhất quán dữ liệu
- **Transaction:** mọi thao tác ghi làm thay đổi số dư đều chạy trong `prisma.$transaction(async tx => …)`. Bước đầu tiên là `lockGroup(tx, groupId)`, tức `SELECT … FOR UPDATE` trên dòng Group. Lệnh này xếp hàng các thao tác ghi trên cùng một nhóm, nên không cần mức cô lập Serializable.
- **Tạo hoặc sửa bill** theo thứ tự:
  1. Kiểm thành viên.
  2. `domain` tính các phần chia.
  3. Kiểm tổng các phần = tổng bill.
  4. Ghi bill. Khi sửa, dùng `updateMany` kèm điều kiện `version`; không khớp dòng nào thì trả 409.
  5. `deleteMany` các share cũ, rồi `createMany` share mới.
- **Rời nhóm, xóa thành viên, chuyển quyền:** khóa nhóm → tính số dư → số dư bằng 0 mới ghi. Nhờ khóa, không có bill nào chen vào được giữa lúc kiểm và lúc ghi.
- **Bill hoặc payment có dính thành viên đã rời nhóm:** chỉ được sửa tên, mô tả, ngày và ảnh. Không được đổi số tiền hay xóa (409 `BILL_LOCKED_INACTIVE_MEMBER`). Nếu cho phép, số dư của người đã rời sẽ khác 0.
- **CSDL:** có các ràng buộc CHECK và partial unique index, chi tiết ở `database-design.md` §4.

## 7. Bảo mật
Các mục kiểm tra bảo mật được gắn vào tiêu chí nghiệm thu của từng task trong `development-roadmap.md`. Cột cuối là kết quả rà soát ở M8.2 (2027-01-02): trạng thái và bằng chứng (file hoặc test).
| Rủi ro | Biện pháp | Trạng thái và bằng chứng (M8.2) |
|---|---|---|
| IDOR | Kiểm quyền tập trung trong `access.ts`, `groupId` lấy từ bản ghi, không có quyền thì trả 404 | **Đạt.** `requireMember` gọi ở dòng đầu mọi service; người ngoài nhóm nhận 404 ở cả API và trang (test trong `bill.service`, `payment.service`, `stats.service`, `membership.service`). Trang nhóm của người ngoài hiện UI 404 nhưng HTTP 200: xem `business-logic.md` 3C.6b |
| Mass assignment | zod `.strict()`. `createdById` chỉ lấy từ session. Dựng object `data` từng trường một | **Đạt.** Đã duyệt từng `.object(` trong `src/schemas/` (kể cả viết nhiều dòng như trong `auth.ts`): tất cả đều kết thúc bằng `.strict()`, gồm cả schema query (`listBillsQuery`, `statsQuery`, query thanh toán); `tests/schemas/*` kiểm trường lạ bị từ chối. Đã thử `role: "OWNER"` khi đăng ký → 400 (`http/auth.http` mục 9) |
| CSRF | Cookie `SameSite=Lax`. `assertSameOrigin(req)` cho mọi POST, PATCH, PUT, DELETE. Bắt buộc JSON content-type, trừ upload | **Đạt** (sửa ở M8.2). `handler()` bọc cả 34 endpoint và kiểm Origin (`tests/server/http.test.ts`). **Lỗ hổng tìm thấy và đã vá:** trước M8.2 `parseJson` không kiểm Content-Type; nay sai hoặc thiếu thì 415 `UNSUPPORTED_TYPE` (4 test mới) |
| Upload | Tối đa 5 MB. Kiểm magic bytes (chỉ nhận jpeg, png, webp; không nhận SVG). sharp re-encode sang webp và xóa EXIF. Tên file là UUID. Trả file qua `GET /api/bills/:bid/receipt` (có kiểm quyền và kiểm tra path traversal). **Avatar đã cắt**, nên `GET /api/users/:uid/avatar` **chưa xây** | **Đạt cho ảnh hóa đơn.** `parseUpload` đọc từng mảnh và dừng khi quá 5 MB; `image.ts` kiểm magic bytes; `tests/server/image.test.ts`, `receipt.service.test.ts`. Avatar: không có endpoint nên không có bề mặt tấn công |
| Mã mời | 10 ký tự, khoảng 50 bit. Trưởng nhóm tạo lại được. GET `/join/[code]` chỉ hiển thị, bấm xác nhận mới POST. Có rate limit | **Đạt.** 36^10 ≈ 51,7 bit (`invite-code.ts`). Giới hạn 10 lần đoán trượt/15 phút/người dùng, dùng chung cho cả GET xem trước lẫn POST vào nhóm (`findGroupByInviteCode`), nên POST không thành đường vòng để dò mã. `tests/server/rate-limit.test.ts`, `invite-code.test.ts` |
| Tràn số, số âm | zod `.int().positive().max(1e9)` và CHECK trong DB | **Đạt.** `moneyField` max 1.000.000.000 (`schemas/bill.ts`), `MAX_AMOUNT` trong `domain/money.ts`, 8 ràng buộc CHECK trong migration `init` (`business-logic.md` mục 5) |
| XSS | React tự escape. Cấm `dangerouslySetInnerHTML`. Giới hạn độ dài chuỗi | **Đạt, có một ngoại lệ được ghi rõ.** Chỉ còn một chỗ dùng `dangerouslySetInnerHTML`: `components/ui/chart.tsx` (file shadcn sinh ra) để viết thẻ `<style>` đặt biến màu của biểu đồ. Dữ liệu vào là `config` viết cứng trong `monthly-chart.tsx` (tên khóa và mã màu) và id từ `useId()`; **không có dữ liệu người dùng nào đi vào đó**. Chuỗi do người dùng nhập (tên bill, tên nhóm, ghi chú) luôn được React escape. Chuỗi nhập tự do (tên, ghi chú, email, id) đều có `.max()`; mật khẩu bị chặn bằng 72 byte; chuỗi có định dạng cố định (ngày, tháng) chỉ được qua khi khớp đúng mẫu nghiêm ngặt (`isValidYmd`, `isMonth`), nên độ dài bị chặn theo mẫu chứ không cần `.max()` |
| Cấu hình | Có `.env.example`. Postgres chỉ bind `127.0.0.1`. Thêm security header (`nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`), tắt `poweredByHeader` | **Đạt.** `next.config.ts` (4 header, `poweredByHeader: false`), `docker-compose.yml` bind `127.0.0.1`, `.env.example` có mặt, `.env` và `storage/` nằm trong `.gitignore` |
| Lộ lỗi nội bộ | (thêm ở M8.2) Lỗi không lường trước không lộ chi tiết | **Đạt.** `errorResponse` chỉ trả câu chung; `error.tsx` không hiện `error.message` (đã thử ném lỗi có chữ bí mật và kiểm không lên màn hình) |

## 8. Cấu trúc thư mục (gốc repo `D:\project1\de3`)
```
de3/                           # gốc repo git = gốc app Next.js
├─ README.md  CLAUDE.md  AGENTS.md(do Next sinh)
├─ docs/                       # tài liệu chính thức (SRS, kiến trúc, DB, API, design system, roadmap)
├─ design/                     # specimen.html, ảnh tham khảo, code 21st tham khảo (bị loại khỏi tsc/eslint/tailwind)
├─ docker-compose.yml          # postgres:16, bind 127.0.0.1, project name cố định `sono-no-nhom`
├─ .env.example  package.json  next.config.ts  vitest.config.mts  components.json  tsconfig.json  eslint.config.mjs
├─ prisma/  schema.prisma  migrations/  seed.ts
├─ storage/uploads/            # .gitignore, NGOÀI public/
├─ http/                       # auth.http groups.http bills.http payments.http (demo API)
├─ src/
│  ├─ proxy.ts                 # Next 16: middleware đổi tên thành proxy, chỉ chuyển hướng
│  ├─ app/
│  │  ├─ (auth)/login  (auth)/register
│  │  ├─ (main)/page.tsx  profile/
│  │  │  └─ groups/[groupId]/  page.tsx  bills/[billId]/  payments/  stats/  members/
│  │  ├─ join/[code]/page.tsx
│  │  └─ api/  auth/{register,login,logout,me}  me/{,password}  (avatar: chưa xây)
│  │          groups/{,[groupId]/{,invite-code,members/[userId],leave,transfer-ownership,
│  │                  bills,payments,balances,stats}}  invites/[code]/{,join}
│  │          bills/[billId]/{,receipt}  payments/[paymentId]  (users/[userId]/avatar: chưa xây)
│  ├─ domain/      money.ts split.ts balance.ts settle.ts
│  ├─ server/      db.ts http.ts(handler wrapper)
│  │  ├─ auth/     session.ts password.ts rate-limit.ts
│  │  ├─ services/ access.ts errors.ts auth user group bill payment ledger stats upload
│  │  └─ queries/  ledger.ts stats.ts
│  ├─ schemas/     auth.ts group.ts bill.ts payment.ts   # zod dùng chung
│  ├─ components/  ui/ (shadcn) layout/ ledger/ bills/ payments/ groups/ stats/ forms/
│  └─ lib/         format-vnd.ts api-client.ts utils.ts
└─ tests/  domain/*.test.ts  server/*.test.ts  services/*.test.ts
```

## 9. Các quyết định khi tổng hợp review
| Chủ đề | Các phương án | Quyết định | Lý do |
|---|---|---|---|
| Đường ghi dữ liệu | Server action (Frontend) / REST route handler (Kiến trúc, Backend, Bảo mật) | **REST route handler** | Một đường ghi duy nhất, ranh giới backend rõ để trình bày. Upload ảnh lớn hơn 1 MB vẫn chạy được |
| Lưu ảnh | `public/uploads` (Backend) / `storage/` + route có kiểm quyền (Kiến trúc, Bảo mật) | **`storage/` + route có kiểm quyền** | Hóa đơn là dữ liệu riêng của nhóm. `next start` không phục vụ file được thêm vào `public/` sau khi build |
| Luồng upload | Upload trước rồi gửi url / endpoint gắn theo bill | **`POST /api/bills/:id/receipt`** sau khi tạo bill | Client không thể gắn file của người khác vào bill của mình |
| Chống ghi đè | `updatedAt` / `version` | **`version Int`** | Không bị lệch do mili-giây khi serialize thời gian |
| Thứ tự chia phần dư | userId / joinedAt / người trả trước | **Người trả trước (nếu có trong danh sách tham gia), sau đó userId tăng dần** | Người nợ không phải gánh phần làm tròn. Kết quả cố định giữa các lần tính |
| Phần 0 ₫ | Cho phép kèm cảnh báo / cấm | **Cấm** (CHECK amount > 0) | Chia đều yêu cầu T ≥ số người tham gia |
| Hiển thị "ai nợ ai" | Theo cặp / tham lam | **Tham lam** trên số dư ròng (Q7 đã chốt). Theo cặp chỉ dùng trong chi tiết bill | Không bao giờ có nợ vòng tròn |
| Lưu % | Decimal / basis point | **`percentBp Int`** | Decimal không serialize được |
| Băm mật khẩu | argon2 / bcrypt / bcryptjs | **bcryptjs** | Không cần build native trên Windows |

## 10. Rủi ro chính
| Rủi ro | Giảm thiểu |
|---|---|
| Làm tròn sai, vỡ BR2/BR3 | Viết `domain/` và test trong tuần 1. Service kiểm tổng trước khi ghi. Seed tự kiểm lại |
| Lộ dữ liệu giữa các nhóm | Dồn kiểm quyền vào `access.ts`, có test service cho người ngoài nhóm |
| Giao diện hiển thị số liệu cũ sau khi ghi | Quy ước `router.refresh()`, không dùng `use cache` cho dữ liệu người dùng, kiểm ngay ở lát chức năng đầu tiên |
| API của Next/Prisma thay đổi giữa các phiên bản | Ghim phiên bản. Đọc tài liệu đúng bản đã cài. Chạy `prisma validate` ngay ngày đầu |
| Phình phạm vi (giao diện ô li, animation, biểu đồ) | Làm theo lát dọc. Phần trang trí làm cuối. Tính năng mở rộng chỉ làm khi xong hết FR |
| `VndInput` trong Drawer trên iOS: con trỏ nhảy, bàn phím che | Test trên máy thật ngay khi làm form bill |
