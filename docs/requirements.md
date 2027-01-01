# Đặc tả yêu cầu phần mềm (SRS): Hệ thống chia sẻ chi phí nhóm cho sinh viên

Phiên bản 1.0, ngày 2026-12-14, trạng thái **đã duyệt**.
Nguồn yêu cầu: `D:\project1\topic\de3.pdf` và các quyết định của chủ đề tài ghi trong mục 9.

## 1. Mục tiêu nghiệp vụ
Sinh viên thường xuyên có những khoản chi chung: ăn uống, tiền điện phòng trọ, đi chơi. Một người trả trước rồi những người khác trả lại sau. Việc ghi nợ bằng tin nhắn hay sổ tay dễ sai và dễ gây tranh cãi. Hệ thống cần:
- G1. Ghi nhận bill chung và các lần trả tiền giữa thành viên.
- G2. Tự động tính và luôn hiển thị đúng ai nợ ai, bao nhiêu.
- G3. Cho tra cứu lịch sử bill, lịch sử thanh toán và xem thống kê chi tiêu.
- G4. Dễ dùng trên điện thoại, hợp với sinh viên.

## 2. Phạm vi
- **Trong phạm vi (đợt này):** toàn bộ chức năng bắt buộc của đề (mục 4).
- **Hoãn lại:** các tính năng mở rộng. Chỉ bàn tiếp khi phần bắt buộc đã xong (mục 7).
- **Ngoài phạm vi:**
  - Thanh toán thật qua ngân hàng hoặc ví điện tử.
  - Nhiều loại tiền: chỉ dùng VND.
  - Nhiều người cùng trả một bill.
  - Ứng dụng di động native: chỉ làm web responsive.
  - Triển khai lên cloud.

## 3. Người dùng và vai trò
| Vai trò | Mô tả | Quyền chính |
|---|---|---|
| Khách | Chưa đăng nhập | Đăng ký, đăng nhập. Mở link mời thì được đưa tới trang đăng nhập |
| Người dùng | Đã đăng nhập | Sửa hồ sơ, tạo nhóm, vào nhóm bằng link hoặc mã mời, xem các nhóm của mình |
| Thành viên nhóm | Người dùng đang ở trong nhóm | Xem mọi dữ liệu của nhóm, tạo bill, tạo thanh toán mà mình là người trả hoặc người nhận (Q8), sửa hoặc xóa bill và thanh toán do mình tạo |
| Trưởng nhóm | Người tạo nhóm, **hoặc người được chuyển quyền** | Mọi quyền của thành viên, cộng thêm: đổi tên nhóm, xóa thành viên, sửa hoặc xóa mọi bill trong nhóm |

Người không ở trong nhóm không xem được bất kỳ dữ liệu nào của nhóm đó.

## 4. Yêu cầu chức năng

### 4.1 Tài khoản (FR-A)
- FR-A1: Đăng ký bằng email, mật khẩu và tên hiển thị. Số điện thoại là tùy chọn, chỉ lưu trong hồ sơ.
- FR-A2: Đăng nhập bằng email và mật khẩu. Đăng xuất.
- FR-A3: Cập nhật hồ sơ: tên, số điện thoại, ảnh đại diện. Đổi mật khẩu.
- FR-A4: Email là duy nhất trong hệ thống.

### 4.2 Nhóm và thành viên (FR-G)
- FR-G1: Tạo nhóm với tên nhóm. Người tạo trở thành trưởng nhóm.
- FR-G2: Đổi tên nhóm (chỉ trưởng nhóm).
- FR-G3: Mời thành viên bằng link hoặc mã mời. **Chỉ người đã có tài khoản mới vào được nhóm.** Chưa có tài khoản thì phải đăng ký trước.
- FR-G4: Xem danh sách thành viên.
- FR-G5: Trưởng nhóm xóa thành viên khỏi nhóm. **Chỉ xóa được khi số dư của người đó = 0.** Đây là xóa mềm: lịch sử của người đó được giữ nguyên.
- FR-G6: Một người có thể tham gia nhiều nhóm.

