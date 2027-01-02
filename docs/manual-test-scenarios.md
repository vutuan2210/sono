# Kịch bản tự test trên trình duyệt (tới hết M4.4)

Tài liệu này để bạn **tự bấm thử** từng tính năng đã làm, và cũng là bản nháp cho phần "kiểm thử" và "demo" trong báo cáo. Mỗi kịch bản có: việc làm, kết quả đúng phải thấy, và ô tích `[ ]` để đánh dấu đã thử.

**Chưa có (đừng tìm):** thống kê và biểu đồ (M6), ảnh đại diện, hoạt ảnh gạch nợ.

---

> **Định dạng ngày:** mọi ngày hiện và nhập theo DD-MM-YYYY (ví dụ 01-01-2027). Gõ liền `01012027` thì ô tự thêm dấu gạch. Gõ `31-02-2027` hoặc `abc` vào ô ngày thì báo "Ngày không hợp lệ" ngay dưới ô.

## 0. Chuẩn bị

1. Bật database và app (ở thư mục `de3/`):
   ```
   npm run db:up
   npm run dev
   ```
   Mở http://localhost:3000.
2. Cần **3 người dùng cùng lúc**, nên dùng 3 "phiên" trình duyệt tách biệt (cookie không dùng chung):
   - Cửa sổ thường: **An** (trưởng nhóm).
   - Cửa sổ ẩn danh: **Bình** (thành viên).
   - Một trình duyệt khác, hoặc profile khác của Chrome: **Chi** (người ngoài nhóm).
3. Mật khẩu dùng chung cho dễ nhớ: `Matkhau12345` (tối thiểu 8 ký tự). Email tự đặt, ví dụ `an@test.vn`, `binh@test.vn`, `chi@test.vn`.
4. Chuẩn bị 5 file ảnh để thử phần ảnh hóa đơn:
   - một ảnh JPEG bình thường (ảnh chụp điện thoại càng tốt),
   - một ảnh PNG,
   - một file `.svg` bất kỳ (tạo bằng Notepad, nội dung `<svg xmlns="http://www.w3.org/2000/svg"/>`),
   - một file lớn hơn 5 MB (ảnh RAW hoặc ảnh chụp độ phân giải cao, hoặc copy ghép nhiều ảnh),
   - một file `giadoi.jpg` là **file văn bản đổi đuôi** thành `.jpg` (tạo file .txt rồi đổi tên).
5. Muốn thử trên điện thoại: cho điện thoại và máy tính chung Wi‑Fi, chạy `npm run dev -- -H 0.0.0.0`, mở `http://<IP-máy-tính>:3000` (xem IP bằng `ipconfig`).

Dọn dữ liệu thử và nạp dữ liệu mẫu: `npm run db:reset` (xóa toàn bộ DB). Chỉ thêm dữ liệu mẫu mà không xóa: `npm run db:seed`. Tài khoản mẫu: `an@demo.vn`, `binh@demo.vn`, `chi@demo.vn`, `dung@demo.vn`, `em@demo.vn`, mật khẩu `Matkhau12345`.

---

## Giao diện 3D và form (2027-01-02)

| # | Việc làm | Kết quả đúng | Đã thử |
|---|---|---|---|
| G1 | Lưu một bill, về nhóm, bấm "Thêm bill" lần nữa | Form trống, không còn tên và số tiền của bill vừa lưu | [ ] |
| G2 | Ghi nhận một khoản thanh toán rồi mở lại form đó | Ô số tiền trống | [ ] |
| G3 | Trên điện thoại, gõ liền 8 số vào ô Ngày | Ô tự hiện dạng DD-MM-YYYY | [ ] |
| G4 | Mở một link bill không tồn tại | Trang "Không có trang này" bằng tiếng Việt | [ ] |
| G5 | Trang chủ trên máy tính, rê chuột lên một cuốn vở | Cuốn vở hé bìa | [ ] |
| G6 | Bật "giảm chuyển động" của hệ điều hành, làm lại G5 | Cuốn vở đứng yên, bấm vẫn mở nhóm | [ ] |

---

## A. Tài khoản

