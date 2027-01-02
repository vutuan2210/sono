# Đề 3 — Hướng hình ảnh (đã duyệt 2026-12-14)

**Chủ đề:** sổ ghi nợ của sinh viên ở trọ, ở KTX.
**Người dùng:** sinh viên 18–23 tuổi, chủ yếu dùng điện thoại, thường mở app ngay sau bữa ăn hay khi tới hạn đóng tiền điện.
**Việc chính của giao diện:** trả lời trong 2 giây câu hỏi "mình đang nợ ai, ai nợ mình, bao nhiêu", rồi bấm trả.

## Ý tưởng: vở ô li và bút bi xanh
Trước khi có app, sinh viên ghi nợ trong vở ô li bằng bút bi xanh, khoản nào sai thì gạch bút đỏ. Mình lấy chất liệu này làm ngôn ngữ hình ảnh, nhưng **chỉ dùng mạnh ở một chỗ: màn sổ nợ của nhóm**. Ở đó lưới ô li mờ làm nền và lề đỏ là trục chính của danh sách. Các màn còn lại giữ trắng, gọn, có kỷ luật. *(Bản 2 bên dưới mở rộng: cuốn vở 3D xuất hiện thêm ở trang chủ, đăng nhập, trang lỗi, và biểu đồ.)*

### Bản 2 (2027-01-02): cuốn vở 3D
Theo yêu cầu làm đẹp giao diện và dùng hiệu ứng 3D, chất liệu "vở ô li" được dựng thành đồ vật thật:
- **Mỗi nhóm là một cuốn vở** ở trang chủ (`Book`). Tên nhóm và số dư của bạn ghi trên nhãn vở. Rê chuột hoặc Tab tới thì cuốn vở hé bìa.
- **Sổ nợ là trang vở gáy lò xo** (`.notebook`), nghiêng tối đa 3,5 độ theo chuột (`Tilt`).
- **Trang đăng nhập** có cuốn vở lớn tự mở bìa một lần khi vào trang.
- **Nút nổi** có cạnh dưới 3px, bấm thì lún xuống. **Cột biểu đồ** là hình hộp, mặt trước vẫn đúng giá trị trên trục.
- **Khung trang:** dải mực xanh ở đầu (`PageTop`), nội dung nằm trên các tờ giấy (`sheet`) đặt trên mặt bàn màu `#ECE9F8`.
- Toàn bộ là CSS 3D, không thêm thư viện. Người chọn "giảm chuyển động" thấy cuốn vở đứng yên.

Ba điểm này **thay** quy tắc cũ bên dưới: được đổ bóng cho vở, tờ giấy và nút; nền trang là mặt bàn chứ không phải màu Giấy; bìa vở có thêm bốn màu (xanh ngọc `#2E9C8A`, vàng `#E3A62B`, xanh da trời `#3F8FD2`, tím `#7466C4`), cố ý không có đỏ vì đỏ nghĩa là nợ. Màu bìa tính từ id nhóm (`coverOf`), không đổi khi bạn vào hoặc rời nhóm khác.

## Màu (6 giá trị)
| Tên | Hex | Vai trò |
|---|---|---|
| Giấy | `#FCFCFE` | Nền. Trắng hơi lạnh như giấy vở, **không** phải màu kem |
| Chì | `#2B2D36` | Chữ chính |
| Chì nhạt | `#646876` | Chữ phụ, ngày tháng (≈5.4:1 trên nền Giấy) |
| Mực xanh | `#2340A8` | Màu chính: nút, link, số tiền **người khác nợ bạn** |
| Bút đỏ | `#B8261C` | Số tiền **bạn nợ**, lỗi, lề sổ (≈6.3:1) |
| Ô li | `#D6D0F0` | Đường lưới, viền, vạch ngăn. Bản đậm hơn `#A99EDB` cho vạch chính |

Nợ hay được nợ **không chỉ phân biệt bằng màu**: luôn có chữ đi kèm ("Bạn nợ" / "Nợ bạn") và mũi tên hướng chuyển tiền ở dạng icon, không gắn vào cuối chữ.

## Chữ
Cả hai font đã kiểm tra có bộ ký tự tiếng Việt trên Google Fonts:
- **Bricolage Grotesque**: chỉ dùng cho tiêu đề nhóm và số dư lớn (`amount-xl`). Nét có cá tính, chữ số rộng, dễ đọc khi lớn.
- **Be Vietnam Pro**: chữ thân, giao diện, và mọi số tiền trong danh sách (đậm 600, `tabular-nums`). Thiết kế riêng cho dấu tiếng Việt.
- Định dạng tiền bằng `Intl.NumberFormat('vi-VN')` và ký hiệu `₫`. Ở số dư lớn, ₫ thu nhỏ còn 0.5em và nâng lên. Ở các chỗ khác, ₫ nằm trên đường chân chữ.