### 4.3 Bill (FR-B)
- FR-B1: Tạo bill gồm các thông tin:
  - tên bill và mô tả
  - ngày phát sinh
  - tổng tiền (VND, số nguyên > 0)
  - người trả (một người)
  - danh sách người tham gia
  - kiểu chia
- FR-B2: Đính kèm ảnh hóa đơn (tùy chọn).
- FR-B3: Ba kiểu chia:
  - **Đều:** T / |S|, phần dư được phân cho đủ tổng.
  - **Theo số tiền:** nhập tay từng người, hoặc chọn theo từng món.
  - **Theo %:** tổng phải bằng 100%.
- FR-B4: Chỉ ai tham gia mới phải chịu phần chia. Người trả có thể không tham gia, ví dụ khi trả hộ.
- FR-B5: Sửa hoặc xóa bill. Quyền này chỉ có người tạo bill và trưởng nhóm. Xóa là xóa mềm, công nợ được tính lại ngay.
- FR-B6: Xem danh sách bill của nhóm và chi tiết từng bill, gồm phần của mỗi người.

### 4.4 Công nợ và thanh toán (FR-D)
- FR-D1: Hiển thị số dư ròng của từng thành viên trong nhóm.
- FR-D2: Hiển thị "ai nợ ai, bao nhiêu" (UC3 của đề) dưới dạng gợi ý thanh toán, tính bằng thuật toán tham lam trên số dư ròng (Q7). Màn chi tiết bill hiện nợ theo cặp của riêng bill đó.
- FR-D3: Ghi nhận thanh toán "X đã trả Y số tiền Z". **Công nợ cập nhật ngay**, không chờ người nhận xác nhận.
- FR-D3b: Chỉ người trả, người nhận hoặc trưởng nhóm mới được tạo một khoản thanh toán (Q8).
- FR-D6: Sửa hoặc xóa khoản thanh toán. Quyền này có người tạo khoản đó và trưởng nhóm. **Người nhận** cũng được xóa (nếu bị ghi sai). Xóa là xóa mềm, công nợ được tính lại ngay.
- FR-D4: Xem lịch sử thanh toán: ngày giờ, người trả, người nhận, số tiền, ghi chú.
- FR-D5: Thanh toán không bao giờ làm thay đổi hay xóa bill gốc.

### 4.5 Thống kê (FR-S)
- FR-S1: Tổng chi tiêu của nhóm, tức tổng tiền các bill. Không cộng các lần thanh toán.
- FR-S2: Chi tiêu theo tháng (biểu đồ).
- FR-S3: Thành viên trả nhiều nhất (tổng bill đã trả) và thành viên còn nợ nhiều nhất.
- FR-S4: Thống kê theo thành viên: với mỗi người, tổng đã trả (tiền bill mình trả) và tổng đã tiêu (tổng phần mình chịu), lọc được theo tháng.
- FR-S5: Thống kê theo nhóm: trên trang chủ, tổng chi tiêu của chính người dùng trong từng nhóm. *(Diễn giải cho cụm "theo nhóm" trong UC5 của đề.)*
- FR-S6: Trang chủ có danh sách nhóm, công nợ nổi bật và các bill mới nhất.

