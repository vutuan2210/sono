# Lộ trình phát triển

Phiên bản 0.1, ngày 2026-12-14, trạng thái **đã duyệt**.
- **Người làm:** 1 người (cùng Claude). Mỗi tuần khoảng 5–6 ngày làm việc.
- **Hạn:** khoảng 2027-01-04.
- **Cách làm:** theo **lát dọc**. Mỗi module làm xong luôn cả domain, service, API, UI và test, rồi mới sang module tiếp theo.
- **Quy tắc chung:** việc trang trí (animation, nền ô li chi tiết) làm sau cùng. Các tính năng mở rộng (requirements §7) **chỉ được đem ra bàn khi đã xong M0–M9**.

## Định nghĩa "xong" (áp dụng cho mọi task)
- `tsc` không lỗi, lint sạch, mọi test Vitest đều pass.
- Nếu task có màn hình:
  - đã mở thật trên trình duyệt ở 3 khổ 390, 768 và 1280px, có chụp ảnh;
  - đã thử tương tác bằng Playwright (skill `webapp-testing`);
  - đã review theo `web-design-guidelines` và chạy `21st check`.
- Nếu task có API: đã chạy thử bằng file `.http`, gồm cả trường hợp người ngoài nhóm phải nhận 404.
- Tài liệu liên quan trong `docs/` đã được cập nhật nếu có gì thay đổi.