Thang cỡ chữ, theo tỉ lệ ~1.25, line-height khớp lưới 8px:

| Token | Cỡ chữ / line-height | Dùng cho |
|---|---|---|
| `caption` | 13/16 | ngày, ghi chú |
| `body` | 16/24 | chữ thân |
| `title` | 20/24 | tên bill |
| `h2` | 25/32 | |
| `h1` | 31/40 | tên nhóm |
| `amount-xl` | 48/56 | số dư chính |

Không dùng chữ IN HOA cho nhãn. Không dùng monospace.

## Khoảng cách và hình khối
- Lưới **8px** (ô nhỏ của vở ô li), vạch chính mỗi **32px**. Mọi spacing là bội số của 8.
- Bo góc: nút và ô nhập **6px**. Dòng trong sổ nợ **0**, vì là dòng kẻ chứ không phải card. Sheet trên mobile **16px** ở hai góc trên.
- Bóng chỉ dành cho vật có bề dày: cuốn vở, tờ giấy, nút. Gradient chỉ dùng để vẽ giấy và gáy vở, không làm nền trang trí.
- Chuyển động chỉ để phản hồi thao tác. Ví dụ: ghi nhận thanh toán xong thì dòng nợ được gạch ngang bằng một nét bút. Đây là khoảnh khắc chuyển động duy nhất được dàn dựng kỹ. Tôn trọng `prefers-reduced-motion`.

## Wireframe

### 5.5 Sổ nợ nhóm (mobile, ưu tiên số 1)