| # | Việc làm | Kết quả đúng | Đã thử |
|---|---|---|---|
| A1 | Chưa đăng nhập, mở `/` | Tự chuyển tới trang đăng nhập | [ ] |
| A2 | Mở `/register`, đăng ký An với mật khẩu `123` | Báo lỗi dưới ô mật khẩu: cần ít nhất 8 ký tự; không tạo tài khoản | [ ] |
| A3 | Đăng ký An với mật khẩu hợp lệ | Vào trang chủ, thấy tên An ở góc phải và nút "Đăng xuất" | [ ] |
| A4 | Đăng xuất, rồi đăng ký lại **cùng email** | Báo email đã dùng (ngay dưới ô Email) | [ ] |
| A5 | Đăng nhập sai mật khẩu | Báo "sai email hoặc mật khẩu", **không** nói rõ cái nào sai | [ ] |
| A6 | Đăng nhập sai liên tiếp nhiều lần | Bị chặn tạm thời, có thông báo "Thử lại sau" | [ ] |
| A7 | Đăng nhập đúng | Vào trang chủ; nút góc phải **không** còn dòng "Đang đăng xuất…" treo | [ ] |
| A8 | Mở `/profile`, đổi tên và số điện thoại, "Lưu hồ sơ" | Thông báo "Đã lưu hồ sơ"; tên ở góc phải đổi theo sau khi tải lại | [ ] |
| A9 | Đổi mật khẩu (nhập đúng mật khẩu hiện tại) | "Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất." | [ ] |
| A10 | Sau A9, ở cửa sổ khác đang đăng nhập cùng tài khoản, bấm sang trang bất kỳ | Bị đưa về trang đăng nhập | [ ] |
| A11 | Đổi mật khẩu với mật khẩu hiện tại sai | Báo lỗi ở ô "Mật khẩu hiện tại" | [ ] |

---

## B. Nhóm và mã mời

Dùng An. Sau đó Bình đăng ký ở cửa sổ ẩn danh.

| # | Việc làm | Kết quả đúng | Đã thử |
|---|---|---|---|
| B1 | Trang chủ lúc chưa có nhóm | Câu hướng dẫn: tạo nhóm đầu tiên hoặc nhập mã, link mời. Có 2 khối: "Tạo nhóm mới" và "Vào nhóm bằng mã mời" | [ ] |
| B2 | Tạo nhóm tên `Phòng 304` | Chuyển sang trang nhóm; thấy "1 người trong nhóm", An có nhãn "Trưởng nhóm" và "(bạn)" | [ ] |
| B3 | Tạo nhóm để trống tên | Báo lỗi dưới ô, không tạo | [ ] |
| B4 | Ở trang nhóm, mục "Mời bạn bè": bấm sao chép mã, sao chép link | Thông báo "Đã sao chép mã mời" / "Đã sao chép link mời" | [ ] |
| B5 | Bình (cửa sổ ẩn danh) đăng ký, rồi mở **link mời** đã copy | Trang "Bạn được mời vào nhóm" với tên nhóm, nút "Vào nhóm" | [ ] |
| B6 | Bình bấm "Vào nhóm" | Vào trang nhóm `Phòng 304`, thấy 2 người; Bình **không** có nhãn Trưởng nhóm | [ ] |
| B7 | Bình mở lại link mời lần nữa | Thấy "Bạn đã ở trong nhóm này rồi" | [ ] |
| B8 | Bình ở trang chủ, dán **cả link** (hoặc chỉ mã) vào ô "Mã hoặc link mời" rồi "Xem nhóm" | Tới đúng trang lời mời | [ ] |
| B9 | Ô đó nhập `abc` | Báo: hãy dán link hoặc nhập mã mời (8 đến 12 ký tự chữ và số) | [ ] |
| B10 | Bình tìm "Đổi mã mới" / "Đổi tên nhóm" ở trang nhóm | **Không thấy** (chỉ trưởng nhóm có) | [ ] |
| B11 | An bấm "Đổi mã mới" | "Đã đổi mã mời. Mã cũ không dùng được nữa." | [ ] |
| B12 | Chi (người ngoài) mở **link mời cũ** ở B5 | "Mã mời không dùng được"; mở link mới thì vào được | [ ] |
| B13 | An đổi tên nhóm thành `Phòng 304 KTX B` | "Đã đổi tên nhóm"; tên mới hiện ở trang nhóm và trang chủ | [ ] |
| B14 | Chi (chưa vào nhóm) dán thẳng địa chỉ `/groups/<id>` của nhóm | Trang 404 ("không tìm thấy"), **không lộ** nhóm có tồn tại | [ ] |

