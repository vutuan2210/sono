# Đặc tả REST API

Phiên bản 0.1, ngày 2026-12-14, trạng thái **đã duyệt**. Tổng hợp từ review của Backend Specialist, đã chỉnh cho khớp với `architecture.md` §9.

## 1. Quy ước
| Mục | Quy ước |
|---|---|
| Base path | `/api`. Request và response đều là JSON, riêng upload dùng `multipart/form-data` |
| Xác thực | Cookie `sid`. Thiếu hoặc hết hạn thì trả 401 |
| CSRF | Mọi POST, PUT, PATCH, DELETE đều kiểm header `Origin` khớp với `Host`, nếu không trả 403 |
| Tiền | Số nguyên VND, khoảng 1..1.000.000.000. Không bao giờ dùng float hay chuỗi |
| Ngày giờ | ISO 8601 UTC. `occurredAt` chỉ gồm ngày (`YYYY-MM-DD`). Tham số tháng dạng `YYYY-MM` |
| Lỗi | `{ "error": { "code": "SHARE_SUM_MISMATCH", "message": "Tổng phần chia (290.000 ₫) khác tổng bill (300.000 ₫)", "fields": { "participants": "…" } } }` |
| Cảnh báo | Thao tác vẫn thành công nhưng response có thêm `warnings: [{code, message}]`, ví dụ `OVERPAYMENT` |
| Phân trang | `?page=1&pageSize=20` (tối đa 100). Response `{ items, page, pageSize, total }` |
| Sửa đồng thời | Body của PUT có `version`. Nếu bản ghi đã bị sửa trước đó thì trả 409 `STALE_VERSION` |

| Status | Ý nghĩa |
|---|---|
| 200 / 201 / 204 | Thành công / đã tạo / không có nội dung |
| 400 `VALIDATION_ERROR` | Body sai schema |
| 401 `UNAUTHENTICATED`, `INVALID_CREDENTIALS` | Chưa đăng nhập, hoặc sai thông tin đăng nhập |
| 403 `FORBIDDEN`, `BAD_ORIGIN` | Là thành viên nhưng không đủ quyền; hoặc Origin không khớp |
| 404 `NOT_FOUND` | Không tồn tại, **hoặc người gọi không phải thành viên** nhóm |
| 409 | Xung đột trạng thái: `EMAIL_TAKEN`, `BALANCE_NOT_ZERO`, `OWNER_MUST_TRANSFER`, `BILL_LOCKED_INACTIVE_MEMBER`, `PAYMENT_LOCKED_INACTIVE_MEMBER`, `OVERPAYMENT_NOT_CONFIRMED`, `ALREADY_DELETED`, `STALE_VERSION` |
| 413 / 415 | `FILE_TOO_LARGE` (lớn hơn 5 MB) / `UNSUPPORTED_TYPE` (ảnh sai định dạng, hoặc request có body JSON mà thiếu `Content-Type: application/json`) |
| 422 | Sai nghiệp vụ: `SHARE_SUM_MISMATCH`, `PERCENT_SUM_NOT_100`, `TOTAL_LESS_THAN_PARTICIPANTS`, `INVALID_AMOUNT`, `NO_PARTICIPANTS`, `DUPLICATE_PARTICIPANT`, `ZERO_SHARE`, `NOT_ACTIVE_MEMBER`, `SELF_PAYMENT`, `WRONG_PASSWORD`, `CANNOT_REMOVE_OWNER` |
| 429 `RATE_LIMITED` | Đăng nhập, đổi mật khẩu hoặc đoán mã mời sai quá nhiều lần (mã mời: 10 lần trượt mỗi 15 phút cho mỗi người dùng, áp cho cả GET và POST; mã đúng không bị tính) |

### Lỗi của lớp tính toán (`src/domain/errors.ts`) → lỗi HTTP
Domain là code thuần nên có mã lỗi riêng (`DomainError`). Service (từ M4) bắt `DomainError` rồi đổi thành `AppError` theo bảng sau. Từ M4, việc đổi này nằm ở một hàm duy nhất, `fromDomainError` trong `server/services/errors.ts`, và các mã mới đã có trong `ErrorCode`.