## 5. Quy tắc nghiệp vụ
- BR1: Tiền là số nguyên VND. Không có số lẻ.
- BR2: Với mọi bill, tổng phần chia của mọi người = tổng tiền bill.
- BR3: Số dư ròng của u = tổng bill u đã trả − tổng phần u phải chịu + tổng tiền u đã chuyển đi − tổng tiền u đã nhận. Tổng số dư ròng của cả nhóm luôn = 0.
- BR4: Công nợ không được lưu thành bảng riêng. Nó luôn được tính ra từ bill và các lần thanh toán.
- BR5: Người trả, người tham gia, người chuyển và người nhận tiền đều phải đang là thành viên nhóm.
- BR6: Một khoản thanh toán phải có số tiền > 0, và người chuyển khác người nhận.
- BR7: Ghi bill cùng các phần chia của nó trong một transaction. Hoặc lưu được hết, hoặc không lưu gì.
- BR8 *(rút ra khi thiết kế)*: Bill hoặc thanh toán có dính một thành viên đã rời nhóm thì chỉ được sửa tên, mô tả, ngày và ảnh. Không được đổi số tiền hay xóa. Lý do: người đã rời phải giữ số dư = 0.
- BR9 *(rút ra khi thiết kế)*: Không có phần chia 0 ₫. Vì vậy chia đều yêu cầu tổng tiền T ≥ số người tham gia, và chia theo % thì không ai được 0%.
- BR10 *(rút ra khi thiết kế)*: Phần dư khi làm tròn được cộng cho người trả trước (nếu người trả có tham gia), sau đó tới các người khác theo thứ tự cố định. Như vậy người nợ không phải gánh phần làm tròn.
- BR11 *(rút ra khi thiết kế)*: Khi hai người cùng sửa một bill hoặc thanh toán, người lưu sau sẽ được báo "dữ liệu đã thay đổi, hãy tải lại" (kiểm tra version, trả 409).
- BR12 *(rút ra khi thiết kế)*: Khi sửa bill, BR5 chỉ áp dụng cho người trả và người tham gia **mới thêm vào**.
- BR13 *(rút ra khi thiết kế)*: Thành viên đã rời vào lại bằng mã mời thì được kích hoạt lại với vai trò thành viên thường.

## 6. Yêu cầu phi chức năng
| Mã | Yêu cầu |
|---|---|
| NFR-1 Dùng được | Ưu tiên mobile (từ 360px), có bố cục cho tablet và desktop. Giao diện tiếng Việt. Thao tác chính (thêm bill, ghi nhận trả tiền) xong trong tối đa 3 bước |
| NFR-2 Truy cập | Đạt WCAG AA về độ tương phản. Dùng được bằng bàn phím. Nợ / được nợ không phân biệt chỉ bằng màu |
| NFR-3 Bảo mật | Mật khẩu băm (bcrypt/argon2). Phiên đăng nhập dùng cookie httpOnly. Mọi API kiểm tra quyền thành viên phía server. Kiểm tra dữ liệu vào bằng schema. Ảnh upload giới hạn loại file và dung lượng |
| NFR-4 Nhất quán | Dùng transaction khi ghi bill. Có ràng buộc CHECK trong CSDL. Có unit test cho phần tính nợ, kiểm tra các bất biến BR2 và BR3 |
| NFR-5 Hiệu năng | Trang nhóm tải dưới 1 giây với dữ liệu mẫu (vài trăm bill), chạy local |
| NFR-6 Triển khai | Chạy local. PostgreSQL chạy bằng Docker Compose. Ảnh lưu trên ổ đĩa local. Có script tạo dữ liệu mẫu |
| NFR-7 Bảo trì | Mã TypeScript. Tầng nghiệp vụ (service) tách riêng khỏi UI và route. Tài liệu được cập nhật cùng lúc với code |

## 7. Tính năng mở rộng (HOÃN, nhắc lại sau khi xong phần bắt buộc)
Theo yêu cầu của chủ đề tài: khi toàn bộ FR ở mục 4 đã xong, nhắc lại để chọn làm tiếp.
- Gợi ý tối ưu thanh toán nâng cao. Bản cơ bản đã có trong FR-D2.
- Xác nhận hoặc bình luận bill. ERD đã chừa sẵn.
- Link/QR mời vào nhóm, bản có QR. Link và mã mời đã có trong FR-G3.
- Nhắc nợ qua thông báo hoặc email.
- Quỹ nhóm.
- OCR hóa đơn.
- Nhiều người cùng trả một bill (bảng `BillPayer`).

## 8. Ràng buộc
- Thời hạn: khoảng **3 tuần** tính từ 2026-12-14, tức khoảng 2027-01-04. **Một người** làm.
- Đề không bắt buộc công nghệ, nhưng yêu cầu "xây dựng backend xử lý nghiệp vụ". Vì vậy tầng service và API (route handler / server action) phải tách riêng khỏi UI, để chỉ ra được rõ trong báo cáo.
- Stack đã chọn: Next.js (TypeScript), shadcn/ui, Prisma, PostgreSQL.
- Sản phẩm nộp theo đề:
  - báo cáo phân tích và thiết kế
  - CSDL và mã nguồn
  - giao diện demo kèm dữ liệu mẫu