> Bây giờ cho Chi **chưa** vào nhóm (giữ làm người ngoài). Nhóm có An và Bình.

---

## C. Bill

### C1. Chia đều (ví dụ trong đề)

An mở nhóm, bấm "Thêm bill".

| # | Việc làm | Kết quả đúng | Đã thử |
|---|---|---|---|
| C1.1 | Mở form | Ngày mặc định là **hôm nay**; người trả mặc định là An; kiểu chia "Chia đều"; cả 2 người được tick | [ ] |
| C1.2 | Tên `Lẩu Thái`, số tiền gõ `300000` | Ô tự hiện `300.000`; bên phải mỗi người hiện `150.000 ₫`; dòng dưới báo đã chia đủ | [ ] |
| C1.3 | Gõ số tiền `300.000` (có dấu chấm) | Vẫn hiểu là 300.000 | [ ] |
| C1.4 | Gõ `100000`, rồi **đặt con trỏ ngay sau dấu chấm** và bấm Backspace | Xóa chữ số đứng trước dấu chấm (thành `10.000`), con trỏ không nhảy về cuối | [ ] |
| C1.5 | Gõ chữ cái vào ô tiền | Chữ bị bỏ, chỉ giữ số | [ ] |
| C1.6 | "Lưu bill" | Thông báo "Đã lưu bill", chuyển sang trang chi tiết | [ ] |

### C2. Chia dư tiền lẻ

Cho Bình vào nhóm (đã làm ở B6). Thêm bill mới: `Tiền điện`, `100000`, người trả An, tick cả 2 → 50.000 / 50.000. Thử thêm **người thứ 3** (nếu chưa có thì bỏ qua C2.2).

| # | Việc làm | Kết quả đúng | Đã thử |
|---|---|---|---|
| C2.1 | 2 người, tổng `100001` | An (người trả) `50.001`, Bình `50.000`. Đồng dư 1 ₫ thuộc về **người trả**; cộng lại đúng 100.001 | [ ] |
| C2.2 | Có 3 người, tổng `100000`, An trả | An `33.334`, hai người kia `33.333`; cộng lại đúng 100.000 | [ ] |
| C2.3 | Bỏ tick một người | Phần chia tính lại ngay cho những người còn lại | [ ] |
| C2.4 | Bỏ tick tất cả | Không lưu được, báo cần ít nhất một người tham gia | [ ] |

### C3. Chia theo số tiền (ví dụ trong đề: 250.000)

Bill `Ăn tối`, `250000`, An trả, chọn "Số tiền". Với 3 người (An, Bình, Chi) nếu Chi đã vào nhóm; nếu chưa, dùng 2 người: An `100.000`, Bình `150.000`.

| # | Việc làm | Kết quả đúng | Đã thử |
|---|---|---|---|
| C3.1 | Nhập số tiền từng người cho **vừa đủ** tổng | Dòng dưới báo đã chia đủ; lưu được | [ ] |
| C3.2 | Nhập **thiếu** (cộng lại < tổng) | Báo còn thiếu bao nhiêu; "Lưu bill" bị chặn kèm thông báo | [ ] |
| C3.3 | Nhập **thừa** | Báo thừa bao nhiêu; không lưu | [ ] |
| C3.4 | Một người nhập `0` | Không lưu (mỗi người tham gia phải có phần > 0) | [ ] |
| C3.5 | Sau khi lưu, ở trang chi tiết | Mục "Ai nợ ai trong bill này": Bình nợ An đúng phần của Bình; An không nợ ai | [ ] |

### C4. Chia theo phần trăm

Bill `Tiền nhà`, `100000`, chọn "Phần trăm", An 50%, Bình 50%.

| # | Việc làm | Kết quả đúng | Đã thử |
|---|---|---|---|
| C4.1 | 50 / 50 | Mỗi người `50.000`; lưu được; trang chi tiết hiện ", 50%" cạnh tên | [ ] |
| C4.2 | 60 / 30 (tổng 90%) | Báo thiếu 10%, không lưu | [ ] |
| C4.3 | `33,33` và `66,67` | Được chấp nhận (gõ dấu phẩy hoặc chấm đều được); tổng tiền vẫn khớp | [ ] |
| C4.4 | Gõ `33,333` (3 chữ số thập phân) | Báo lỗi, chỉ nhận tối đa 2 chữ số thập phân | [ ] |