| `DomainError` | Thành | Vì sao |
|---|---|---|
| `SHARE_SUM_MISMATCH`, `PERCENT_SUM_NOT_100`, `TOTAL_LESS_THAN_PARTICIPANTS` | 422, giữ nguyên mã | Đã có trong bảng trên |
| `INVALID_AMOUNT` | 422, giữ mã | Người dùng nhập số tiền không hợp lệ (âm, có phần lẻ, quá 1 tỷ) |
| `NO_PARTICIPANTS`, `DUPLICATE_PARTICIPANT` | 422, giữ mã | Chưa chọn ai tham gia, hoặc chọn một người hai lần |
| `ZERO_SHARE` | 422, giữ mã | Chia theo % mà tổng tiền quá nhỏ nên có người bị 0 ₫ |
| `BALANCE_MISMATCH` | **500 `INTERNAL`** | Tổng số dư khác 0 nghĩa là dữ liệu đã lưu bị hỏng. Người dùng không sửa được bằng cách nhập lại form, nên không trả 422. Chỉ ghi log để điều tra |

## 2. Endpoint
Ký hiệu quyền:
- **U**: đã đăng nhập
- **M**: thành viên đang ở nhóm
- **O**: trưởng nhóm
- **C/O**: người tạo bản ghi hoặc trưởng nhóm

### 2.1 Tài khoản
| Method, path | Quyền | Request → Response | Lỗi |
|---|---|---|---|
| POST `/auth/register` | Khách | `{email, password, name, phone?}` → 201 `{user}`, set cookie | 409 `EMAIL_TAKEN` |
| POST `/auth/login` | Khách | `{email, password}` → `{user}`, set cookie | 401, 429 (kèm header `Retry-After`) |
| POST `/auth/logout` | U | → 204, xóa session | |
| GET `/auth/me` | U | → `{user}` | 401 |
| PATCH `/me` | U | `{name, phone?}` → `{user}` (tên bắt buộc, vì form luôn gửi cả hai; **bỏ `phone` thì số điện thoại bị xóa**; email không đổi được) | 400 |
| POST `/me/password` | U | `{currentPassword, newPassword}` → 204, xóa các session khác | 422 `WRONG_PASSWORD` |
| POST `/me/avatar` | U | **CHƯA XÂY (avatar đã cắt khỏi phạm vi, chờ duyệt).** multipart `file` → `{avatarUrl}` | 413, 415 |
| GET `/me/summary` | U | → `{groups:[{id,name,role,memberCount,myNet,mySpent}], highlights:[{kind:"owe"\|"owed",groupId,groupName,userId,name,amount}], latestBills:[{id,title,occurredAt,totalAmount,group,payer,myShare}]}` (FR-S5, FR-S6). Chỉ nhóm bạn đang ở. `mySpent` = tổng các phần **bạn phải chịu** trong bill chưa xóa. `highlights` lấy từ `me.owes`/`me.owedBy` của từng nhóm (danh sách tham lam), lớn nhất trước, tối đa 5. `latestBills` tối đa 10, `myShare` null nếu bạn không tham gia | |

### 2.2 Nhóm và thành viên
| Method, path | Quyền | Request → Response | Lỗi |
|---|---|---|---|
| GET `/groups` | U | → `[{id, name, myRole, memberCount, myNet}]`. `myNet` (M5) tính từ bill và thanh toán, dương là được nợ | |
| POST `/groups` | U | `{name}` → 201 `{group}`. Người tạo thành trưởng nhóm | |
| GET `/groups/:gid` | M | → `{id, name, inviteCode, myRole, memberCount, totalSpent}` (`totalSpent` = tổng các bill chưa xóa). **Khác bản duyệt ban đầu:** không còn trường `members` trong phản hồi này, danh sách thành viên lấy riêng ở `/members` (tránh trả dữ liệu trùng) | 404 |
| PATCH `/groups/:gid` | O | `{name}` → `{group}` | 403 |
| DELETE `/groups/:gid` | O | → 204. **Xóa mềm** (Q11), chỉ khi mọi số dư = 0. Nhóm đã xóa là 404 với tất cả | 403, 409 `BALANCE_NOT_ZERO` |
| POST `/groups/:gid/invite-code` | O | → `{inviteCode}` mới, mã cũ hết hiệu lực | |
| GET `/invites/:code` | U | → `{groupId, name, memberCount, alreadyMember}`. Không đổi dữ liệu | 404, 429 |
| POST `/invites/:code/join` | U | → `{groupId}`. Gọi lại nhiều lần vẫn cho cùng kết quả; người đã rời thì được kích hoạt lại; **đang ở nhóm thì không đổi gì** (trưởng nhóm vẫn là trưởng nhóm) | 404, 429 |
| GET `/groups/:gid/members?includeLeft=` | M | → `[{userId, name, role, joinedAt, leftAt}]`, trưởng nhóm đứng đầu. Số dư từng người lấy ở `/balances` | |
| DELETE `/groups/:gid/members/:uid` | O | → 204 (đặt `leftAt`) | 409 `BALANCE_NOT_ZERO`, 422 `CANNOT_REMOVE_OWNER` |
| POST `/groups/:gid/leave` | M | → 204. Trưởng nhóm luôn bị từ chối (Q12) | 409 `BALANCE_NOT_ZERO`, `OWNER_MUST_TRANSFER` |
| POST `/groups/:gid/transfer-ownership` | O | `{userId}` → 204 | 422 `NOT_ACTIVE_MEMBER` |