## Tiến độ
- 2026-12-14: kiến trúc và roadmap được duyệt. **M0 xong** (M0.1–M0.5): Next 16.5 + shadcn (Base UI), Postgres ở Docker (cổng 5433), migration `init` có CHECK đã thử chặn dữ liệu sai, token và font tiếng Việt, `http.ts` với 11 test. Đã kiểm trên trình duyệt ở 390/768/1280px, ở chế độ sáng và dark của hệ điều hành, focus bằng bàn phím, skip link, `21st check` và web-design-guidelines.
- 2026-12-17: **M1 xong** (M1.1, M1.2): `src/domain/` gồm `split`, `balance`, `settle`, `money`, `errors`, `types` và 71 test mới (tổng 82 test), gồm đúng các ví dụ số trong đề và 2000 ca ngẫu nhiên có seed cho mỗi tính chất. Đã thử làm hỏng code để chắc test bắt được lỗi.
- 2026-12-31: **M2 xong** (M2.1 đến M2.3): đăng ký, đăng nhập, đăng xuất, đổi mật khẩu, sửa hồ sơ; session lưu băm trong DB; giới hạn đăng nhập sai (theo email, lần sai thứ 5 trả 429); `proxy.ts`; trang `/login`, `/register`, `/profile`. Thêm 39 test (tổng 121). Đã kiểm bằng curl (đúng các tiêu chí nghiệm thu) và bằng Chromium thật ở 390px và 1280px (44 kiểm tra đạt). Tìm và sửa một lỗi qua test trình duyệt: id trùng trong DOM do Next giữ trang cũ ở trạng thái ẩn.
- 2027-01-01: **M3 xong** (M3.1 đến M3.3): `access.ts` (`requireMember`, `requireOwner`, `lockGroup`), `group.service`, 8 endpoint nhóm và mã mời, trang danh sách nhóm, trang nhóm, trang `/join/[code]`, và ô nhập mã hoặc link mời ở trang chủ (bổ sung cùng ngày, trước đó chỉ vào được bằng cách dán link lên thanh địa chỉ); 132 test, Playwright 69 kiểm tra đạt. **Cố ý hoãn:** rời nhóm, xóa thành viên, chuyển quyền (M5.4, cần kiểm số dư) và các trường `myNet`/`net`/`totalSpent` (M5.2). Mã mời bị giới hạn đoán theo người dùng (10 lần trượt mỗi 15 phút), áp cho cả GET và POST.
- 2027-01-01: **M4.1 đến M4.3 đã code, test và kiểm bằng trình duyệt máy tính (chờ chủ đề tài duyệt các thay đổi bên dưới)**: `bill.service` (tạo, xem, sửa có `version`, xóa mềm, danh sách), 5 endpoint bill, khóa tiền khi có người đã rời (BR8), form bill có xem trước dùng chung code chia tiền của server, danh sách và chi tiết bill; 173 test (15 test service chạy trên DB thật, gồm hai lần sửa đồng thời), Playwright 90 kiểm tra đạt ở 390/768/1280px. **Chưa đạt tiêu chí nghiệm thu:** (a) M4.2 "đã test trên điện thoại thật": chỉ chủ đề tài làm được, mới thử bằng Playwright khổ 390px; (b) M4.3 "số dư được tính lại" sau khi xóa bill: chờ `ledger.service` ở M5.2, hiện chỉ kiểm được bill biến khỏi danh sách. **Chưa làm:** chia theo món (mục cắt giảm #2). **Đổi so với kế hoạch:** thay `ResponsiveSheet` bằng trang riêng (`/groups/:gid/bills/new`, `/bills/:bid/edit`), để có URL, đỡ xử lý focus trap và bàn phím ảo; form dùng state thường thay vì react-hook-form vì danh sách người tham gia đổi theo kiểu chia.
- 2027-01-01: **M4.4 xong** (ảnh hóa đơn): `POST/GET/DELETE /api/bills/:bid/receipt`, kiểm magic bytes, sharp nén WebP 1600px và xóa EXIF, giới hạn 5 MB đọc theo từng mảnh (`parseUpload`), giới hạn 24 triệu điểm ảnh, lưu ngoài `public/` với tên UUID; ô chọn ảnh ở form tạo bill (theo wireframe 5.4) và mục ảnh ở trang chi tiết (xem, thêm, đổi, xóa). 193 test (thêm `image.test.ts` 8, `receipt.service.test.ts` 9, `receipt-file.test.ts` 3), script HTTP 27 kiểm tra, Playwright 54/54 cho trang chi tiết và 12/12 cho form tạo. Không tự thu nhỏ ảnh > 5 MB ở trình duyệt: báo lỗi và yêu cầu chọn ảnh khác.
- 2027-01-01: **M5 xong** (thanh toán, sổ nợ, rời nhóm, xóa nhóm): `balance.service` (`groupNet` dùng chung), `payment.service` (Q8, cảnh báo trả dư Q6, khóa tiền BR8 với mã mới `PAYMENT_LOCKED_INACTIVE_MEMBER`, `version`), `membership.service` (rời, xóa thành viên, chuyển quyền, xóa nhóm), cột mới `Group.deletedAt` (migration `group_soft_delete`); 8 endpoint mới và `DELETE /groups/:gid`; giao diện: trang nhóm có hai tab **Sổ nợ / Bill** trên điện thoại và hai cột từ 1024px, `BalanceHeadline` (3 trạng thái), `LedgerList` (nền ô li, lề đỏ), nút [Trả] (điền sẵn form) và [Nhắc] (sao chép câu nhắc, Q10), form và lịch sử thanh toán, quản lý thành viên. 214 test (thêm 21, có test đua rời nhóm với thanh toán), script HTTP 27/27, Playwright 51/51 ở 390px cộng kiểm 5 trang ở 768 và 1280 (không tràn ngang). **Chưa làm đủ bước review giao diện:** `21st check` đã chạy trên nội dung thật của `payment-form`, `membership-controls`, `balance-headline`, `remind-button` (0 phát hiện) và `ledger-list` (0 phát hiện, trước lần sửa nhãn tên dài); **chưa chạy** trên `payment-form` bản có bước xác nhận trả dư (bản trước đó đã đạt), `delete-payment-button`, `ledger-list` bản cuối, `remind-button` bản cuối (đổi dấu nháy), trang nhóm, 3 trang thanh toán và `app/page.tsx`. web-design-guidelines mới review tay. Đóng tiêu chí M4.3 "xóa bill thì số dư đổi". **Cố ý bỏ:** hoạt ảnh gạch nợ (mục cắt giảm #1). **Đổi so với kế hoạch (chờ chủ đề tài duyệt):** (a) form thanh toán là trang riêng (`/groups/:gid/payments/new`), không dùng sheet; (b) màn rộng chỉ có 2 cột (bill và sổ nợ), **chưa có cột "Nhóm của bạn"** như `specimen-desktop.png` (đổi nhóm bằng trang chủ); (c) hai nút "Ghi nhận thanh toán" và "Thêm bill" nằm ngay dưới sổ nợ, **chưa ghim cố định ở đáy màn hình** như specimen trên điện thoại. Thêm Q11 (xóa nhóm) và Q12 theo yêu cầu chủ đề tài; **Q6 sửa**: trả dư phải xác nhận trước khi lưu (mã mới `OVERPAYMENT_NOT_CONFIRMED`, cờ `confirmOverpayment`). Sau M5 còn đồng bộ ngày **DD-MM-YYYY** toàn app (`formatYmd`, `parseDmy`, `DateField` thay `<input type="date">`; 4 test mới).
- 2027-01-01: **M6 xong** (thống kê, trang chủ): `domain/stats.ts` (`computeStats`), `schemas/stats.ts`, `stats.service` (`getGroupStats`, `getMySummary`), `GET /groups/:gid/stats`, `GET /me/summary`, trang `/groups/:gid/stats` (biểu đồ cột theo tháng bằng shadcn chart/Recharts nạp `next/dynamic`, bảng `sr-only`, nổi bật, bảng theo thành viên), trang chủ có "bạn đã tiêu", khoản nợ nổi bật ([Trả], [Nhắc]) và 10 bill mới nhất. 243 test (thêm 25), Playwright 30/30 ở 360, 768, 1280px. **Quyết định đã chốt với chủ đề tài:** `mySpent` là tổng phần bạn phải chịu; `topDebtor` luôn là nợ hiện tại. **Tôi tự quyết, chờ duyệt:** mặc định xem 6 tháng; `highlights` lấy từ danh sách tham lam (khớp trang nhóm), tối đa 5; tháng hiển thị `MM-YYYY`; lọc bằng `?from=&to=` (sai thì rơi về mặc định và báo); khoảng tối đa 24 tháng. **Chưa đạt:** "số liệu khớp seed" (M6.1) vì seed ở M7, hiện kiểm bằng ví dụ tính tay. `21st check` (0 phát hiện, chạy trên nội dung thật): toàn bộ file M6 (`monthly-chart`, `monthly-chart-lazy`, `stats-chart`, trang thống kê, `app/page.tsx`), và từ M5: trang nhóm, `delete-payment-button`, `date-field`, `remind-button`, `ledger-list` bản cuối. **Vẫn chưa chạy** trên `payment-form` bản có xác nhận trả dư, `bill-form` và 3 trang thanh toán. Review theo `web-design-guidelines` mới làm bằng mắt, chưa chạy lại từng luật trong `command.md`. Thêm gói `recharts` 3.8. Chỉ có một biểu đồ (theo tháng); phần theo thành viên là bảng. Trang chủ nay lấy số dư qua `getMySummary` (mỗi nhóm tính sổ nợ một lần, như 3F.4); `listMyGroups` chỉ còn cho `GET /api/groups`.
- 2027-01-01: **M7 xong**: `prisma/seed.ts` (5 người dùng, 3 nhóm, 15 bill, 7 thanh toán, gọi hàm chia tiền của `domain/`, tự kiểm BR2, BR3, người đã rời = 0, có người 0 ₫ ở Phòng 302), `scripts/clear-uploads.mjs`, `npm run db:seed`, `db:reset` dọn ảnh rồi reset. Đã chạy seed trên DB tạm (`migrate deploy` rồi `db seed`) và trên DB chính (chỉ thêm); số dư, thống kê theo tháng (700.000, 650.000, 90.000 ở Phòng 302) và trang chủ kiểm bằng trình duyệt khớp phép tính tay. Đóng tiêu chí "số liệu khớp seed" của M6.1. **Đã chạy `db:reset` thật ngày 2027-01-02 sau khi chủ đề tài đồng ý: DB chính chỉ còn dữ liệu seed (5 tài khoản, 3 nhóm); đăng nhập `an@demo.vn` OK. Bước `prisma generate` báo EPERM vì dev server đang giữ file DLL (vô hại, schema không đổi). Thêm `tsx` (devDependency).
- 2027-01-02: **Giao diện 3D (bản 2)** từ patch của chủ đề tài, rà soát rồi merge vào `main` (commit `86a4aa7`, `33a9baf`): màu bìa theo id nhóm, không đỏ; nút chỉ lún khi có cạnh; `sheet-bleed`, `--rise`; thứ tự Tab; hover chỉ với chuột. Đã đóng sau đó: tên nhóm dài bị cắt trên nhãn vở (tên > 20 ký tự ghi đủ dưới cuốn vở, `LONG_NAME` ở `app/page.tsx`; kiểm ở 360, 768, 1280px với tên 17, 23 và 58 ký tự, không tràn ngang, không lỗi console; `21st check` 0 phát hiện), và cột biểu đồ cao hơn giá trị 8px (sửa `BlockBar`, đỉnh khối nay đúng giá trị), `21st check` chạy lại trên 7 file (`button.tsx`, `app/page.tsx`, trang nhóm, `monthly-chart.tsx`, `error.tsx`, `not-found.tsx`, `global-error.tsx`; nội dung đọc nguyên văn từ đĩa): 0 lỗi, 1 cảnh báo `interaction-disabled-pointer` ở `button.tsx` (`disabled:pointer-events-none` có sẵn từ shadcn; app không có tooltip trên nút bị vô hiệu nên giữ nguyên). Cột biểu đồ kiểm bằng Playwright ở 360, 768, 1280px: chiều cao khối tỉ lệ đúng với tổng tiền (700.000, 650.000, 90.000 ₫ ra cùng một hệ số px/₫), đỉnh khối khớp trục, không lỗi console, không tràn ngang. Cùng ngày: `db:reset` (có đồng ý của chủ đề tài) xóa dữ liệu thử cũ, DB về đúng bộ seed; 248/248 test đạt.
- 2027-01-02: **M9.1 (báo cáo PDF)**: `report/BaoCao_SoNoNhom_IT3150_VuMinhTuan.pdf`, 35 trang A4, 12 chương (giới thiệu, phân tích, kiến trúc, CSDL, API, giải thuật, bảo mật, giao diện, kiểm thử, bảng đối chiếu từng yêu cầu của đề, cài đặt và demo, kết luận), theo phong cách mẫu slide của trường. Dựng bằng `python report/build/build_report.py` (HTML + CSS qua Chromium, mục lục và bookmark tự điền, số trang mục lục đã đối chiếu với PDF). Số liệu lấy từ code chứ không từ tài liệu cũ (34 endpoint, 8 CHECK + 1 partial index, 248 test theo từng tệp); ví dụ tính tiền là kết quả chạy thật các hàm domain; ảnh là ảnh chụp thật ở 390 px và 1280 px. `report/` được loại khỏi `tsc` và `eslint`. Chưa làm: đọc lại toàn văn bằng mắt người, và chưa quyết có đưa PDF hoặc asset của mẫu trường vào repo hay không.
- 2027-01-02: **M9.2 (phần 1)**: README chạy từ máy trắng và `docs/demo-script.md`. Thử trên bản clone sạch (Node 26.15.1, Windows 11, DB riêng cổng 5544): `npm ci`, `migrate deploy`, `db:seed`, `npm test` (248/248), `npm run build`, `npm start` và đăng nhập `an@demo.vn` đều chạy. **Tìm ra lỗi thật:** thiếu `prisma generate` sau `npm ci` nên seed, test, build hỏng; sửa bằng `postinstall` trong `package.json`. Chưa làm: M9.1 báo cáo, tập demo trên trình duyệt, thử trên Node 22.
- 2027-01-02: **M8 xong** (hoàn thiện; trừ chuyển động gạch nợ đã cắt, chờ chủ đề tài duyệt; `global-error.tsx` chưa từng được kích hoạt trong test):
  - **M8.2 bảo mật:** rà từng dòng bảng `architecture.md` §7, kết quả và bằng chứng ghi ngay trong bảng. Tìm ra **một lỗ hổng thật**: `parseJson` không kiểm Content-Type dù tài liệu yêu cầu; đã vá (415 `UNSUPPORTED_TYPE`, +4 test, 247 test đạt). Ghi rõ một ngoại lệ XSS: `chart.tsx` của shadcn dùng `dangerouslySetInnerHTML` với dữ liệu viết cứng. Ghi rõ avatar chưa xây nên endpoint avatar không tồn tại.
  - **`.http`:** thêm `http/auth.http` (9 mục, đã chạy thử từng mục bằng curl). Đối chiếu bằng script 34 endpoint (method + đường dẫn) với các file `.http`: thiếu đúng một (`GET /api/payments/:pid`), đã thêm vào `payments.http`, nay đủ 34/34.
  - **M8.1:** thêm `not-found.tsx`, `error.tsx`, `global-error.tsx` (đọc tài liệu Next 16.5: prop là `retry`, không phải `reset`). Kiểm bằng Playwright ở 360, 768, 1280px: 404 đúng status cho URL lạ, người ngoài nhóm thấy đúng trang 404 (HTTP 200 vì stream, đã ghi ở 3C.6b), lỗi runtime không lộ thông điệp nội bộ, không tràn ngang, Tab tới nút và thấy vòng focus. Rà toast: mọi mutation có toast hoặc lỗi inline (`role="alert"`), cách viết thống nhất "Đã ...".
  - **Màn trống (M8.1):** kiểm bằng Playwright ở 360px với tài khoản mới: trang chủ chưa có nhóm ("Bạn chưa ở nhóm nào..."), nhóm mới (số dư 0 ₫, "Cả nhóm đã hết nợ."), danh sách bill trống, lịch sử thanh toán trống, thống kê trống ("Không ai đang nợ", bảng thành viên 0 ₫): đều có câu hướng dẫn, không lỗi, không tràn ngang. **Bàn phím:** Tab qua form thanh toán theo đúng thứ tự (người chuyển, người nhận, số tiền, ngày, ghi chú, Ghi nhận, Hủy); khi hiện hộp xác nhận trả dư thì focus nhảy vào "Sửa số tiền", Tab tiếp tới "Vẫn ghi nhận". **Lỗi tìm ra và đã sửa:** nút `destructive` (chính là "Vẫn ghi nhận") có vòng focus chỉ 20% độ đậm nên gần như không thấy khi dùng bàn phím; đổi thành `focus-visible:ring-destructive` (đã đo: vòng đỏ đặc 2px cách 2px). Sửa trong `components/ui/button.tsx`, ảnh hưởng mọi nút xóa.
  - **Nợ review cũ đã trả:** `21st check` 0 phát hiện trên `payment-form`, `bill-form`, 3 trang thanh toán và 3 file mới.
  - **Không làm:** chuyển động gạch nợ (đã cắt từ M5, chờ duyệt); chưa test bằng điện thoại thật; `web-design-guidelines` vẫn chỉ rà bằng mắt, chưa từng quy tắc.

## Các module và task
| ID | Task | Phụ thuộc | Tiêu chí nghiệm thu |
|---|---|---|---|
| **M0 Nền tảng** ||||
| M0.1 | Tạo project Next.js + TS + Tailwind + shadcn, ghim phiên bản các gói | — | `npm run dev` chạy được, cấu trúc thư mục đúng `architecture.md` §8 |
| M0.2 | Docker Compose cho Postgres 16, `.env.example` | — | Postgres chỉ bind 127.0.0.1, mật khẩu đọc từ `.env` |
| M0.3 | Prisma 6, đưa schema vào, migration đầu tiên kèm SQL CHECK và partial index | M0.1, M0.2 | `prisma validate` OK. Thử chèn số tiền âm thì bị DB từ chối |
| M0.4 | Đưa token thiết kế vào `globals.css`, font tiếng Việt, `AppShell` | M0.1 | Ảnh chụp khớp `design/specimen.html`, dấu tiếng Việt hiển thị đúng |
| M0.5 | `server/http.ts` (bọc handler, `AppError`, `assertSameOrigin`), Vitest, security headers | M0.1 | Test handler: Origin sai trả 403, lỗi trả đúng định dạng JSON |
| **M1 Domain (thuần)** ||||
| M1.1 | `split.ts`: chia đều, theo số tiền, theo %, theo món | M0.5 | Test: Σ = T với mọi đầu vào, 100.000/3 ra 33.334/33.333/33.333, đúng 3 ví dụ trong đề |
| M1.2 | `balance.ts` và `settle.ts` (tham lam, theo cặp, theo bill) | M1.1 | Test: Σ net = 0, áp dụng hết các gợi ý thì mọi người về 0, kết quả cố định giữa các lần chạy |
| **M2 Xác thực** ||||
| M2.1 | Đăng ký, đăng nhập, đăng xuất, session trong DB, bcryptjs, giới hạn số lần thử | M0.3, M0.5 | Đăng xuất xong thì cookie cũ trả 401. Sai mật khẩu 5 lần thì trả 429 |
| M2.2 | Trang login/register và middleware chuyển hướng | M2.1, M0.4 | `?next=//evil.com` bị bỏ qua. Form báo lỗi ngay tại ô nhập |
| M2.3 | Trang hồ sơ, đổi mật khẩu | M2.1 | Đổi mật khẩu thì các session khác bị xóa |
| **M3 Nhóm** ||||
| M3.1 | `access.ts`, `group.service`, API nhóm và thành viên | M2.1 | Người ngoài nhóm nhận 404 ở mọi endpoint. Mỗi nhóm chỉ có một trưởng nhóm |
| M3.2 | Mã mời, `/join/[code]`, vào lại nhóm sau khi rời | M3.1 | GET không làm thay đổi dữ liệu. Có rate limit. Người đã rời vào lại thì dòng cũ được kích hoạt lại |
| M3.3 | Trang chủ (danh sách nhóm), tạo nhóm, trang thành viên | M3.1, M0.4 | Tạo nhóm, mời người thứ hai, người đó vào nhóm thành công |
| **M4 Bill** ||||
| M4.1 | `bill.service` và API (tạo, sửa, xóa, transaction, version, khóa khi có người đã rời) | M1.1, M3.1 | Test service: tổng chia lệch trả 422, sửa bản cũ trả 409, không phải người tạo hay trưởng nhóm trả 403 |
| M4.2 | `VndInput`, `SplitModePicker`, `BillForm` có xem trước phần chia, `ResponsiveSheet` | M4.1 | Thử bằng Playwright đủ 3 kiểu chia, phần xem trước khớp server tới từng đồng. Đã test trên điện thoại thật |
| M4.3 | Tab Bill (danh sách), chi tiết bill, sửa và xóa | M4.1 | Bill đã xóa biến mất khỏi danh sách, số dư được tính lại |
| M4.4 | Upload ảnh hóa đơn (kiểm magic bytes, sharp, `storage/`, route `GET /api/bills/:bid/receipt` có kiểm quyền) | M4.1 | File SVG hoặc lớn hơn 5 MB bị từ chối. Người ngoài nhóm không mở được ảnh |
| **M5 Thanh toán và sổ nợ** ||||
| M5.1 | `payment.service` và API, cảnh báo trả dư | M1.2, M3.1 | Người thứ ba (không phải người trả, người nhận hay trưởng nhóm) bị trả 403. Người nhận xóa được. Ghi thanh toán xong số dư cập nhật ngay |
| M5.2 | `ledger.service`, `BalanceHeadline`, `LedgerList`, tab Sổ nợ | M1.2, M4.1 | Khớp ảnh specimen. Hiển thị đúng 3 trạng thái số dư. Nút [Trả] mở form đã điền sẵn |
| M5.3 | Trang lịch sử thanh toán, sửa và xóa thanh toán | M5.1 | Người không có quyền không thấy nút sửa, gọi API trực tiếp cũng bị trả 403 |
| M5.4 | Rời nhóm, xóa thành viên, chuyển quyền (kiểm số dư = 0, khóa nhóm) | M5.1, M3.1 | Số dư khác 0 thì trả 409. Chuyển quyền xong vẫn chỉ có một trưởng nhóm |
| **M6 Thống kê** ||||
| M6.1 | `stats.service` và API, `GET /me/summary` | M4.1, M5.1 | Số liệu khớp với seed. Thanh toán không bị cộng vào chi tiêu |
| M6.2 | Trang thống kê (biểu đồ tháng, theo thành viên, top), trang chủ đầy đủ | M6.1 | Có bảng ẩn cho trình đọc màn hình. Hiển thị tốt ở khổ 360px |
| **M7 Dữ liệu mẫu** ||||
| M7.1 | `prisma/seed.ts` theo kịch bản trong `database-design.md` §7 | M1, M5 | Seed tự kiểm BR2 và BR3. Lệnh `npm run db:reset` dựng lại toàn bộ dữ liệu |
| **M8 Hoàn thiện** ||||
| M8.1 | Màn trống, màn lỗi, toast, chuyển động gạch nợ (tôn trọng reduced-motion) | M5.2 | Review UI và tương tác bằng bàn phím đạt |
| M8.2 | Rà bảo mật theo checklist (`architecture.md` §7), file `.http` cho mọi endpoint | Tất cả | Đi hết checklist |
| **M9 Báo cáo và demo** ||||
| M9.1 | Báo cáo phân tích–thiết kế: use case, ERD, kiến trúc, API, giải thuật, ảnh chụp màn hình | Tất cả | Gom từ `docs/` |
| M9.2 | Kịch bản demo, README hướng dẫn chạy từ máy trắng | M7.1 | Một người khác làm theo README chạy được |

## Lịch dự kiến
| Tuần | Ngày | Mục tiêu |
|---|---|---|
| 1 | 14–20/12 | M0, M1, M2, M3. Hết tuần: đăng nhập, tạo nhóm, mời người vào được. Domain có test đầy đủ |
| 2 | 21–27/12 | M4, M5. Hết tuần: luồng chính chạy trọn từ đầu đến cuối: tạo bill → xem sổ nợ → ghi thanh toán |
| 3 | 28/12–03/01 | M6, M7, M8, M9. Hết tuần: có dữ liệu mẫu, thống kê, báo cáo, demo |
| Dự phòng | 04/01 | Sửa lỗi phát sinh. **Lúc này nhắc chủ đề tài về các tính năng mở rộng** nếu còn thời gian |

**Đường găng:** M0.3 → M1 → M4.1 → M5.1/M5.2 → M7 → M9. Nếu trễ quá 2 ngày, cắt theo thứ tự:
1. chuyển động gạch nợ
2. chia theo món (vẫn giữ chia theo số tiền nhập tay)
3. avatar
4. biểu đồ (thay bằng bảng số liệu)

## Rủi ro
Xem `architecture.md` §10. Điểm cần theo dõi nhất là API thay đổi theo phiên bản Next 16 và Prisma, phải kiểm ngay trong M0.