### C5. Kiểm tra dữ liệu nhập

| # | Việc làm | Kết quả đúng | Đã thử |
|---|---|---|---|
| C5.1 | Để trống tên bill, bấm lưu | Báo lỗi ở ô Tên; **con trỏ tự nhảy vào ô lỗi** | [ ] |
| C5.2 | Số tiền để trống hoặc `0` | Báo lỗi ở ô Số tiền | [ ] |
| C5.3 | Ngày chọn **xa trong tương lai** (vài ngày sau) | Báo lỗi ở ô Ngày | [ ] |
| C5.4 | Người trả chọn Bình, Bình **không** tick tham gia | Vẫn lưu được; trang chi tiết: An nợ Bình phần của An | [ ] |
| C5.5 | Ghi chú rất dài, tên bill rất dài (dán cả đoạn văn) | Không vỡ giao diện, chữ xuống dòng hoặc cắt gọn | [ ] |
| C5.6 | Bấm "Hủy" | Về trang nhóm, không tạo bill | [ ] |

### C6. Danh sách và chi tiết

| # | Việc làm | Kết quả đúng | Đã thử |
|---|---|---|---|
| C6.1 | Trang nhóm, mục "Bill gần đây" | Tối đa 5 bill, mới nhất trên cùng; mỗi dòng có tên, ngày, người trả, tổng và "Phần bạn …" | [ ] |
| C6.2 | Bill mà bạn **không tham gia** | Dòng đó ghi "Bạn không tham gia" | [ ] |
| C6.3 | Có hơn 5 bill → link "Xem cả N bill" | Tới `/groups/<id>/bills`, 20 bill mỗi trang, có "Trang trước/Trang sau" khi nhiều hơn 20 | [ ] |
| C6.4 | Bấm vào một bill | Trang chi tiết: tổng tiền lớn, ngày, người trả, kiểu chia, người tạo, phần từng người, ai nợ ai | [ ] |
| C6.5 | Mở `/groups/<id>/bills?page=999` | "Trang này không còn bill nào." (không lỗi) | [ ] |

### C7. Sửa bill và phân quyền

An tạo bill `Siêu thị`. Bình **không** phải người tạo.

| # | Việc làm | Kết quả đúng | Đã thử |
|---|---|---|---|
| C7.1 | An mở bill → "Sửa bill", đổi tên và số tiền, lưu | Chi tiết cập nhật; phần chia tính lại | [ ] |
| C7.2 | An sửa liên tiếp **2 lần** không tải lại trang | Cả hai lần đều lưu được (không báo "có người sửa") | [ ] |
| C7.3 | Bình mở bill của An | Thấy chi tiết, **không có** nút "Sửa bill" và "Xóa bill" | [ ] |
| C7.4 | Bình gõ tay địa chỉ `/bills/<id>/edit` | Bị chuyển về trang chi tiết | [ ] |
| C7.5 | Bình tạo bill của mình; An (trưởng nhóm) mở | An **có** nút Sửa và Xóa (trưởng nhóm sửa được mọi bill) | [ ] |
| C7.6 | **Hai tab cùng sửa:** mở bill của An ở tab 1 và tab 2 (đều ở trang sửa). Tab 1 đổi tên và lưu. Tab 2 đổi tên khác và lưu | Tab 2 báo: "Bill vừa được người khác sửa. Hãy tải lại trang rồi sửa tiếp." | [ ] |
| C7.7 | Tab 2 tải lại trang | Thấy tên mới từ tab 1 | [ ] |

### C8. Xóa bill

| # | Việc làm | Kết quả đúng | Đã thử |
|---|---|---|---|
| C8.1 | Ở chi tiết bill bấm "Xóa bill" | Hiện câu hỏi xác nhận ngay tại chỗ, con trỏ bàn phím nằm ở "Giữ lại" | [ ] |
| C8.2 | Bấm "Giữ lại" | Câu hỏi biến mất, bill còn nguyên, con trỏ về "Xóa bill" | [ ] |
| C8.3 | "Xóa bill" → "Xóa hẳn" | "Đã xóa bill", về danh sách; bill biến mất khỏi danh sách và trang nhóm | [ ] |
| C8.4 | Mở lại địa chỉ bill vừa xóa | Trang 404 | [ ] |

---

## D. Ảnh hóa đơn

Mở chi tiết một bill bạn là người tạo.