### 2.3 Bill
| Method, path | Quyền | Request → Response | Lỗi |
|---|---|---|---|
| GET `/groups/:gid/bills?page&pageSize&from&to` | M | → `{items:[{id, title, totalAmount, occurredAt, payer:{id,name}, splitType, myShare, hasReceipt}], page, pageSize, total}`. `myShare` là `null` nếu người xem không tham gia bill. Mới nhất trước, không có bill đã xóa | 400, 404 |
| POST `/groups/:gid/bills` | M | BillInput → 201 `{bill: BillDetail}` | 400, 404, 422 |
| GET `/bills/:bid` | M | → `{bill: BillDetail}`. Bill đã xóa cũng là 404 | 404 |
| PUT `/bills/:bid` | C/O | BillInput + `version` → `{bill: BillDetail}` | 400, 403, 404, 409, 422 |
| DELETE `/bills/:bid` | C/O | → 204 (xóa mềm). Không có `version`. Đã xóa rồi: 409 `ALREADY_DELETED`. Bill có người đã rời: 409 `BILL_LOCKED_INACTIVE_MEMBER` | 403, 404, 409 |
| POST `/bills/:bid/receipt` | C/O | multipart, trường `file` (JPEG, PNG, WebP, ≤ 5 MB) → `{receiptUrl}`. Thay ảnh cũ nếu có; **không** tăng `version` của bill | 400, 403, 404, 413, 415 |
| DELETE `/bills/:bid/receipt` | C/O | → 204. Không có ảnh thì vẫn 204 | 403, 404 |
| GET `/bills/:bid/receipt` | M (lấy `groupId` từ bản ghi bill) | → ảnh webp, `Cache-Control: private, no-cache`, `ETag`, `nosniff`, CSP `default-src 'none'`. Gửi `If-None-Match` khớp thì 304. Chưa có ảnh: 404 | 404 |
| GET `/users/:uid/avatar` | **CHƯA XÂY (avatar đã cắt).** Chính người đó, hoặc người đang chung ít nhất một nhóm với họ | → ảnh webp | 404 |

- **BillInput:** `{title, description?, occurredAt, totalAmount, payerId, splitType, participants:[{userId, amount?, percent?}]}`
  - Với PERCENT, `percent` gửi lên dưới dạng số có tối đa 2 chữ số thập phân. Server đổi sang basis point.
  - Chia theo món được client cộng thành số tiền từng người rồi gửi lên như **EXACT**. *(Giao diện chia theo món chưa làm; form hiện có 3 kiểu: đều, số tiền, phần trăm.)*
  - `description` gửi chuỗi rỗng hoặc `null` đều lưu thành `null`. Khóa lạ (ví dụ `createdById`) bị từ chối 400 (`.strict()`): người tạo luôn lấy từ phiên đăng nhập.
- **BillDetail:** `{id, groupId, title, description, totalAmount, occurredAt, splitType, payer:{id,name}, createdBy:{id,name}, createdAt, updatedAt, hasReceipt, version, shares:[{userId, name, amount, percent?}], owesPayer:[{fromUserId, toUserId, amount}], canEdit, lockedFields?}`
  - `percent` chỉ có ở bill chia theo phần trăm (`percentBp / 100`).
  - `lockedFields` chỉ xuất hiện khi bill có người đã rời nhóm: `["totalAmount","payerId","splitType","participants"]`.
  - Thứ tự trả lỗi khi sửa, xóa: 404 (không thấy hoặc không phải thành viên) → 403 → 409 `ALREADY_DELETED` → 409 `STALE_VERSION` → 409 `BILL_LOCKED_INACTIVE_MEMBER` → 422. Xem `business-logic.md` 3D.1.
  - Lỗi 422 của chia tiền có `fields.participants`; người không ở nhóm có `fields["participants.N.userId"]` hoặc `fields.payerId`.
  - `owesPayer` là nợ theo cặp trong phạm vi bill này.