## 9. Các quyết định đã chốt (2026-12-14)
| Vấn đề | Quyết định |
|---|---|
| Thành viên chưa có tài khoản | Không hỗ trợ. Chỉ mời người đã có tài khoản |
| Xác nhận khi thanh toán | Không cần. Công nợ cập nhật ngay |
| Quyền sửa/xóa bill | Người tạo bill và trưởng nhóm |
| Đăng nhập | Email + mật khẩu |
| Triển khai | Local + Docker |
| Tính năng mở rộng | Hoãn tới khi xong phần bắt buộc |
| Số người trả mỗi bill | Một người |

## 10. Câu hỏi còn mở (đề xuất mặc định, cần xác nhận)
| # | Câu hỏi | Mặc định đề xuất |
|---|---|---|
| Q0 | Ngày nộp hoặc bảo vệ chính xác? | **Đã chốt:** khoảng 3 tuần, tức khoảng 2027-01-04 |
| Q1 | Nhóm làm đồ án mấy người? | **Đã chốt:** 1 người (làm cùng Claude) |
| Q2 | Ai được xóa hoặc sửa một khoản thanh toán đã ghi? | **Đã chốt:** người tạo khoản đó và trưởng nhóm. Xóa mềm |
| Q3 | Xóa thành viên còn nợ hoặc còn được nợ thì sao? | **Đã chốt:** chặn lại, phải tất toán trước (số dư = 0) |
| Q4 | Trưởng nhóm có rời nhóm hay chuyển quyền được không? | **Đã chốt (mặc định đã duyệt):** Được chuyển quyền cho thành viên khác rồi mới rời |
| Q5 | Thành viên tự rời nhóm được không? | **Đã chốt (mặc định đã duyệt):** Được, nếu số dư bằng 0 |
| Q7 | Hiển thị "ai nợ ai" bằng cách nào? | **Đã chốt:** gợi ý tham lam trên số dư ròng (coi như làm luôn mở rộng II.1). Màn chi tiết bill vẫn hiện nợ theo cặp |
| Q6 | Trả dư (trả nhiều hơn số đang nợ)? | **Đã chốt (sửa 2027-01-01 theo yêu cầu chủ đề tài):** Cho phép, nhưng **phải xác nhận trước khi lưu**: form hỏi "Bạn vẫn muốn ghi nhận?", chưa xác nhận thì server từ chối và không ghi gì. Khi đó chiều nợ đảo lại |
| Q8 | Ai được tạo một khoản thanh toán? | **Đã chốt:** người trả, người nhận hoặc trưởng nhóm. Người nhận được xóa khoản đó nếu ghi sai |
| Q9 | Bill chia theo món được lưu thành kiểu EXACT, nên trong danh sách chỉ hiện "chia theo số tiền". Chấp nhận, hay thêm kiểu `ITEMIZED`? | **Đã chốt (mặc định đã duyệt):** Chấp nhận EXACT, vì không phải thêm bảng |
| Q10 | Nút [Nhắc] trong MVP làm gì? | **Đã chốt (mặc định đã duyệt):** Sao chép hoặc chia sẻ một câu nhắc soạn sẵn. Nhắc tự động thuộc phần mở rộng |
| Q11 | Trưởng nhóm có xóa được cả nhóm không? | **Đã chốt (2027-01-01):** Được, xóa mềm (`Group.deletedAt`), chỉ trưởng nhóm, và chỉ khi **mọi số dư = 0**. Sau đó nhóm là 404 với tất cả, mã mời hết dùng được |
| Q12 | Trưởng nhóm ở một mình bấm "Rời nhóm"? | **Đã chốt (2027-01-01):** Vẫn từ chối (409 `OWNER_MUST_TRANSFER`), thông báo gợi ý dùng "Xóa nhóm" |
