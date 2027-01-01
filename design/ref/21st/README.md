# Code tham khảo lấy từ 21st.dev (2026-12-14)

Hai component dưới đây chỉ để **tham khảo**. Không import thẳng vào app. Khi code sẽ viết lại theo token vở ô li và nghiệp vụ VND.

## Expense Splitter (`expense-splitter/`)
- Nguồn: https://21st.dev/@infiniterraetincelle/components/expense-splitter (PrequelUI Animate, giấy phép MIT)
- Phụ thuộc: `motion`, `lucide-react`

**Giữ lại (cấu trúc và hành vi)**
- Chia theo món: mỗi món bật/tắt từng người bằng nút có `aria-pressed`, kèm 2 nút tắt "Mọi người" và "Bỏ chọn". Dùng cho kiểu chia "Số tiền" mà vẫn đúng ví dụ trong đề (A ăn 80k, B 70k, C 100k). Kết quả cuối vẫn lưu thành `BillShare.amount`, với `splitType = EXACT`.
- Chọn người trả bằng chip.
- Tổng tiền từng người cập nhật ngay khi bật/tắt.
- Cảnh báo khi còn món chưa gán cho ai, và chặn lưu cho tới khi gán hết.
- Nhóm radio điều khiển được bằng phím mũi tên và Home/End.
- Vùng `aria-live` đọc thông báo cho trình đọc màn hình.

**Bỏ hoặc sửa**
- Tính tiền bằng số thực (`amount / n`, `toFixed(2)`). Đổi sang số nguyên VND và chia phần dư cho đủ tổng.
- Tip và thuế: bỏ. Bill sinh viên hầu như không có.
- Trạng thái "Settled" chỉ nằm trong component. Ở app của mình, trả nợ được ghi bằng `Payment` và hiện ở màn Sổ nợ.
- Phần nhìn: card bo tròn có bóng, chấm màu cho từng người, nhãn IN HOA, meta nối bằng " · ", chữ 8–10px (quá nhỏ). Thay hết bằng token đã duyệt, chữ tối thiểu 13px.

## Money Input (`money-input/`)
- Nguồn: https://21st.dev/@kuratlielia/components/money-input (gốc từ uiarc.dev)
- Phụ thuộc: `motion`, `lucide-react`
- **Thiếu file**: component import `money-input-utils/money-input.module.css`, nhưng 21st không trả kèm file này, nên không chạy nguyên được.

**Giữ lại (ý tưởng và thuật toán)**
- Tự chèn dấu chấm phân cách nghìn ngay khi gõ, con trỏ không bị nhảy. Xem `sanitize()` và `positionAfter()`.
- Xử lý khi dán (paste) chuỗi có ký tự lạ.
- Số dài thì tự thu nhỏ chữ cho vừa ô, không cuộn ngang.
- Chip cộng nhanh. Đổi thành +10k / +50k / +100k.
- `inputMode="numeric"` để mở bàn phím số trên điện thoại.

**Bỏ**
- Nhiều loại tiền và menu chọn loại tiền. App chỉ dùng VND.
- Phần lẻ xu ("ghost cents"). VND không có số lẻ.
- Bộ token Geist/Inter đi kèm.

⇒ Sẽ viết component riêng `VndInput`, khoảng 100–150 dòng, chỉ cho VND, dựa trên thuật toán giữ vị trí con trỏ ở trên.
