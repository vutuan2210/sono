# Kịch bản demo (7 phút)

Dùng dữ liệu mẫu của `npm run db:seed`. Mọi con số dưới đây đã được chạy thật qua giao diện và so với API trên dữ liệu mẫu vừa `db:reset` (2027-01-02, Playwright, bước 1 đến 6), kể cả số dư sau khi thêm bill ở bước 3 và sau hai khoản thanh toán ở bước 4. Mật khẩu chung của tài khoản mẫu: `Matkhau12345`.

## Chuẩn bị (làm trước buổi demo, không làm trước mặt cô)
1. Docker Desktop đang bật. `npm run db:up`.
2. `npm run db:reset` để đưa database về đúng dữ liệu mẫu (lệnh này **xóa sạch** dữ liệu cũ).
3. `npm run dev`, mở http://localhost:3000.
4. Hai cửa sổ trình duyệt tách phiên: cửa sổ thường đăng nhập **An** (`an@demo.vn`), cửa sổ ẩn danh đăng nhập **Dũng** (`dung@demo.vn`) để làm bước 6.
5. Mở sẵn tab thứ ba: `docs/business-logic.md` và `http/`, phòng khi cô hỏi code.

## Bước 1. Trang chủ (30 giây)
Đăng nhập An. Trang chủ có **2 cuốn vở** (Đà Lạt, Phòng 302; An đã rời CLB Guitar nên không thấy nhóm đó). Trên nhãn vở: Phòng 302 ghi "Bạn được nợ 66.667 ₫", Đà Lạt ghi "Bạn đã hết nợ". Bên dưới là "Khoản nợ nổi bật" với nút **Nhắc**.

Lời nói: "Mỗi nhóm là một cuốn vở; số dư của em hiện ngay trên bìa."

## Bước 2. Sổ nợ Phòng 302 (1 phút)
Bấm vào cuốn Phòng 302. Tổng chi 1.440.000 ₫, 4 người. Sổ nợ bên phải:

| Người | Số dư |
|---|---|
| An | +66.667 |
| Bình | −23.334 |
| Chi | −43.333 |
| Dũng | 0 |

"Để cả nhóm hết nợ" chỉ có **2 giao dịch**: Chi → An 43.333 và Bình → An 23.334 (thuật toán tham lam, tối đa n−1 giao dịch, ở `domain/settle.ts`).

Điểm để nói: không có bảng "nợ" trong database. Số dư luôn **tính từ bill và thanh toán**, nên không bao giờ lệch (luật BR2, BR3, xem `business-logic.md`). Tổng số dư của cả nhóm luôn bằng 0.

Bấm **Nhắc** cạnh khoản của Chi: app sao chép sẵn câu nhắc để dán vào Zalo.

## Bước 3. Thêm bill, có phần dư khi chia (1 phút 30)
Bấm "Thêm bill". Nhập: tên "Tiền điện", số tiền **100.000**, An trả, ngày hôm nay, chia **đều** cho An, Bình, Chi (bỏ tick Dũng).

100.000 không chia hết cho 3. Kết quả: **An 33.334, Bình 33.333, Chi 33.333** (người trả được cộng 1 ₫ dư trước; luật nằm ở `domain/split.ts`, `priorityOrder`). Tổng phần chia luôn đúng bằng số tiền bill.

Số dư sau bill:

| Người | Số dư |
|---|---|
| An | +133.333 |
| Bình | −56.667 |
| Chi | −76.666 |
| Dũng | 0 |

Giao dịch gợi ý: Chi → An 76.666, Bình → An 56.667.

## Bước 4. Ghi nhận thanh toán và cảnh báo trả dư (1 phút 30)
Bấm "Ghi nhận thanh toán": Bình trả An **30.000**. Bình còn −26.667, An còn +103.333. Bill gốc không đổi, chỉ số dư đổi.

Ghi tiếp một khoản: Bình trả An **50.000**. Bình đang nợ 26.667 nên app **hỏi xác nhận** ("Vẫn ghi nhận" hoặc "Sửa số tiền"). Xác nhận thì chiều nợ đảo lại: An thành nợ Bình 23.333 (Bình +23.333, An +53.333, Chi −76.666; tổng vẫn 0).