> **Đã cài ở M5, khác bản vẽ:** nút [Trả] và "Ghi nhận thanh toán" mở **trang riêng** (`/groups/:gid/payments/new`) thay vì sheet trượt (cùng lý do như form bill: có URL, đỡ bẫy focus). Hoạt ảnh gạch nợ chưa làm (mục cắt giảm #1).
```
┌───────────────────────────────┐
│ ‹  Phòng 304 KTX khu B    ⋯   │
│    4 người, 12 bill           │
│                               │
│ Bạn được nợ                   │  ← headline = net(bạn)
│ 62.000 ₫                      │  ← amount-xl, Mực xanh
│ ───────────────────────────── │
│ Tuấn trả bạn 62.000 ₫ [Nhắc]  │  ← mỗi giao dịch liên quan tới bạn một dòng
├┊──────────────────────────────┤  ┊ = lề đỏ, nền lưới ô li mờ
│┊ Để cả nhóm hết nợ            │
│┊ Lan    → Hường     223.000 ₫ │
│┊ Tuấn   → Hường      76.000 ₫ │
│┊ Tuấn   → Minh       62.000 ₫ │
│┊                              │
│┊ Số dư từng người             │
│┊ Hường   được nợ    299.000 ₫ │
│┊ Minh    được nợ     62.000 ₫ │
│┊ Tuấn    đang nợ    138.000 ₫ │  ← Bút đỏ
│┊ Lan     đang nợ    223.000 ₫ │
├───────────────────────────────┤
│ [ Ghi nhận thanh toán ][+ Bill]│  ← thanh dưới, cố định
└───────────────────────────────┘
```

**Ba trạng thái của phần đầu màn hình.** Phần này lấy từ net(bạn), không lấy từ gợi ý thanh toán. Lý do: thuật toán gợi ý có thể đổi người nhận sau một bill không liên quan.
- net > 0: "Bạn được nợ" + số tiền màu Mực xanh. Bên dưới là các dòng "X trả bạn …", mỗi dòng có nút [Nhắc].
- net < 0: "Bạn đang nợ" + số tiền màu Bút đỏ. Bên dưới là các dòng "Bạn trả X …", mỗi dòng có nút [Trả] mở form ghi nhận thanh toán với số tiền điền sẵn.
- net = 0: "Bạn đã hết nợ" màu Chì, không có dòng nào bên dưới.

**Đã chốt:** trên mobile, màn nhóm có 2 tab **Sổ nợ / Bill**. Tab Bill chứa danh sách bill gần đây (màn 5.3). Trên desktop vẫn hiện 3 cột như wireframe.

### 5.4 Tạo bill (mobile, sheet trượt lên)
> **Ghi chú M4 (chờ duyệt):** bản đã code dùng **trang riêng** `/groups/:gid/bills/new` thay cho sheet, cùng bố cục các ô như wireframe dưới đây. Lý do và đánh đổi ghi ở `development-roadmap.md` (tiến độ 2027-01-01). Nếu chủ đề tài muốn đúng sheet thì đổi ở M8.
```
┌───────────────────────────────┐
│ Bill mới                  ✕   │
│ Tên       [Lẩu Thái         ] │
│ Số tiền   [480.000        ₫ ] │  ← bàn phím số, tự chèn dấu chấm
│ Ngày      [Hôm nay, 7/12    ] │
│ Ai trả    (Minh ▾)            │
│ Chia  ┌────┐┌──────┐┌───┐     │  ← 3 ô lớn có icon (học từ Spliteroo)
│       │ Đều││Số tiền││ % │     │
│ ─ Ai tham gia ─────────────── │
│ ☑ Minh          120.000 ₫     │  ← xem trước phần từng người
│ ☑ Hường         120.000 ₫     │
│ ☑ Tuấn          120.000 ₫     │
│ ☑ Lan           120.000 ₫     │
│ Đã chia 480.000 / 480.000 ₫ ✓ │  ← khi lệch: báo bằng Bút đỏ + số lệch
│ [📷 Ảnh hóa đơn]               │
│ [        Lưu bill           ] │
└───────────────────────────────┘
```

### Desktop (≥1024px)
```
┌──────────┬──────────────────────────────┬──────────────┐
│ Nhóm     │ Phòng 304 KTX khu B          │ Sổ nợ        │
│ ▸ P.304  │ Bill gần đây (danh sách)     │ (như mobile, │
│   Lớp K67│  7/12 Lẩu Thái   480.000 ₫   │  cố định bên │
│   CLB    │  5/12 Tiền điện  612.000 ₫   │  phải)       │
└──────────┴──────────────────────────────┴──────────────┘
```
Căn trái toàn bộ. Số tiền căn phải trong cột.

## Lượt 2: rà soát với các lối mòn
| Lối mòn | Bản nháp ban đầu | Đã sửa thành |
|---|---|---|
| Bộ card SaaS: card bo tròn đều, bóng xám, mảng gradient | Ban đầu định làm mỗi khoản nợ một card | Sổ nợ thành các dòng kẻ trên lưới ô li. Bỏ hết bóng, bỏ gradient |
| Font mặc định Inter/Geist, bảng màu zinc của shadcn | Mặc định của shadcn | Ghi đè token trong `globals.css`. Dùng Be Vietnam Pro và Bricolage |
| "Số to + nhãn nhỏ" | "Số dư: +62.000" | Nhãn thành câu nói rõ chiều nợ ("Bạn được nợ" / "Bạn đang nợ"), và ngay dưới là việc cần làm tiếp (ai trả ai, nút Nhắc/Trả) |
| Xanh lá / đỏ kiểu fintech | emerald / rose | Mực xanh / Bút đỏ, lấy từ chất liệu bút bi. Luôn có chữ đi kèm |
| Nhãn IN HOA giãn chữ, meta nối bằng " · ", nút có "→" | | Không dùng. Meta tách dòng ("4 người, 12 bill") |
| Giấy kem + accent terracotta | Có lúc nghĩ tới nền giấy kem | Giấy trắng lạnh, như vở ô li thật |
| Đường kẻ mảnh, bo góc 0 ở khắp nơi (kiểu broadsheet) | Lưới ô li có nguy cơ trượt sang kiểu này | Lưới chỉ xuất hiện ở sổ nợ. Các control vẫn bo 6px |

## Chữ trong giao diện
- Viết hoa đầu câu, động từ rõ nghĩa.
- Tên một hành động giữ nguyên suốt luồng: nút "Ghi nhận thanh toán" thì thông báo là "Đã ghi nhận thanh toán".
- Lỗi nói rõ chuyện gì sai và cách sửa, ví dụ "Còn thiếu 15.000 ₫ chưa chia cho ai".
- Màn trống mời người dùng làm việc tiếp theo, ví dụ "Chưa có bill nào. Thêm bill đầu tiên của nhóm".

## Tham khảo đã xem
**Spliteroo** (Anik Deb, Dribbble shot 24862932), ảnh lưu ở `design/ref/dribbble/shot.jpg`. Chỉ học cấu trúc, không lấy phần nhìn:
- Ô nhập tiền lớn ở đầu form tạo bill, có chip cộng nhanh +10k / +50k / +100k.
- Chọn kiểu chia bằng 3 ô lớn có icon, thay cho segmented control.
- Trang chủ: số dư ở trên, ngay dưới là danh sách khoản cần trả, mỗi dòng có nút [Trả] / [Nhắc]. Khớp với cách "net trước" đã chốt.
- Màn chi tiết bill có thể dùng mép hóa đơn răng cưa. Cân nhắc khi làm, vì sẽ thêm một hình ảnh ẩn dụ thứ hai bên cạnh vở ô li.
- Không theo: nhiều người cùng trả một bill (để làm tính năng mở rộng, cần thêm bảng `BillPayer`), chọn số thành viên bằng chip, chọn loại tiền, bảng màu tím/vàng, hình minh họa.

## Điều hướng và trang (Phase 3, từ review Frontend)
| Route | Màn hình theo đề | Ghi chú |
|---|---|---|
| `/login`, `/register` | 5.1 | Đăng nhập bằng email. Tham số `?next=` chỉ nhận đường dẫn bắt đầu bằng `/` |
| `/` | 5.2 | Danh sách nhóm, số dư và chi tiêu của tôi theo từng nhóm, các bill mới |
| `/groups/[groupId]` | 5.3 + 5.5 | Mobile: 2 tab **Sổ nợ / Bill**. Desktop (≥1024px): 3 cột. Tạo bill và ghi nhận thanh toán mở trong sheet |
| `/groups/[groupId]/bills/[billId]` | chi tiết bill | Phần chia của từng người, nợ theo cặp trong bill này, ảnh hóa đơn |
| `/groups/[groupId]/bills/[billId]/edit` | 5.4 | Trang dự phòng cho việc sửa bill |
| `/groups/[groupId]/payments` | 5.6 | Lịch sử thanh toán |
| `/groups/[groupId]/stats` | 5.7 | Biểu đồ theo tháng, thống kê theo thành viên, top |
| `/groups/[groupId]/members` | quản lý nhóm | Mã mời, đổi tên, xóa thành viên, chuyển quyền, rời nhóm |
| `/profile` | hồ sơ | |
| `/join/[code]` | vào nhóm | GET chỉ hiển thị, bấm "Vào nhóm" mới gọi POST |

Ghi chú:
- Mọi route con dùng chung một tên segment là `[groupId]`.
- Thanh hành động cố định ở đáy màn hình cần `env(safe-area-inset-bottom)`.
- Mọi vùng bấm phải ≥ 44px.

## Component dùng lại
| Component | Việc | Nền shadcn |
|---|---|---|
| `AppShell`, `GroupNav`, `GroupHeader` | Khung trang, cột nhóm, menu ⋯ | DropdownMenu |
| `GroupTabs` (client) | Mobile chuyển qua lại 2 pane, desktop hiện cả hai | — |
| `BalanceHeadline` | 3 trạng thái số dư của bạn, kèm các dòng [Trả]/[Nhắc] | Button |
| `LedgerList`, `TransferRow`, `BalanceRow` | Sổ nợ trên nền lưới ô li, có lề đỏ | — |
| `BillList`, `BillRow`, `BillDetail` | Danh sách và chi tiết bill | — |
| `AmountText` | Định dạng tiền vi-VN + ₫, chữ số đều cột, màu nợ/được nợ | — |
| `VndInput` | Chèn dấu chấm khi gõ, giữ vị trí con trỏ, xử lý dán, chip +10k/+50k/+100k | Input |
| `ResponsiveSheet` | Drawer khi màn hình < 768px, Dialog khi ≥ 768px | Drawer, Dialog |
| `BillForm`, `SplitModePicker` (3 ô icon), `ParticipantToggle`, `ItemSplitter`, `PayerChips` | Form tạo và sửa bill | RadioGroup, Checkbox |
| `PaymentForm` | Ghi nhận thanh toán. Mở từ nút [Trả] thì đã điền sẵn | Input, Textarea |
| `MemberAvatar` | Avatar, có trạng thái "đã rời nhóm" | Avatar |
| `EmptyState`, `ConfirmDelete` | Màn trống, hộp xác nhận xóa | AlertDialog |
| `MonthlyChart` | Cột chi tiêu theo tháng, kèm bảng ẩn cho trình đọc màn hình | Chart |

shadcn cần cài: button, input, textarea, label, checkbox, radio-group, dialog, drawer, alert-dialog, dropdown-menu, avatar, sonner, chart. Ngày luôn hiển thị và nhập theo **DD-MM-YYYY** (`components/date-field.tsx`, `formatYmd`); không dùng `<input type="date">` vì trình duyệt hiện ngày theo ngôn ngữ máy.