| # | Việc làm | Kết quả đúng | Đã thử |
|---|---|---|---|
| D1 | Bill chưa có ảnh | Mục "Ảnh hóa đơn": "Chưa có ảnh hóa đơn." và nút "Thêm ảnh" | [ ] |
| D2 | "Thêm ảnh" → chọn ảnh JPEG | "Đã lưu ảnh hóa đơn"; ảnh hiện trong khung; nút đổi thành "Đổi ảnh" và "Xóa ảnh" | [ ] |
| D3 | Bấm vào ảnh | Mở ảnh ở tab mới | [ ] |
| D4 | "Đổi ảnh" → chọn PNG | Ảnh mới hiện ngay (không còn ảnh cũ) | [ ] |
| D5 | Chọn file `.svg` | Báo: chỉ nhận ảnh JPEG, PNG hoặc WebP | [ ] |
| D6 | Chọn file lớn hơn 5 MB | Báo: ảnh lớn hơn 5 MB | [ ] |
| D7 | Chọn `giadoi.jpg` (văn bản đổi đuôi) | Báo: không đọc được ảnh này; ảnh cũ (nếu có) vẫn còn | [ ] |
| D8 | "Xóa ảnh" → "Giữ lại" | Ảnh còn nguyên | [ ] |
| D9 | "Xóa ảnh" → "Xóa hẳn" | "Đã xóa ảnh hóa đơn"; quay về "Chưa có ảnh hóa đơn."; con trỏ ở nút "Thêm ảnh" | [ ] |
| D10 | Tạo bill mới, ở form **chọn ảnh** ở ô "Ảnh hóa đơn (không bắt buộc)" rồi lưu | Chi tiết bill có sẵn ảnh | [ ] |
| D11 | Ở form tạo, chọn file `.svg` | Báo lỗi ngay dưới ô, file không được giữ lại | [ ] |
| D12 | Bình (không phải người tạo) mở bill có ảnh | **Thấy** ảnh, **không có** nút Thêm, Đổi, Xóa ảnh | [ ] |
| D13 | An (trưởng nhóm) đổi ảnh của bill do Bình tạo | Được | [ ] |
| D14 | Chi (người ngoài) mở địa chỉ ảnh `/api/bills/<id>/receipt` | Trả JSON lỗi 404 | [ ] |
| D15 | Chưa đăng nhập, mở địa chỉ ảnh đó | Trả lỗi 401 | [ ] |
| D16 | Chụp ảnh **dọc** bằng điện thoại rồi tải lên | Ảnh đứng đúng chiều (không bị nằm ngang); trang không giật khi ảnh tải xong | [ ] |
| D17 | Xem thư mục `storage/uploads/receipts/` trên máy | File tên dạng `xxxxxxxx-xxxx-….webp`, không phải tên gốc; đổi ảnh thì file cũ biến mất | [ ] |

---

## E. Bảo mật (thử những gì người dùng xấu có thể làm)

| # | Việc làm | Kết quả đúng | Đã thử |
|---|---|---|---|
| E1 | Chi (đã đăng nhập, không trong nhóm) mở `/bills/<id>` của bill trong nhóm An | 404 | [ ] |
| E2 | Chi mở `/groups/<id>/bills`, `/groups/<id>/bills/new` | 404 | [ ] |
| E3 | Mở `/bills/khongtontai` | 404, **cùng nội dung** với E1 (không phân biệt được bill có thật hay không) | [ ] |
| E4 | Chưa đăng nhập, mở `/groups/<id>` | Chuyển tới đăng nhập | [ ] |
| E5 | Đăng nhập xong khi đang ở link `/join/<mã>` | Quay lại đúng trang lời mời | [ ] |
| E6 | Gắn `?next=https://trang-la.com` vào trang đăng nhập rồi đăng nhập | Vào trang chủ của app, **không** nhảy sang trang lạ | [ ] |
| E7 | Xem mã nguồn trang (Ctrl+U) hoặc tab Application → Cookies | Cookie `sid` có cờ **HttpOnly**; không thấy mật khẩu hay mã băm ở đâu | [ ] |
| E8 | Đổi mật khẩu ở cửa sổ A, cửa sổ B (cùng tài khoản) | B bị đăng xuất (đã thử ở A10) | [ ] |

---

## F. Giao diện trên điện thoại và máy tính