Điểm để nói: việc quyết định "có trả dư không" nằm ở server trong một transaction đã khóa nhóm, nên hai người cùng ghi một lúc không cho kết quả sai (`payment.service.ts`, mục 3E.3 của `business-logic.md`).

## Bước 5. Thống kê (1 phút)
Bấm "Thống kê chi tiêu". Cột theo tháng (mặc định 6 tháng gần nhất), và bảng "Đã trả" và "Đã tiêu" của từng thành viên. Tổng chi tiêu tăng từ 1.440.000 ₫ lên **1.540.000 ₫** sau bill 100.000 ₫. Dữ liệu mẫu chưa có bill nào ở tháng hiện tại (T1/27), nên cột T1/27 **xuất hiện mới**, cao bằng 100.000 ₫ (không phải "cao thêm"). Hai khoản thanh toán ở bước 4 không làm đổi tổng chi tiêu hay biểu đồ.

## Bước 6. Quyền truy cập (1 phút)
Ở cửa sổ ẩn danh, đăng nhập **Dũng**. Dũng không ở nhóm Đà Lạt. Dán địa chỉ trang nhóm Đà Lạt (copy từ cửa sổ của An) vào thanh địa chỉ: hiện trang **"Không tìm thấy trang này"**, giống hệt trang cho một nhóm không tồn tại. Không lộ việc nhóm đó có tồn tại hay không.

Điểm để nói: kiểm quyền nằm trong service (mọi API đều gọi `requireMember`), người ngoài nhóm nhận 404 chứ không phải 403. Trang này trả HTTP 200 vì Next đã bắt đầu stream trước khi biết người xem là ai; API cùng trường hợp trả 404 thật (`business-logic.md` 3C.6b).

## Bước 7. Bằng chứng chất lượng (30 giây)
- `npm test`: 248 test (tính tiền, làm tròn, số dư, ghi đồng thời, quyền).
- `http/`: file `.http` thử được cả 34 API.
- `docs/architecture.md` mục 7: bảng bảo mật, mỗi dòng kèm bằng chứng (IDOR, mass assignment, CSRF, upload, mã mời, tràn số, XSS).

## Câu cô dễ hỏi và chỗ trả lời
| Câu hỏi | Trả lời ở đâu |
|---|---|
| Chia 100.000 cho 3 người thì dư 1 ₫ đưa cho ai? | `domain/split.ts`, `priorityOrder`, mục chia đều trong `business-logic.md` |
| Vì sao không có bảng nợ? | `database-design.md`, luật BR2 và BR3 |
| Thuật toán gợi ý chuyển tiền chạy thế nào, có tối ưu không? | `domain/settle.ts`, `simplifyDebts`; tham lam cho tối đa n−1 giao dịch, không hứa tối thiểu tuyệt đối |
| Hai người ghi cùng lúc thì sao? | `lockGroup` và `$transaction`, mục 3E của `business-logic.md` |
| Xóa bill thì số dư ra sao? | Xóa mềm (`deletedAt`), bill đã xóa không được tính vào số dư |
| Người đã rời nhóm còn nợ thì sao? | Chỉ rời được khi số dư bằng 0 (Q3, Q5); mục 3E |
| Vì sao tiền là số nguyên? | VND không có xu; lưu `Int`, tránh sai số số thực |

## Nếu demo gặp sự cố
| Sự cố | Xử lý |
|---|---|
| Không đăng nhập được | `npm run db:reset`, đăng nhập lại bằng `an@demo.vn` |
| Trang trắng hoặc báo lỗi kết nối | Docker chưa bật, hoặc `npm run db:up` chưa chạy |
| Số liệu không khớp bảng trên | Đã có người thêm bill trước đó; `npm run db:reset` |
| Nút Nhắc không sao chép | Phải mở bằng `http://localhost:3000`, không phải địa chỉ IP |