### 2.4 Thanh toán
| Method, path | Quyền | Request → Response | Lỗi |
|---|---|---|---|
| GET `/groups/:gid/payments?page&pageSize&userId` | M | → trang `{items:[{id, from, to, amount, note, paidAt, createdBy, version, canEdit, canDelete, lockedFields?}], total, page, pageSize}`; `paidAt` dạng `YYYY-MM-DD`, không được sau hôm nay | |
| POST `/groups/:gid/payments` | M, đồng thời là người trả, người nhận, hoặc O | `{fromUserId, toUserId, amount, note?, paidAt?, confirmOverpayment?}` → 201 `{payment, warnings}` | 403, 422 `SELF_PAYMENT`, `NOT_ACTIVE_MEMBER`. **Trả dư (Q6): chưa gửi `confirmOverpayment: true` thì 409 `OVERPAYMENT_NOT_CONFIRMED` (thông báo nêu số đang nợ) và không ghi gì**; có cờ thì ghi và `warnings` có `OVERPAYMENT` |
| PUT `/payments/:pid` | C/O (Q8 kiểm lại trên cặp mới) | body như trên (gồm `confirmOverpayment`) + `version` → `{payment, warnings}`. Sửa thành số lớn hơn số đang nợ cũng cần xác nhận. Có người đã rời thì chỉ đổi `note`, `paidAt` | 403, 409 `STALE_VERSION`, `ALREADY_DELETED`, `PAYMENT_LOCKED_INACTIVE_MEMBER`, `OVERPAYMENT_NOT_CONFIRMED` |
| GET `/payments/:pid` | M | → `{payment}` | 404 |
| DELETE `/payments/:pid` | C/O hoặc người nhận | → 204 (xóa mềm) | 403, 409 `PAYMENT_LOCKED_INACTIVE_MEMBER`, `ALREADY_DELETED` |

### 2.5 Sổ nợ và thống kê
| Method, path | Quyền | Response |
|---|---|---|
| GET `/groups/:gid/balances` | M | `{members:[{userId, name, isActive, paid, consumed, sent, received, net}], transfers:[{fromUserId, toUserId, amount}], me:{net, owes:[…], owedBy:[…]}}` |
| GET `/groups/:gid/stats?from=YYYY-MM&to=YYYY-MM` | M | `{from, to, totalSpent, billCount, byMonth:[{month, total, billCount}], byMember:[{userId, name, isActive, paid, consumed}], topPayer:{userId,name,paid}\|null, topDebtor:{userId,name,amount}\|null}`. `from`, `to` dạng `YYYY-MM`, không có thì 6 tháng gần nhất, tối đa 24 tháng, sai thì 422. **Chỉ tính bill**. `topDebtor` là nợ hiện tại của cả nhóm, không theo `from`/`to` |

`transfers` được tính bằng thuật toán tham lam trên số dư ròng (Q7 đã chốt). Phản hồi thêm `totalSpent`. `me.owes` và `me.owedBy` là phần riêng của người gọi, **lấy từ chính danh sách `transfers`** (không phải nợ theo cặp), nên luôn khớp mục "Để cả nhóm hết nợ"; tổng `owes` trừ tổng `owedBy` bằng `-net`. Dùng cho nút [Trả] và [Nhắc].

## 3. Hàm thuần (`src/domain`)
```ts
splitEqual(total: number, participantIds: string[], payerId: string): Share[]
splitExact(total: number, inputs: {userId; amount}[]): Share[]            // assert Σ = total
splitPercent(total: number, inputs: {userId; bp}[], payerId: string): Share[] // assert Σ bp = 10000
itemsToExact(items: {amount; userIds[]}[], payerId: string): {userId; amount}[]
computeNet(bills, payments): Map<userId, number>                          // assert Σ = 0
simplifyDebts(net): Transfer[]          // tham lam
pairwiseDebts(bills, payments): Transfer[]  // theo cặp, bù trừ 2 chiều
pairwiseForBill(bill): Transfer[]
```

## 4. Quy tắc chia tiền và thuật toán
**Thứ tự ưu tiên khi chia phần dư:** người trả đứng đầu nếu có trong danh sách tham gia, sau đó tới các người khác theo `userId` tăng dần. Như vậy người nợ không bao giờ phải gánh phần làm tròn, và kết quả luôn cố định.