Thử ở 3 khổ: điện thoại (~390 px), máy tính bảng (~768 px), máy tính (≥1280 px). Trong Chrome: F12 → biểu tượng điện thoại. **Nên thử thêm trên điện thoại thật** (tiêu chí nghiệm thu M4.2).

| # | Việc làm | Kết quả đúng | Đã thử |
|---|---|---|---|
| F1 | Mọi trang ở 390 px | Không có thanh cuộn ngang | [ ] |
| F2 | Form bill ở 390 px, chọn "Số tiền" hoặc "Phần trăm" | Ô nhập nằm dưới tên người, không chồng lên tên | [ ] |
| F3 | Gõ số tiền trên điện thoại thật | Hiện bàn phím **số** | [ ] |
| F4 | Bấm Tab liên tục trong form bill | Con trỏ đi lần lượt qua các ô, thấy viền focus rõ ở mỗi ô | [ ] |
| F5 | Tên nhóm hoặc tên bill rất dài (60 ký tự không dấu cách) | Không tràn khỏi màn hình | [ ] |
| F6 | Nút "Sửa bill", "Mở nhóm"… (dạng link) | Có viền giống các nút khác | [ ] |

---

## G. Các ca dễ lỗi nên thử thêm

1. **Bình rời nhóm rồi bill khóa tiền (BR8):** làm theo mục H5 (tất toán, Bình rời), rồi mở bill cũ có Bình: đổi tiền phải bị chặn, đổi tên thì được.
2. **Vào nhóm bằng mã ở hai tab cùng lúc:** vẫn chỉ có một dòng thành viên.
3. **Tải lại trang giữa chừng khi đang nhập form bill:** mất dữ liệu đã nhập (chưa có cảnh báo; ghi nhận, không phải lỗi).
4. **Dán link mời kiểu `http://localhost:3000/join/ABCDEFGH?x=1#y`** vào ô "Mã hoặc link mời": vẫn lấy đúng mã.

---

## H. Thanh toán, sổ nợ, thành viên (M5)

Chuẩn bị: 3 tài khoản An (trưởng nhóm), Bình, Chi cùng một nhóm (dùng 3 cửa sổ ẩn danh). An thêm bill 300.000 ₫, An trả, chia đều 3 người.

**H1. Sổ nợ ba trạng thái**
1. Đăng nhập Bình, mở nhóm: thấy "Bạn đang nợ 100.000 ₫" màu đỏ và dòng "Bạn trả An 100.000 ₫" có nút [Trả].
2. Đăng nhập An: "Bạn được nợ 200.000 ₫" màu xanh, hai dòng "Bình trả bạn", "Chi trả bạn", mỗi dòng có [Nhắc].
3. Khối ô li bên dưới có lề đỏ, mục "Để cả nhóm hết nợ" và "Số dư từng người". Trang chủ hiện cùng số dư cạnh tên nhóm.
4. Điện thoại: hai tab Sổ nợ, Bill (tab mặc định là Sổ nợ). Màn rộng: hiện cả hai cột.

**H2. [Nhắc] và [Trả]**
1. An bấm [Nhắc] cạnh Bình: có thông báo "Đã sao chép lời nhắc"; dán vào đâu đó ra câu có tên Bình, số tiền, tên nhóm. Không có gì được gửi đi.
2. Bình bấm [Trả]: form mở sẵn người nhận An và số 100.000. Bấm "Ghi nhận": quay về nhóm, Bình thấy "Bạn đã hết nợ".
3. Sửa địa chỉ thành `/groups/<id>/payments/new?to=abc&amount=-5`: ô số tiền để trống, không lỗi.

**H3. Trả dư và kiểm lỗi**
1. Chi (đang nợ 100.000) ghi chuyển An 150.000, bấm "Ghi nhận": form **chưa lưu**, hiện câu hỏi "…nhiều hơn số đó… Bạn vẫn muốn ghi nhận?", focus ở "Sửa số tiền". Vào lịch sử: chưa có khoản nào của Chi.
2. Bấm "Sửa số tiền": câu hỏi tắt, con trỏ về ô số tiền. Bấm "Ghi nhận" lại rồi gõ đổi số: câu hỏi tự tắt.
3. Nhập 150.000, "Ghi nhận", rồi "Vẫn ghi nhận": khoản được ghi, Chi thành "Bạn được nợ 50.000".
4. Chọn người nhận là chính mình, hoặc để trống số tiền: báo lỗi ngay ở ô, focus nhảy về ô lỗi.