- **EQUAL:**
  - Yêu cầu T ≥ n.
  - `base = floor(T/n)`, `r = T − base·n`.
  - Cộng 1 ₫ cho r người đứng đầu theo thứ tự ưu tiên.
  - Ví dụ: 100.000 chia 3, người trả là B → B 33.334, hai người còn lại mỗi người 33.333.
- **PERCENT** (phương pháp phần dư lớn nhất):
  - Đổi sang basis point `bp_i = round(p_i·100)`. Tổng phải bằng đúng 10000, và không ai được 0 bp.
  - Tính `raw_i = T·bp_i`, `a_i = floor(raw_i/10000)`, `r = T − Σa_i`.
  - Sắp theo `raw_i mod 10000` giảm dần, nếu bằng nhau thì theo thứ tự ưu tiên. Cộng 1 ₫ cho r người đầu.
  - `T·bp` tối đa là 1e13, nhỏ hơn 2^53, nên tính toán vẫn chính xác.
- **EXACT:** dùng nguyên số tiền người dùng nhập. Mỗi phần phải ≥ 1 và tổng phải bằng T.
- **Số dư ròng:** `net(u) = Σ bill u trả − Σ phần u chịu + Σ tiền u chuyển − Σ tiền u nhận`. Bỏ qua bill và thanh toán đã xóa. Luôn assert Σ net = 0.
- **Tham lam:**
  ```
  cred = [(u, n)  | n > 0], debt = [(u, −n) | n < 0]   // sắp số tiền giảm dần, bằng nhau thì theo userId tăng dần
  while còn cả hai: x = min(debt[i], cred[j]); emit debt[i].u → cred[j].u : x; trừ x ở hai bên; hết thì sang người kế
  ```
  Thuật toán cho tối đa n−1 giao dịch, và cùng dữ liệu vào luôn cho cùng kết quả.
- **Cảnh báo `OVERPAYMENT`:** bật khi `amount > max(0, −net_trước(from))`, tức là người trả chuyển nhiều hơn số mình đang nợ. Thanh toán vẫn được ghi.

## 5. Transaction (đều bắt đầu bằng `lockGroup`)
| Thao tác | Lý do |
|---|---|
| Tạo nhóm (Group + GroupMember OWNER) | Không bao giờ có nhóm thiếu trưởng nhóm |
| Tạo, sửa, xóa bill | BR2, BR7. Kiểm thành viên và version ngay trong lúc đang khóa |
| Tạo, sửa, xóa payment | Kiểm thành viên và luật "khóa khi có người đã rời" |
| Xóa thành viên, rời nhóm | Tính số dư bằng 0 rồi đặt `leftAt`, không để bill nào chen vào giữa |
| Chuyển quyền trưởng nhóm | Hạ trưởng nhóm cũ xuống trước, rồi mới nâng người mới (vì partial unique index) |
| Đăng ký, đổi mã mời | Không cần transaction. Bắt lỗi unique P2002; mã mời trùng thì sinh lại, tối đa 3 lần |

## 6. Validate (zod và service)
| Đối tượng | Quy tắc |
|---|---|
| register | email: trim + chữ thường + đúng định dạng. password 8–72 ký tự. name 1–50. phone khớp `^0\d{9}$` (không bắt buộc) |
| group | name: trim, 1–60 ký tự |
| BillInput | title 1–100, description ≤ 1000, `totalAmount` nguyên 1..1e9, `occurredAt` không quá hôm nay + 1 ngày, participants 1–50 người và không trùng nhau. Dùng `.strict()` |
| Người tham gia, người trả | Phải đang là thành viên (422 `NOT_ACTIVE_MEMBER`, kèm `fields["participants.2.userId"]`). Người trả không tham gia bill vẫn hợp lệ |
| Bill có người đã rời | Chỉ sửa được tên, mô tả, ngày, ảnh. Đổi số tiền hay xóa thì trả 409 `BILL_LOCKED_INACTIVE_MEMBER` |
| Payment | amount nguyên 1..1e9, note ≤ 200, `paidAt` không ở tương lai. Người chuyển phải khác người nhận. Cả hai phải đang là thành viên |
| Upload | Chỉ jpeg, png, webp (kiểm magic bytes), tối đa 5 MB. sharp re-encode sang webp với `limitInputPixels` 24e6. Tên file là UUID |
| Xóa thành viên, rời nhóm | Số dư khác 0 thì trả 409 `BALANCE_NOT_ZERO`, thông báo kèm số dư hiện tại |