**H4. Lịch sử, sửa, xóa**
1. Mở "Xem lịch sử thanh toán". Bình chỉ thấy Sửa, Xóa ở khoản của mình, không thấy ở khoản của Chi.
2. Sửa ghi chú khoản của Bình, lưu: ghi chú hiện ở lịch sử.
3. An (người nhận) xóa khoản của Chi: bấm Xóa, thấy hỏi xác nhận, focus ở nút "Giữ lại"; bấm "Xóa hẳn": khoản biến mất, số dư tính lại.
4. Xóa bill 300.000 ở trang chi tiết bill: số dư của cả nhóm đổi theo (không còn nợ từ bill đó).

**H5. Rời nhóm, xóa thành viên, chuyển quyền, xóa nhóm**
1. Bình còn nợ bấm "Rời nhóm" rồi xác nhận: bị chặn, thông báo nêu số tiền. Trưởng nhóm cũng có nút "Rời nhóm" nhưng luôn bị từ chối: thông báo bảo chuyển quyền trước.
2. An bấm "Xóa khỏi nhóm" Bình khi Bình còn nợ: bị chặn, thông báo nêu số tiền.
3. An bấm "Xóa nhóm" khi còn nợ: bị chặn ("Còn N người chưa hết nợ").
4. Tất toán hết (làm theo các dòng "Để cả nhóm hết nợ"). Bình rời nhóm: về trang chủ, nhóm biến mất; mở lại link nhóm thấy trang 404.
5. An "Chuyển quyền" cho Chi: An thành thành viên thường (có "Rời nhóm", không có "Xóa nhóm"); Chi thành trưởng nhóm.
6. An rời nhóm. Chi ở một mình bấm "Rời nhóm": bị từ chối, thông báo "Hãy xóa nhóm thay vì rời nhóm" (Q12); bấm "Xóa nhóm": nhóm biến mất, mã mời cũ báo không tìm thấy.

---

## I. Thống kê và trang chủ (M6)

Chuẩn bị: một nhóm có hai người, vài bill ở các tháng khác nhau (chọn ngày ở quá khứ), một thanh toán.

1. Ở trang nhóm bấm "Xem thống kê chi tiêu". Thấy tổng chi tiêu, biểu đồ cột theo tháng, mục "Nổi bật", bảng "Theo thành viên".
2. Tổng chi tiêu bằng tổng các bill, **không** cộng tiền thanh toán. Thử ghi một thanh toán: tổng và biểu đồ không đổi, nhưng "Hiện đang nợ nhiều nhất" đổi.
3. Đổi "Từ tháng", "Đến tháng", bấm "Xem": số liệu và địa chỉ (`?from=…&to=…`) đổi. "Hiện đang nợ nhiều nhất" không đổi theo khoảng tháng.
4. Bấm "3 tháng gần nhất", "12 tháng gần nhất". Chọn khoảng không có bill: có dòng "Chưa có bill nào trong khoảng này".
5. Sửa địa chỉ thành `?from=2027-13`: trang vẫn mở, báo khoảng không hợp lệ và xem 6 tháng gần nhất.
6. Rê chuột (hoặc chạm) vào một cột: hiện số tiền đầy đủ. Thu hẹp cửa sổ còn 360px: biểu đồ không tràn, đủ nhãn tháng.
7. Xóa một bill: quay lại trang thống kê, tổng giảm đúng số tiền bill đó.
8. Trang chủ: mỗi nhóm có dòng "Bạn đã tiêu …" (tổng phần bạn phải chịu), mục "Khoản nợ nổi bật" có [Trả] hoặc [Nhắc], mục "Bill mới nhất" có "Phần bạn …". Rời khỏi một nhóm: nhóm và bill của nhóm đó biến khỏi trang chủ.

---

## Ghi lại kết quả

Khi thử, ghi lại mục **không khớp**: số mục (ví dụ `C7.6`), bạn đã làm gì, bạn thấy gì, và chụp màn hình nếu được. Gửi cho mình, mình sửa theo từng mục. Mục nào khớp với mô tả mà bạn thấy chưa hợp lý (chữ khó hiểu, bố cục lạ) thì cũng ghi lại, vì đó là lỗi về trải nghiệm chứ không phải lỗi code.
