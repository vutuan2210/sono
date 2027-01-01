# Nghiệp vụ và code cốt lõi

Phiên bản 0.1, ngày 2026-12-17, cập nhật tới hết **M4.3** (bill, trừ ảnh hóa đơn).

**File này khác `code-walkthrough.md` ở chỗ nào?**

| File | Trả lời câu hỏi |
|---|---|
| `code-walkthrough.md` | File này **để làm gì**, ai tạo ra, nằm ở đâu trong kiến trúc |
| `business-logic.md` (file này) | **Luật nghiệp vụ** nào được cài vào code, **đoạn code cốt lõi** của từng file chạy ra sao, tính tay một ví dụ để thấy đúng |

Quy ước trong file này:
- Đoạn code trích **nguyên văn** từ file thật (không rút gọn tên biến). Chỗ lược bớt được đánh dấu `// ...`.
- Không ghi số dòng, vì số dòng đổi mỗi khi sửa file. Tìm bằng tên hàm.
- Phần chưa làm (từ M4 trở đi) được ghi rõ là "chưa làm" ở mục 6. Mỗi lần làm xong một module thì viết thêm vào đây.

---

## 1. Nghiệp vụ trong một phút

Một nhóm sinh viên ghi các khoản chi chung. Ba loại dữ liệu gốc, **không có bảng "nợ"**:

```
Bill      một khoản chi: ai trả (payer), tổng bao nhiêu (T)
BillShare phần mỗi người phải chịu trong bill đó (Σ phần = T)
Payment   một lần chuyển tiền "X đã trả Y" để trả nợ
```

Từ ba loại này, mỗi lần cần xem, hệ thống **tính ra** số dư ròng của từng người:

```
net(u) = Σ bill u đã trả − Σ phần u phải chịu + Σ tiền u đã chuyển đi − Σ tiền u đã nhận
```
- `net > 0`: người khác đang nợ u. `net < 0`: u đang nợ người khác.
- Tổng `net` của cả nhóm luôn bằng 0, vì tiền không tự sinh ra hay mất đi.

Từ `net`, thuật toán tham lam đưa ra gợi ý "ai trả ai, bao nhiêu" với ít giao dịch.

**Ví dụ xuyên suốt** (lấy từ đề, trang 5): bill 300.000, A trả, chia đều A, B, C.

| Bước | Dữ liệu | Kết quả |
|---|---|---|
| 1. Chia | `splitEqual(300000, [A,B,C], A)` | A 100.000, B 100.000, C 100.000 |
| 2. Số dư | `computeNet(...)` | A **+200.000**, B −100.000, C −100.000 |
| 3. B trả A 50.000 | Thêm một `Payment` | A +150.000, B −50.000, C −100.000 |
| 4. Gợi ý | `simplifyDebts(...)` | C→A 100.000, B→A 50.000 |

---

## 2. Luật nghiệp vụ và nơi nó nằm trong code

Các luật BR1–BR13 ghi trong `docs/requirements.md` §6. Bảng này cho biết mỗi luật **được cài ở đâu** và **test nào chứng minh**.

| Luật | Nội dung | Cài ở | Test chứng minh | Trạng thái |
|---|---|---|---|---|
| BR1 | Tiền là số nguyên VND | `money.ts` → `assertMoney`; cột `Int` trong `schema.prisma` | `money.test.ts` (từ chối 0, âm, 1.5, NaN, quá 1 tỷ) | Xong (M1) |
| BR2 | Σ phần chia = tổng bill | `split.ts` (mọi hàm chia); `balance.ts` kiểm lại | `split.test.ts` (2000 ca ngẫu nhiên), `balance.test.ts` | Xong (M1) |
| BR3 | Công thức số dư, tổng = 0 | `balance.ts` → `computeNet`, `assertBalanced` | `balance.test.ts` (3 ví dụ trong đề, 2000 nhóm ngẫu nhiên) | Xong (M1) |
| BR4 | Không lưu bảng nợ | `schema.prisma` không có bảng nợ; `computeNet` tính mỗi lần | (thiết kế) | Xong (M0, M1) |
| BR5 | Chỉ thành viên đang ở nhóm mới tham gia được | `bill.service` → `assertActiveMembers` (3D.3); `payment.service` → `assertPair` (3E.2) | `bill.service.test.ts` (người ngoài nhận 404, người rời nhận 422) | Xong: bill (M4.1), payment (M5) |
| BR6 | Thanh toán > 0, người chuyển ≠ người nhận | CHECK trong `migration.sql` | Đã thử chèn dữ liệu sai, DB từ chối | Xong: DB (M0), `payment.service` → `assertPair` (3E.2, M5) |
| BR7 | Ghi bill và phần chia trong một transaction | `bill.service` → `createBill`, `updateBill` (3D.4, 3D.5) | `bill.service.test.ts` (tổng lệch thì không ghi gì) | Bill xong (M4.1) |
| BR8 | Bill dính người đã rời nhóm thì khóa tiền | `bill.service` → `departedMembers`, nhánh khóa trong `updateBill`, `deleteBill` (3D.6); `payment.service` (3E.4) | `bill.service.test.ts` (BR8: đổi tên được, đổi tiền và xóa thì 409); `payment.service.test.ts` (BR8) | Xong (M4.1, M5) |
| BR9 | Không có phần chia 0 ₫ | `split.ts` (`T ≥ n`, `ZERO_SHARE`); CHECK `BillShare_amount_pos` | `split.test.ts` | Xong (M1) |
| BR10 | Đồng dư làm tròn thuộc về người trả trước | `money.ts` → `priorityOrder` | `split.test.ts`, `money.test.ts` | Xong (M1) |
| BR11 | Hai người cùng sửa: người sau nhận 409 | cột `version` + `bill.service` → `updateBill`, `bumpVersion` (3D.5) | `bill.service.test.ts` (version cũ 409; hai lần sửa đồng thời đúng một thắng) | Bill xong (M4.1); payment chưa (M5) |
| BR12 | Khi sửa, BR5 chỉ áp dụng cho người mới thêm | `bill.service` → `updateBill` (3D.6) | `bill.service.test.ts` (BR8) | Xong (M4.1) |
| BR13 | Người đã rời vào lại được kích hoạt lại | `group.service.ts` → `joinByInvite` (3C.5) | Thử bằng curl và SQL: dòng cũ được kích hoạt lại, vẫn một dòng | Xong (M3) |
| BR14 | Thống kê chỉ tính bill, không tính thanh toán; Σ đã trả = Σ đã tiêu = tổng | `domain/stats.ts` → `computeStats` (3F.1); `stats.service` → `getGroupStats` (3F.2, 3F.3) | `stats.test.ts` (10 test, 2000 ca ngẫu nhiên); `stats.service.test.ts` (thanh toán không đổi số, ranh giới tháng, bill đã xóa) | Xong (M6) |
| (bảo mật) | Ảnh hóa đơn: chỉ thành viên xem, người tạo hoặc trưởng nhóm sửa; chỉ nhận JPEG/PNG/WebP ≤ 5 MB, lưu ngoài `public/` | `receipt.service.ts`, `storage/image.ts`, `storage/files.ts`, `parseUpload` (3D.11) | `image.test.ts`, `receipt.service.test.ts`; script HTTP 27 kiểm tra; Playwright | Xong (M4.4) |
| *(thiết kế)* | Mỗi nhóm đúng một trưởng nhóm | partial unique index `GroupMember_one_active_owner` (3C.3) | Thử gán thêm OWNER, DB từ chối | Xong (M3) |
| *(thiết kế)* | Người ngoài nhóm nhận 404, không phải 403 | `access.ts` → `requireMember` (3C.1) | curl: 4 endpoint (GET, PATCH nhóm, đổi mã, danh sách thành viên) của người ngoài đều 404 | Xong (M3) |

---

## 3. Lõi tính toán `src/domain/` (M1)

### 3.1 `money.ts`: kiểm tiền và thứ tự nhận đồng dư

**Nghiệp vụ bảo vệ:** BR1 (tiền nguyên), BR10 (đồng dư thuộc người trả).

```ts
// src/domain/money.ts
export function assertMoney(value: number, label = "Số tiền"): void {
  if (!Number.isInteger(value) || value < 1 || value > MAX_AMOUNT) {
    throw new DomainError(
      // ...
    );
  }
}
```
Một điều kiện gom ba loại sai: số lẻ (`Number.isInteger`), số không hoặc âm (`< 1`), số quá lớn (`> 1.000.000.000`). `NaN` và `Infinity` cũng không phải số nguyên nên bị chặn luôn. Giới hạn 1 tỷ có lý do kỹ thuật: tích `T × bp` khi chia theo % tối đa 1e13, nhỏ hơn 2^53 (số nguyên lớn nhất JavaScript lưu chính xác).

```ts
// src/domain/money.ts
export function priorityOrder(ids: UserId[], payerId: UserId): UserId[] {
  if (ids.length === 0) {
    throw new DomainError("NO_PARTICIPANTS", "Cần ít nhất một người tham gia.");
  }
  assertUnique(ids);
  const sorted = [...ids].sort(compareId);
  return sorted.includes(payerId) ? [payerId, ...sorted.filter((id) => id !== payerId)] : sorted;
}
```
Đọc: sắp mọi người theo id tăng dần, rồi **nếu người trả có tham gia thì kéo lên đầu**. Ví dụ `priorityOrder([C, A, B], B)` → `[B, A, C]`. Kết quả không phụ thuộc thứ tự đầu vào, nên cùng dữ liệu luôn ra cùng kết quả.

**Vì sao người trả nhận đồng dư (BR10):** 100.000 chia 3 dư 1 đồng, phải có người chịu. Nếu người nợ chịu thì họ nợ nhiều hơn phần công bằng của mình. Người trả đã ứng toàn bộ tiền ra nên cộng thêm 1 đồng vào phần của họ là hợp lý nhất, và bù trừ ngay trong số dư của chính họ.

### 3.2 `split.ts`: bốn cách chia bill

**Nghiệp vụ bảo vệ:** BR2 (tổng phần = tổng bill), BR9 (không phần 0 ₫), BR10.

#### Chia đều: `splitEqual`
```ts
// src/domain/split.ts
  if (total < n) {
    // ... báo TOTAL_LESS_THAN_PARTICIPANTS
  }
  const base = Math.floor(total / n);
  const extra = total - base * n;
  return order.map((userId, i) => ({ userId, amount: base + (i < extra ? 1 : 0) })).sort(byUserId);
```
Đọc: mỗi người `floor(T/n)`, đồng dư `extra` được phát cho `extra` người **đứng đầu `order`** (người trả trước). `order` là kết quả `priorityOrder`.

**Tính tay:** `splitEqual(100000, [A, B, C], B)`
- `order = [B, A, C]`, `n = 3`
- `base = floor(100000/3) = 33333`, `extra = 100000 − 99999 = 1`
- `i=0` (B): `i < 1` → 33.334. `i=1` (A): 33.333. `i=2` (C): 33.333.
- Tổng: 33.334 + 33.333 + 33.333 = **100.000** ✓

Điều kiện `total < n` chặn trường hợp 2 đồng chia cho 3 người, vì sẽ có người bị 0 ₫ (BR9).

#### Chia theo số tiền: `splitExact`
```ts
// src/domain/split.ts
  const sum = inputs.reduce((s, i) => s + i.amount, 0);
  if (sum !== total) {
    // ... báo SHARE_SUM_MISMATCH
  }
```
Không tính toán gì, chỉ **kiểm**: mỗi phần là tiền hợp lệ (≥ 1), không ai trùng, tổng phải khớp đúng. Ví dụ trong đề: 250.000 = 80.000 + 70.000 + 100.000.

#### Chia theo %: `splitPercent` (phương pháp phần dư lớn nhất)
```ts
// src/domain/split.ts
  const rows = inputs.map(({ userId, bp }) => {
    const raw = total * bp;
    return { userId, floor: Math.floor(raw / BP_TOTAL), rem: raw % BP_TOTAL, rank: order.indexOf(userId) };
  });
  let leftover = total - rows.reduce((s, r) => s + r.floor, 0);
  // Người có phần lẻ lớn nhất nhận trước; bằng nhau thì theo thứ tự ưu tiên.
  const receivers = [...rows].sort((a, b) => b.rem - a.rem || a.rank - b.rank);
  const extra = new Map<UserId, number>();
  for (const r of receivers) {
    if (leftover === 0) break;
    extra.set(r.userId, 1);
    leftover -= 1;
  }
```
Đọc:
1. `bp` (basis point) là phần trăm × 100: 33,33% = 3333. Tổng phải đúng 10.000.
2. `raw = T × bp` là giá trị "chưa chia 10.000". `floor` là phần nguyên, `rem` là phần lẻ (phần còn dư sau khi chia).
3. `leftover` là số đồng còn thiếu để đủ T, chính là tổng các phần lẻ gom lại.
4. Sắp người theo `rem` giảm dần (hòa thì theo `rank` = thứ tự ưu tiên), phát cho mỗi người 1 đồng cho tới khi hết `leftover`.

**Tính tay:** 125.000 chia A 33,33%, B 33,33%, C 33,34% (A là người trả)

| Người | `bp` | `raw = T×bp` | `floor` | `rem` |
|---|---|---|---|---|
| A | 3333 | 416.625.000 | 41.662 | 5000 |
| B | 3333 | 416.625.000 | 41.662 | 5000 |
| C | 3334 | 416.750.000 | 41.675 | 0 |

- Tổng `floor` = 124.999, `leftover = 1`.
- A và B cùng `rem = 5000`, hòa nhau → theo thứ tự ưu tiên, A là người trả nên A nhận. C có `rem = 0` nên không nhận.
- Kết quả: **A 41.663, B 41.662, C 41.675**. Tổng = 125.000 ✓

Vì sao dùng phương pháp này mà không phải làm tròn từng người: làm tròn từng người (`Math.round`) có thể ra tổng 124.999 hoặc 125.001. Phần dư lớn nhất luôn cho tổng đúng, và phân phối đồng dư công bằng nhất (người bị làm tròn xuống nhiều nhất được bù trước).

#### Chia theo món: `itemsToExact`
```ts
// src/domain/split.ts
  for (const item of items) {
    for (const { userId, amount } of splitEqual(item.amount, item.userIds, payerId)) {
      totals.set(userId, (totals.get(userId) ?? 0) + amount);
    }
  }
```
Mỗi món chia đều cho những người tick món đó, rồi cộng dồn theo từng người. Kết quả là phần chia "theo số tiền", nên lưu vào DB như kiểu EXACT (không cần thêm bảng).

**Tính tay:** món 100.000 (A, B) + món 50.000 (B, C)
- Món 1: A 50.000, B 50.000. Món 2: B 25.000, C 25.000.
- Cộng dồn: A 50.000, **B 75.000**, C 25.000. Tổng 150.000 ✓

### 3.3 `balance.ts`: số dư ròng

**Nghiệp vụ bảo vệ:** BR3, BR4, và việc bỏ qua dữ liệu đã xóa mềm.

```ts
// src/domain/balance.ts
  for (const bill of bills) {
    if (bill.deletedAt != null) continue;
    const sum = bill.shares.reduce((s, x) => s + x.amount, 0);
    if (sum !== bill.totalAmount) {
      throw new DomainError(
        // ...
      );
    }
    add(bill.payerId, bill.totalAmount);
    for (const share of bill.shares) add(share.userId, -share.amount);
  }

  for (const p of payments) {
    if (p.deletedAt != null) continue;
    add(p.fromUserId, p.amount);
    add(p.toUserId, -p.amount);
  }

  assertBalanced(net);
```
Đọc từng khối:
- **Bill:** người trả được **cộng cả tổng bill** (họ đã ứng ra). Mỗi người chịu phần thì bị **trừ phần của mình**. Người trả nếu cũng có phần thì vừa được cộng vừa bị trừ, nên không tự nợ chính mình.
- **Thanh toán:** người chuyển `+amount` (nợ của họ giảm), người nhận `−amount` (họ bớt được nợ).
- `deletedAt != null` thì bỏ qua: đó là xóa mềm, dữ liệu còn nhưng không được tính.
- Cuối cùng `assertBalanced` kiểm tổng bằng 0. Nếu khác 0 nghĩa là dữ liệu hỏng, và hệ thống **dừng lại báo lỗi** thay vì hiển thị số sai.

**Tính tay** (ví dụ xuyên suốt): bill 300.000, A trả, mỗi người chịu 100.000, rồi B trả A 50.000.

| Bước | A | B | C |
|---|---|---|---|
| Bill: A trả | +300.000 | | |
| Phần chịu | −100.000 | −100.000 | −100.000 |
| Sau bill | **+200.000** | −100.000 | −100.000 |
| B chuyển A 50.000 | −50.000 | +50.000 | |
| Cuối | **+150.000** | −50.000 | −100.000 |

Tổng: 150.000 − 50.000 − 100.000 = **0** ✓

**Trả dư:** nếu B chuyển A 130.000 (nhiều hơn nợ 100.000), B thành +30.000: tức **A giờ nợ B** 30.000. Không cần xử lý riêng, công thức tự đảo chiều.

### 3.4 `settle.ts`: gợi ý ai trả ai

**Nghiệp vụ bảo vệ:** UC3 của đề (xem ai nợ ai), quyết định Q7 (dùng tham lam ở Sổ nợ).

#### Tham lam: `simplifyDebts`
```ts
// src/domain/settle.ts
  const creditors = [...net].filter(([, v]) => v > 0).sort(order);
  const debtors = [...net]
    .filter(([, v]) => v < 0)
    .map(([id, v]): [UserId, number] => [id, -v])
    .sort(order);
  // ...
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i][1], creditors[j][1]);
    transfers.push({ from: debtors[i][0], to: creditors[j][0], amount });
    debtors[i][1] -= amount;
    creditors[j][1] -= amount;
    if (debtors[i][1] === 0) i++;
    if (creditors[j][1] === 0) j++;
  }
```
Đọc: tách người được nợ (`creditors`) và người đang nợ (`debtors`), mỗi nhóm sắp **số tiền lớn nhất trước**. Hai con trỏ `i`, `j` đi qua hai danh sách. Mỗi vòng ghép con nợ lớn nhất còn lại với chủ nợ lớn nhất còn lại, chuyển `min` của hai số. Ai về 0 thì chuyển sang người kế tiếp. Mỗi vòng làm ít nhất một người về 0 nên vòng lặp luôn kết thúc, và có tối đa (số người còn dư − 1) giao dịch.

**Tính tay (ví dụ "tối ưu" trong đề):** B nợ A 50k, C nợ A 30k, A nợ D 20k.
- Số dư: A = 50+30−20 = **+60k**, B = −50k, C = −30k, D = +20k.
- `creditors = [A 60, D 20]`, `debtors = [B 50, C 30]`.

| Vòng | Ghép | `min` | Sau vòng |
|---|---|---|---|
| 1 | B (50) → A (60) | 50 | B về 0 (sang C). A còn 10 |
| 2 | C (30) → A (10) | 10 | A về 0 (sang D). C còn 20 |
| 3 | C (20) → D (20) | 20 | cả hai về 0, xong |

Kết quả: **B→A 50k, C→A 10k, C→D 20k**. Điểm hay: A chỉ nhận, không còn vừa nhận vừa phải trả cho D như đề gốc.

**Giới hạn cần nói thật:** tham lam đảm bảo ≤ n−1 giao dịch nhưng không đảm bảo ít nhất. Bài toán tìm số giao dịch ít nhất là NP-khó. Với nhóm nhỏ, tham lam đủ tốt và cho kết quả cố định.

#### Nợ theo cặp: `pairwiseDebts`
```ts
// src/domain/settle.ts
  const owe = (debtor: UserId, creditor: UserId, amount: number) => {
    if (debtor === creditor) return;
    const flip = compareId(debtor, creditor) > 0;
    const lo = flip ? creditor : debtor;
    const hi = flip ? debtor : creditor;
    const key = `${lo}\u0000${hi}`;
    const entry = pair.get(key) ?? { lo, hi, value: 0 };
    entry.value += flip ? -amount : amount;
    pair.set(key, entry);
  };
```
Đọc: mỗi cặp người được lưu **một dòng duy nhất**, theo khóa (id nhỏ, id lớn). `value > 0` nghĩa là người nhỏ nợ người lớn, `value < 0` thì ngược lại. Nhờ vậy khoản nợ hai chiều **tự bù trừ** khi cộng vào cùng một dòng.

Thanh toán dùng đúng hàm này nhưng với số âm:
```ts
// src/domain/settle.ts
    owe(p.fromUserId, p.toUserId, -p.amount); // trả tiền = giảm nợ
```

**Tính tay:** A nợ B 50k (bill 1), B nợ A 30k (bill 2).
- Cặp (A, B): bill 1: A là người nhỏ, nợ B → `value += 50k`. Bill 2: B nợ A, B là người lớn → `flip` → `value −= 30k`. Còn `value = 20k > 0`.
- Kết quả: **A nợ B 20k**, một khoản duy nhất.

**Khác tham lam ở đâu:** nợ theo cặp truy ngược được về từng bill, nhưng có thể ra nợ vòng tròn (B→A→D→B). Vì vậy dùng nợ theo cặp ở **màn chi tiết bill**, tham lam ở **Sổ nợ**.

---

## 3B. Xác thực và phiên (M2)

**Nghiệp vụ:** người dùng đăng ký, đăng nhập, đăng xuất, đổi mật khẩu. Mọi tính năng sau (nhóm, bill, thanh toán) cần biết "ai đang đăng nhập" nên M2 phải xong trước. Thiết kế nằm ở `architecture.md` §5, API ở `api-specification.md` §2.

**Luồng chung:**
```
Đăng nhập đúng → server tạo token ngẫu nhiên → lưu băm sha256(token) vào bảng Session
              → gửi token gốc cho trình duyệt trong cookie "sid" (httpOnly)
Mỗi request    → trình duyệt tự gửi cookie → server băm lại, tìm trong Session, kiểm hạn → biết là ai
Đăng xuất      → xóa dòng Session → cookie cũ không còn tác dụng
```

### 3B.1 Phiên (`src/server/auth/session.ts`)

```ts
// src/server/auth/session.ts
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}
```
- Token là 32 byte ngẫu nhiên (256 bit): không đoán được. Cookie giữ token **gốc**, còn DB chỉ giữ **băm** của nó. Ai đọc được DB (lộ file backup, SQL injection) cũng không dựng lại được cookie để mạo danh. Giống cách lưu mật khẩu, nhưng dùng sha256 nhanh vì token đã ngẫu nhiên sẵn, không cần băm chậm.
- Cột `Session.id` chính là chuỗi băm 64 ký tự hex. Đã kiểm trong DB: độ dài đúng 64, và token trong cookie khác hoàn toàn.

```ts
// src/server/auth/session.ts
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, // JavaScript trên trang không đọc được, nên XSS không ăn cắp được phiên
    sameSite: "lax", // không gửi kèm khi trang khác gửi POST tới app (lớp chống CSRF thứ nhất)
    secure: process.env.COOKIE_SECURE === "true", // tắt khi demo qua http://192.168.x.x trên điện thoại
    path: "/",
    expires: expiresAt,
  });
```
- `httpOnly`: script trên trang không đọc được cookie. `sameSite: "lax"`: khi một trang khác gửi lệnh POST tới app, trình duyệt không kèm cookie. Cùng `assertSameOrigin` (mục 4.1) tạo hai lớp chống CSRF.
- Hạn 7 ngày, kiểm cả phía server chứ không chỉ tin hạn của cookie:
```ts
// src/server/auth/session.ts
  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.session.deleteMany({ where: { id } });
    return null;
  }
```
- **Không nhận lại token cũ khi đăng nhập:** `login` xóa phiên cũ của trình duyệt rồi tạo token **mới** (`deleteSessionByToken(oldToken)` rồi `createSession`). Nhờ vậy kẻ gài sẵn một token vào trình duyệt nạn nhân trước khi đăng nhập (session fixation) không dùng được token đó.

### 3B.2 Mật khẩu (`password.ts`, `schemas/auth.ts`)

```ts
// src/server/auth/password.ts
const COST = 12;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, COST);
}
```
- bcrypt cố ý chậm: cost 12 nghĩa là 2^12 = 4096 vòng, mỗi lần băm mất khoảng 0,2 đến 0,5 giây. Với người dùng thì không đáng kể, với kẻ thử hàng triệu mật khẩu thì rất đắt. Mỗi lần băm có **salt** ngẫu nhiên riêng, nên hai người cùng mật khẩu có hai chuỗi băm khác nhau (test `password.test.ts` kiểm điều này).
- **Giới hạn 72 BYTE, không phải 72 ký tự:** bcrypt chỉ đọc 72 byte đầu, phần dài hơn bị cắt âm thầm (người dùng tưởng mật khẩu dài, thực tế phần cuối vô tác dụng). Chữ có dấu tiếng Việt chiếm 2 đến 3 byte UTF-8 nên phải đếm byte:
```ts
// src/schemas/auth.ts
const MAX_PASSWORD_BYTES = 72;
const byteLength = (s: string) => new TextEncoder().encode(s).length;
```
```ts
// src/schemas/auth.ts
  .refine((p) => byteLength(p) <= MAX_PASSWORD_BYTES, "Mật khẩu quá dài (tối đa 72 byte, chữ có dấu tính 2 đến 3 byte).");
```
  **Tính tay:** `"ệ"` là 1 ký tự nhưng 3 byte. 24 chữ "ệ" = 72 byte: **hợp lệ**. 30 chữ "ệ" = 90 byte: **bị từ chối**, dù mới 30 ký tự.
- **Không để lộ email nào đã đăng ký:** nếu email không tồn tại mà trả lời ngay lập tức, còn email có thật thì mất 0,3 giây để băm, kẻ tấn công đo thời gian là biết email nào có tài khoản. Vì vậy khi không thấy email, server vẫn chạy một lần so sánh bcrypt với hash giả (`verifyAgainstDummy`) để hai trường hợp mất thời gian như nhau, và cả hai đều trả cùng câu "Email hoặc mật khẩu không đúng."

### 3B.3 Email: chuẩn hóa và chống đăng ký trùng

```ts
// src/schemas/auth.ts
export const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Email không đúng định dạng.").max(254, "Email quá dài."));
```
- Cắt khoảng trắng và đổi chữ thường **trước khi kiểm tra và lưu**. Lý do: DB có ràng buộc `User_email_lower` (email phải bằng chữ thường), nên quên bước này thì `A@X.vn` sẽ gây lỗi 500 thay vì thông báo đẹp, và `A@x.vn` với `a@x.vn` sẽ thành hai tài khoản. Test trình duyệt: gõ `  E2E...@EXAMPLE.COM  `, hệ thống lưu `e2e...@example.com`.
```ts
// src/server/services/auth.service.ts
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError("EMAIL_TAKEN", "Email này đã được đăng ký.", { email: "Email này đã được đăng ký." });
    }
```
- Không "kiểm tra email đã có chưa rồi mới tạo", vì hai yêu cầu chạy song song đều thấy "chưa có" rồi cùng tạo. Chỗ chặn chắc chắn là ràng buộc UNIQUE của DB, báo bằng mã `P2002`, và code đổi mã đó thành lỗi 409 `EMAIL_TAKEN` gắn đúng vào ô email.
- `registerSchema` dùng `.strict()`: gửi thêm `role`, `id` hay `passwordHash` đều bị từ chối 400 (đã thử bằng curl với `"role":"OWNER"`). Service cũng dựng `data` từng trường một, nên dù lọt qua cũng không ghi được.

### 3B.4 Chống đoán mật khẩu (`rate-limit.ts`)

```ts
// src/server/auth/rate-limit.ts
  retryAfterSeconds(key: string): number {
    const e = this.live(key);
    if (!e || e.failures < this.opts.max) return 0;
    return Math.max(1, Math.ceil((e.resetAt - this.now()) / 1000));
  }
```
```ts
// src/server/services/auth.service.ts
  const key = input.email;
  const locked = loginLimiter.retryAfterSeconds(key);
  if (locked > 0) throw rateLimited(locked);
```
```ts
// src/server/services/auth.service.ts
  if (!found || !ok) {
    const lockedNow = loginLimiter.recordFailure(key);
    if (lockedNow > 0) throw rateLimited(lockedNow);
    throw new AppError("INVALID_CREDENTIALS", WRONG_LOGIN);
  }

  loginLimiter.reset(key);
```
**Luật:** mỗi email được sai tối đa 5 lần trong 15 phút. **Lần sai thứ 5 trả 429 ngay**, và cho tới hết 15 phút mọi lần thử đều bị 429, **kể cả khi gõ đúng mật khẩu** (nếu cho qua thì kẻ đoán mật khẩu cứ thử tiếp, lần trúng là vào được, giới hạn thành vô nghĩa). Đăng nhập đúng thì xóa bộ đếm. Phản hồi 429 kèm header `Retry-After` (số giây phải chờ).

**Đã thử thật bằng curl:**

| Lần thử | Kết quả |
|---|---|
| 1 đến 4 (sai) | 401 `INVALID_CREDENTIALS` |
| 5 (sai) | **429** `RATE_LIMITED` |
| 6 (sai) | 429 |
| Gõ **đúng** mật khẩu khi đang khóa | 429, `retry-after: 896` |

**Quyết định lệch so với thiết kế gốc (cần nói thẳng với cô):** thiết kế gốc đếm theo cặp email + IP. Bản làm ra đếm **chỉ theo email**. Lý do: app chạy local không có reverse proxy nào đáng tin, nên IP chỉ lấy được từ header `X-Forwarded-For`, mà header đó do **client tự gửi** và có thể giả. Nếu khóa theo IP, kẻ tấn công chỉ cần đổi IP giả mỗi lần là qua mặt giới hạn. Đổi lại có nhược điểm: ai đó biết email của bạn có thể cố ý gõ sai 5 lần để **khóa đăng nhập của bạn 15 phút**. Với đồ án thì chấp nhận được; khi triển khai thật sau reverse proxy đáng tin thì thêm IP vào khóa.
- Bộ đếm nằm **trong bộ nhớ** (không có bảng DB), nên khởi động lại server thì bộ đếm về 0, và nếu chạy nhiều tiến trình thì mỗi tiến trình đếm riêng. Chấp nhận được cho một máy chạy local. Giữ trên `globalThis` để Next nạp lại code khi phát triển không xóa bộ đếm.
- Đổi mật khẩu cũng cần mật khẩu hiện tại nên cũng có bộ đếm riêng (theo tài khoản), nếu không kẻ đang giữ một phiên đăng nhập sẵn có thể đoán mật khẩu qua endpoint đổi mật khẩu.

### 3B.5 Đổi mật khẩu: xóa các phiên khác
```ts
// src/server/services/auth.service.ts
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    prisma.session.deleteMany({ where: { userId, id: { not: currentSessionId } } }),
  ]);
```
Ý nghĩa: đổi mật khẩu để đuổi kẻ lạ đang dùng tài khoản. Nếu chỉ đổi hash mà phiên cũ vẫn sống thì kẻ đó vẫn vào được. Hai việc nằm trong một transaction nên hoặc cùng xong hoặc cùng không. Phiên **hiện tại** được giữ (`id: { not: currentSessionId }`) để người đổi không bị đá ra. Đã thử: mở hai phiên A và B, đổi mật khẩu bằng A, sau đó A trả 200 còn B trả 401.

### 3B.6 `?next=` và chống open redirect (`src/lib/safe-next.ts`)
Khi chưa đăng nhập mà vào `/profile`, app đưa về `/login?next=/profile` để đăng nhập xong quay lại đúng chỗ. Nếu không lọc `next` thì kẻ gửi link `/login?next=//evil.com` khiến nạn nhân đăng nhập xong bị đưa sang trang giả mạo (open redirect).
```ts
// src/lib/safe-next.ts
  if (!raw.startsWith("/")) return fallback;
  if (raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(raw)) return fallback;
```

| `next` | Kết quả | Vì sao |
|---|---|---|
| `/groups/abc` | cho qua | đường dẫn nội bộ |
| `//evil.com` | về `/` | trình duyệt hiểu `//host` là "cùng giao thức, sang host khác" |
| `/\evil.com` | về `/` | trình duyệt coi `\` như `/`, nên giống ca trên |
| `http://evil.com` | về `/` | không bắt đầu bằng `/` |
| `/ok` + xuống dòng + `//evil.com` | về `/` | ký tự điều khiển có thể lách bộ lọc |
| `/login` | về `/` | tránh vòng lặp đăng nhập |

Một hàm duy nhất dùng ở cả `proxy.ts`, trang đăng nhập (server) và form (trình duyệt), nên mọi chỗ cùng một luật. Test trình duyệt: vào `/login?next=//evil.com`, đăng nhập xong app đưa về `/`.

### 3B.7 `proxy.ts`: chỉ là "người gác cổng", không phải lớp bảo mật
```ts
// src/proxy.ts
  if (PUBLIC_PATHS.has(pathname) || req.cookies.has(SESSION_COOKIE)) return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  const next = safeNext(pathname + search);
  if (next !== "/") url.searchParams.set("next", next);
  return NextResponse.redirect(url);
```
- Chỉ kiểm **cookie có tồn tại không**, không kiểm nó còn hợp lệ không (muốn biết phải hỏi DB, mà proxy không được đụng Prisma). Cookie giả vẫn qua được proxy, nhưng ngay trang đó `getCurrentUser()` thấy không có phiên và chuyển về đăng nhập, còn API trả 401. **Bảo mật thật nằm ở service**, proxy chỉ để đỡ phải dựng trang rồi mới đuổi.
- API (`/api/*`) không đi qua proxy: API trả JSON 401, không bao giờ chuyển hướng.

### 3B.8 Hai chi tiết Next 16 đã gặp
1. **Trang đọc cookie hoặc `?next=` phải nằm trong `<Suspense>`** (do `cacheComponents`). Nhờ vậy phần khung trang vẫn dựng sẵn, chỉ phần cần cookie được stream sau. `npm run build` xác nhận các trang `/login`, `/register`, `/profile` là "Partial Prerender".
2. **`handler` phải ném lại lỗi điều khiển luồng của Next.** Lúc build, Next thử dựng sẵn route GET đọc `cookies()` và cố ý làm nó dừng bằng một lỗi đặc biệt (có `digest`). `errorResponse` cũ bắt luôn lỗi đó và ghi log "unhandled error" sai. Hàm `isNextControlError` nhận ra `NEXT_*`, `HANGING_PROMISE_REJECTION`, `DYNAMIC_SERVER_USAGE` và ném lại. Có test riêng trong `http.test.ts`.

### 3B.9 Lỗi tìm ra khi test trình duyệt: id trùng trong DOM
Test trình duyệt phát hiện có **hai** phần tử `id="email-error"` cùng lúc. Nguyên nhân: với Cache Components, Next giữ trang trước (đăng nhập) ở trạng thái **ẩn** trong DOM khi chuyển sang trang sau (đăng ký). Hai form cùng đặt `id="email"` nên nhãn "Email" và `aria-describedby` có thể trỏ nhầm sang ô ẩn của trang cũ, làm hỏng khả năng truy cập.
```tsx
// src/components/form-field.tsx
export function TextField({ label, error, hint, ...input }: Props) {
  const id = useId();
```
Cách sửa tận gốc: `TextField` luôn tự sinh id bằng `useId()` của React, form không được đặt id tay. Test trình duyệt giờ có thêm kiểm tra "không có id trùng trong DOM, kể cả trang ẩn".

---

## 3C. Nhóm, quyền và mã mời (M3)

Các luật: **một trưởng nhóm duy nhất**, **người ngoài nhận 404**, **mã mời khó đoán và bị giới hạn**, **BR13 (vào lại nhóm)**. Code ở `access.ts`, `group.service.ts`, `invite-code.ts`.

### 3C.1 Ba hàm kiểm quyền (`access.ts`)

Mọi API về nhóm gọi `requireMember` hoặc `requireOwner` ở dòng đầu của service. Chúng nhận `userId` lấy từ **session**, không bao giờ từ body.

```ts
export async function requireMember(userId: string, groupId: string, db: Prisma.TransactionClient = prisma): Promise<GroupMember> {
  const row = await db.groupMember.findUnique({ where: { groupId_userId: { groupId, userId } }, include: { group: { select: { deletedAt: true } } } });
  // Nhóm đã xóa mềm cũng là 404, giống nhóm không tồn tại.
  if (!row || row.leftAt !== null) throw notFound();
  const { group, ...member } = row;
  if (group.deletedAt !== null) throw notFound();
  return member;
}
```

```ts
export async function requireOwner(userId: string, groupId: string): Promise<GroupMember> {
  const member = await requireMember(userId, groupId);
  if (member.role !== "OWNER") throw forbidden("Chỉ trưởng nhóm mới làm được việc này.");
  return member;
}
```

Tham số thứ ba `db` mặc định là `prisma`. Từ M4, các transaction truyền `tx` vào để kiểm thành viên **ngay trong lúc đang giữ khóa nhóm** (xem 3D.4).

Điểm cần nhớ:
- Dòng `GroupMember` có khóa chính `(groupId, userId)` nên `findUnique` chắc chắn trả tối đa một dòng.
- **Ba tình huống cho cùng một kết quả 404:** nhóm không tồn tại; nhóm có thật nhưng người này chưa từng vào; người này đã rời (`leftAt` khác null). Người ngoài không có cách nào phân biệt "không có nhóm" với "có nhóm nhưng không được vào", nên không dò được id nào là nhóm thật (chống IDOR).
- **Thứ tự kiểm:** thành viên trước, vai trò sau. Nếu kiểm vai trò trước thì người ngoài sẽ nhận 403 ("có nhóm, nhưng anh không đủ quyền"), làm lộ nhóm tồn tại.

| Người gọi | Gọi | Kết quả |
|---|---|---|
| Người lạ (chưa từng vào) | `GET /groups/:gid` | 404 |
| Người đã rời | `GET /groups/:gid` | 404 (dòng có `leftAt`) |
| Thành viên thường | `PATCH /groups/:gid` | 403 |
| Thành viên thường | `GET /groups/:gid` | 200 |
| Trưởng nhóm | `PATCH /groups/:gid` | 200 |
| Ai đó, id không tồn tại | bất kỳ | 404, **cùng mã và cùng thông điệp** với người lạ |

### 3C.2 `lockGroup`: xếp hàng các thao tác ghi trên cùng một nhóm

```ts
export async function lockGroup(tx: Prisma.TransactionClient, groupId: string): Promise<void> {
  const rows = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Group" WHERE "id" = ${groupId} AND "deletedAt" IS NULL FOR UPDATE`;
  if (rows.length === 0) throw notFound();
}
```

`SELECT ... FOR UPDATE` khóa dòng `Group` cho tới khi transaction kết thúc. Người thứ hai chạy cùng lệnh sẽ **chờ** tới khi người thứ nhất xong. Dùng ở đầu mọi transaction làm đổi trạng thái nhóm (M3 dùng ở `joinByInvite`; M4, M5 dùng cho bill, thanh toán, rời nhóm). Template tag `$queryRaw` tham số hóa `groupId`, nên không có SQL injection.

### 3C.3 Một nhóm chỉ có một trưởng nhóm

Luật này nằm ở **database**, không chỉ ở code: partial unique index trong migration `init`:

```sql
CREATE UNIQUE INDEX "GroupMember_one_active_owner"
  ON "GroupMember"("groupId") WHERE "role" = 'OWNER' AND "leftAt" IS NULL;
```

Chỉ những dòng thỏa `role = 'OWNER' AND leftAt IS NULL` mới nằm trong chỉ mục, và `groupId` phải duy nhất trong số đó. Đã thử: `UPDATE "GroupMember" SET role='OWNER' WHERE "groupId"=...` khi nhóm có 3 người đang ở thì DB báo `duplicate key value violates unique constraint "GroupMember_one_active_owner"`. `createGroup` tạo nhóm và dòng OWNER trong **một** lệnh `prisma.group.create` có `members: { create }` (Prisma tự bọc trong transaction):

```ts
export async function createGroup(userId: string, input: CreateGroupInput) {
  return withFreshInviteCode((inviteCode) =>
    prisma.group.create({
      data: {
        name: input.name,
        inviteCode,
        createdById: userId,
        members: { create: { userId, role: "OWNER" } },
      },
      select: { id: true, name: true, inviteCode: true },
    }),
  );
}
```

### 3C.4 Mã mời

**Sinh mã** (`invite-code.ts`):

```ts
export function generateInviteCode(): string {
  let code = "";
  for (let i = 0; i < INVITE_CODE_LENGTH; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return code;
}
```

- `randomInt(36)` của Node chọn đều trong 0..35 (loại bỏ độ lệch bằng lấy mẫu loại trừ). Cách sai hay gặp là `randomBytes(1)[0] % 36`: 256 không chia hết cho 36 (256 = 7×36 + 4) nên 4 ký tự đầu bảng xuất hiện nhiều hơn.
- Độ dài 10, bảng 36 ký tự: 36^10 = 3.656.158.440.062.976 mã, log2 ≈ **51,7 bit**. Khớp ghi chú "khoảng 50 bit" ở `architecture.md` §7 và CHECK `^[A-Z0-9]{8,12}$` của DB.

**Trùng mã:** cột `inviteCode` có UNIQUE. Dù xác suất trùng rất nhỏ, code vẫn xử lý, và chỉ thử lại khi lỗi đúng là trùng **mã mời** (không nuốt lỗi khác):

```ts
function isInviteCodeCollision(err: unknown): boolean {
  if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== "P2002") return false;
  const target = err.meta?.target;
  return Array.isArray(target) ? target.includes("inviteCode") : String(target ?? "").includes("inviteCode");
}
```

```ts
async function withFreshInviteCode<T>(attempt: (code: string) => Promise<T>): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await attempt(generateInviteCode());
    } catch (err) {
      if (i < 3 && isInviteCodeCollision(err)) continue;
      throw err;
    }
  }
}
```

**Tra mã có giới hạn đoán** (`findGroupByInviteCode`), dùng chung cho cả `GET /invites/:code` và `POST /invites/:code/join`:

```ts
async function findGroupByInviteCode(userId: string, rawCode: string) {
  const key = `inv:${userId}`;
  const locked = inviteLimiter.retryAfterSeconds(key);
  if (locked > 0) throw rateLimited(locked);

  // inviteCodeParam: cắt khoảng trắng, đổi chữ HOA, kiểm mẫu giống CHECK của DB. Sai mẫu thì coi như không tìm thấy.
  const parsed = inviteCodeParam.safeParse(rawCode);
  const code = parsed.success ? parsed.data : null;
  const group = code
    ? await prisma.group.findUnique({ where: { inviteCode: code, deletedAt: null }, select: { id: true, name: true, _count: ACTIVE_COUNT } })
    : null;
  if (!code || !group) {
    const lockedNow = inviteLimiter.recordFailure(key);
    if (lockedNow > 0) throw rateLimited(lockedNow);
    throw notFound();
  }
  return { code, group };
}
```

- Chỉ lần tra **trượt** bị đếm (mã đúng không tốn lượt). 10 lần trượt trong 15 phút thì khóa người dùng đó 15 phút (429, kèm `Retry-After`), **kể cả khi sau đó gõ đúng mã** (giống đăng nhập, xem 3B.4).
- Khóa theo **người dùng** (`inv:<userId>`), không theo IP, vì IP lấy từ `X-Forwarded-For` thì client giả được (lý do giống 3B.4). Hạn chế: đăng ký nhiều tài khoản để lách; chấp nhận được vì mỗi mã đoán trúng với xác suất ~ G / 3,66×10^15 (G là số nhóm đang có).
- POST cũng đi qua hàm này. Nếu chỉ giới hạn GET, kẻ tấn công sẽ gọi POST để dò mã.
- Mã sai định dạng (không qua được `inviteCodeParam`) cũng tính là trượt, nếu không thì gửi rác sẽ né được bộ đếm.
- Bảng đã thử (curl): người dùng D gọi `GET /api/invites/ZZZZZZZZZ0..9`: lần 1–9 trả **404**, lần 10 trả **429** (`retry-after: 899`); sau đó `POST .../join` và cả `GET` với mã **đúng** đều trả 429.

### 3C.5 Vào nhóm: ba trường hợp (BR13)

```ts
export async function joinByInvite(userId: string, rawCode: string): Promise<{ groupId: string }> {
  const { code, group } = await findGroupByInviteCode(userId, rawCode);
  try {
    await prisma.$transaction(async (tx) => {
      await lockGroup(tx, group.id);
      // Trưởng nhóm có thể vừa đổi mã giữa lúc tra và lúc khóa: mã cũ không còn hiệu lực.
      const current = await tx.group.findUnique({ where: { id: group.id }, select: { inviteCode: true } });
      if (current?.inviteCode !== code) throw notFound();

      const existing = await tx.groupMember.findUnique({ where: { groupId_userId: { groupId: group.id, userId } } });
      if (!existing) {
        await tx.groupMember.create({ data: { groupId: group.id, userId, role: "MEMBER" } });
      } else if (existing.leftAt !== null) {
        await tx.groupMember.update({
          where: { groupId_userId: { groupId: group.id, userId } },
          data: { leftAt: null, joinedAt: new Date(), role: "MEMBER" },
        });
      }
    });
  } catch (err) {
    // Đã có lock nên gần như không xảy ra; nếu hai yêu cầu vẫn đụng khóa chính thì người kia đã vào rồi = thành công.
    if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002")) throw err;
  }
  return { groupId: group.id };
}
```

| Trạng thái dòng `GroupMember` của người bấm | Việc làm | Kết quả |
|---|---|---|
| Không có dòng | `create` vai trò `MEMBER` | Thành viên mới |
| Có dòng, `leftAt` khác null (từng rời) | `update`: `leftAt = null`, `joinedAt = bây giờ`, `role = MEMBER` | **Dòng cũ được kích hoạt lại** (BR13). Không tạo dòng thứ hai, vì khóa chính `(groupId, userId)` |
| Có dòng, `leftAt` null (đang ở nhóm) | **Không làm gì** | Trả `groupId`. Gọi lại bao nhiêu lần cũng vậy |

Điều cần cẩn thận: nếu viết bằng `upsert` đặt cứng `role: MEMBER` thì **trưởng nhóm bấm link mời của chính mình sẽ bị hạ xuống thành viên** (rồi nhóm không còn trưởng). Vì vậy dòng đang hoạt động được để nguyên. Đã thử bằng curl: A (trưởng) gọi `POST /invites/<mã>/join` → vẫn `OWNER`.

Hai chi tiết khác:
- Sau `lockGroup`, đọc lại `inviteCode` trong transaction: trưởng nhóm có thể vừa đổi mã giữa lúc tra và lúc khóa; mã cũ phải hết hiệu lực ngay.
- Hai yêu cầu vào nhóm cùng lúc: nhờ `lockGroup` chúng xếp hàng, người thứ hai thấy dòng đã có và không làm gì. `P2002` còn lại (nếu có) được coi là thành công vì người kia đã vào rồi.

Thử nghiệm: B rời nhóm (đặt `leftAt` bằng SQL vì API rời nhóm làm ở M5.4) → `GET /groups/:gid` trả 404, `GET /groups` trả `[]`, `GET /invites/<mã>` trả `alreadyMember: false` → `POST join` trả 200 → trong DB B vẫn **một** dòng, `leftAt` null, `role` MEMBER, `joinedAt` mới.

### 3C.6 `GET` không đổi dữ liệu

Trang `/join/[code]` chỉ gọi `previewInvite` (đọc). Việc vào nhóm xảy ra khi bấm nút **Vào nhóm** (POST). Lý do: trình duyệt, bot xem trước link (Zalo, Messenger) và công cụ quét đều gửi GET tự động; nếu GET mà vào nhóm thì chỉ cần dán link vào khung chat là cả nhóm tự động bị kéo vào. Đã kiểm bằng Playwright: B mở trang mời xong, A tải lại vẫn thấy "1 người trong nhóm".

### 3C.6b Trang nhóm của người ngoài: giao diện 404 nhưng HTTP status là 200
Trang `/groups/[groupId]` đọc cookie nên nằm trong `<Suspense>`; Next đã gửi khung trang (status 200) trước khi service chạy xong, nên khi `notFound()` ném ra thì chỉ **nội dung** đổi thành giao diện 404 (kèm thẻ `noindex`), status vẫn là 200. Đã kiểm bằng curl bằng cookie của người ngoài: HTML **không chứa** tên nhóm, mã mời hay tên thành viên nào. Còn **API** (`/api/groups/:gid`) trả đúng HTTP 404. Vì vậy tính bảo mật không đổi, chỉ có status của trang HTML là 200. Trang 404 đang là trang mặc định tiếng Anh của Next; làm lại cho đẹp ở M8.1.

### 3C.7 Chưa làm trong M3 (cố ý)
- Rời nhóm, xóa thành viên, chuyển quyền: M5.4, vì cần kiểm số dư bằng 0 (chưa có bill, thanh toán).
- `myNet`, `net`, `totalSpent` trong `GET /groups`, `/groups/:gid`, `/members`: chưa trả, sẽ thêm ở M5.2 khi có bill và thanh toán. Không trả số 0 giả, vì UI sẽ hiển thị "bạn không nợ ai" sai sự thật.

---

## 3D. Bill: tạo, sửa, xóa, ảnh hóa đơn (M4.1 đến M4.4)

Các luật: **BR2** (tổng phần chia = tổng bill), **BR5** (chỉ thành viên đang ở nhóm), **BR7** (ghi bill và phần chia trong một transaction), **BR8** (bill có người đã rời thì khóa tiền), **BR11** (hai người cùng sửa, người sau nhận 409), **BR12**. Code ở `bill.service.ts`, `schemas/bill.ts`, `lib/dates.ts`, `lib/bill-draft.ts`. Phần ảnh hóa đơn (M4.4) chưa làm, xem 3D.10.

### 3D.1 Ai được làm gì, và thứ tự trả lỗi

Tạo bill: thành viên nào đang ở nhóm cũng được. Xem: mọi thành viên. Sửa và xóa: **người tạo bill hoặc trưởng nhóm** (ký hiệu "C/O" trong `api-specification.md`).

```ts
const canModify = (member: Pick<GroupMember, "role">, bill: Pick<BillRow, "createdById">, userId: string) =>
  member.role === "OWNER" || bill.createdById === userId;
```

Mã lỗi đầu tiên gặp được trả về, theo đúng thứ tự này (`updateBill`, `deleteBill` làm từng bước từ trên xuống):

| Bước | Điều kiện | Kết quả |
|---|---|---|
| 1 | Bill không tồn tại, hoặc người gọi không phải thành viên đang ở nhóm | 404, **cùng thông điệp** |
| 2 | Là thành viên nhưng không phải người tạo, cũng không phải trưởng nhóm | 403 |
| 3 | Bill đã bị xóa mềm | 409 `ALREADY_DELETED` |
| 4 | `version` gửi lên khác version đang lưu | 409 `STALE_VERSION` |
| 5 | Bill có người đã rời và yêu cầu đổi tiền (hoặc xóa) | 409 `BILL_LOCKED_INACTIVE_MEMBER` |
| 6 | Dữ liệu sai nghiệp vụ (tổng lệch, % khác 100, người không ở nhóm...) | 422 |

Vì sao 404 đứng đầu: nếu kiểm quyền sửa trước thì người ngoài nhận 403 ("có bill, nhưng anh không sửa được"), làm lộ bill tồn tại. Cùng lý do với 3C.1. `GET` bill đã xóa trả 404 (như chưa từng có); còn sửa hoặc xóa bill đã xóa trả 409, vì người gọi là thành viên và đang cầm trang cũ nên cần được báo "bill này đã bị xóa".

### 3D.2 Tính phần chia (BR2, BR9, BR10)

Service không tự chia tiền. Nó gọi các hàm thuần ở `domain/split.ts` (mục 3.2), rồi đổi lỗi của domain thành lỗi 422.

```ts
export function computeShares(input: BillInput): ShareRow[] {
  try {
    switch (input.splitType) {
      case "EQUAL":
        return splitEqual(
          input.totalAmount,
          input.participants.map((p) => p.userId),
          input.payerId,
        ).map((s) => ({ ...s, percentBp: null }));
      case "EXACT":
        return splitExact(
          input.totalAmount,
          input.participants.map((p) => ({ userId: p.userId, amount: p.amount })),
        ).map((s) => ({ ...s, percentBp: null }));
      case "PERCENT": {
        const inputs = input.participants.map((p) => ({ userId: p.userId, bp: percentToBp(p.percent) }));
        const bpOf = new Map(inputs.map((i) => [i.userId, i.bp]));
        return splitPercent(input.totalAmount, inputs, input.payerId).map((s) => ({ ...s, percentBp: bpOf.get(s.userId) ?? null }));
      }
    }
  } catch (err) {
    throw fromDomainError(err);
  }
}
```

Lỗi của domain được đổi ở **một chỗ duy nhất**, `fromDomainError` trong `errors.ts`:

```ts
export function fromDomainError(err: unknown): unknown {
  if (!(err instanceof DomainError)) return err;
  if (err.code === "BALANCE_MISMATCH") {
    console.error("[domain] BALANCE_MISMATCH", err.message);
    return new AppError("INTERNAL", "Có lỗi xảy ra phía máy chủ. Thử lại sau.");
  }
  // Lỗi chia tiền gắn vào ô "participants" để form hiện ngay dưới danh sách người tham gia.
  const field = err.code === "INVALID_AMOUNT" ? "totalAmount" : "participants";
  return new AppError(err.code, err.message, { [field]: err.message });
}
```

`BALANCE_MISMATCH` là 500 chứ không phải 422: tổng số dư khác 0 nghĩa là dữ liệu đã lưu hỏng, người dùng không sửa được bằng cách nhập lại form. Các lỗi còn lại gắn vào ô `participants` (hoặc `totalAmount`) để form hiện ngay dưới ô.

**Phần trăm.** Client gửi phần trăm dạng số có tối đa 2 chữ số thập phân (33,33). Server đổi sang basis point (1% = 100 bp) rồi chia bằng `splitPercent` (phương pháp phần dư lớn nhất).

```ts
export const percentField = z
  .number("Hãy nhập tỷ lệ phần trăm.")
  .gt(0, "Tỷ lệ phải lớn hơn 0%.")
  .max(100, "Tỷ lệ không quá 100%.")
  .refine((p) => Math.abs(p * 100 - Math.round(p * 100)) < 1e-6, "Tỷ lệ chỉ có tối đa 2 chữ số thập phân.");
```

```ts
export const percentToBp = (percent: number): number => Math.round(percent * 100);
```

Không kiểm bằng `Number.isInteger(p * 100)` vì số thực hay lệch: `4.35 * 100 = 434.99999999999994`, nên 4,35% sẽ bị từ chối oan. Cách làm trên so `p * 100` với số nguyên gần nhất, cho phép sai số nhỏ hơn 1e-6.

*Ví dụ tính tay.* Bill 100.000 ₫ chia 3 người theo 33,33% / 33,33% / 33,34%:

| Bước | Alice | Bob | Cara |
|---|---|---|---|
| `percent` gửi lên | 33,33 | 33,33 | 33,34 |
| `bp = round(percent × 100)` | 3333 | 3333 | 3334 (tổng 10000, đạt) |
| `raw = T × bp` | 333.300.000 | 333.300.000 | 333.400.000 |
| `floor(raw / 10000)` | 33.330 | 33.330 | 33.340 |
| Phần dư của `raw / 10000` | 0 | 0 | 0 |
| Phần chia lưu | 33.330 ₫ | 33.330 ₫ | 33.340 ₫ |

Tổng = 100.000 ₫, không còn đồng dư. Bill chia theo % lưu thêm `percentBp` (3333, 3333, 3334) để trang sửa hiện lại đúng số người dùng đã nhập. Hai kiểu chia còn lại lưu `percentBp = null`.

### 3D.3 Người trả và người tham gia phải đang ở nhóm (BR5)

```ts
async function assertActiveMembers(tx: Prisma.TransactionClient, groupId: string, input: BillInput): Promise<void> {
  const ids = [...new Set([input.payerId, ...input.participants.map((p) => p.userId)])];
  const active = await tx.groupMember.findMany({ where: { groupId, userId: { in: ids }, leftAt: null }, select: { userId: true } });
  const ok = new Set(active.map((m) => m.userId));
  if (!ok.has(input.payerId)) {
    throw new AppError("NOT_ACTIVE_MEMBER", "Người trả tiền không còn trong nhóm.", { payerId: "Người này không còn trong nhóm." });
  }
  const idx = input.participants.findIndex((p) => !ok.has(p.userId));
  if (idx >= 0) {
    throw new AppError("NOT_ACTIVE_MEMBER", "Có người tham gia không còn trong nhóm.", {
      [`participants.${idx}.userId`]: "Người này không còn trong nhóm.",
    });
  }
}
```

- Một lần `findMany` cho cả người trả lẫn mọi người tham gia, không gọi `requireMember` từng người. Lý do: `requireMember` ném 404, còn ở đây cần **422 kèm tên ô lỗi** (`participants.2.userId`) để form tô đỏ đúng dòng.
- Người trả **không cần** tham gia bill (ví dụ 2 trong đề: A trả hộ, A vẫn ăn 80.000). Chỉ cần đang ở nhóm.
- Hàm chạy **bên trong transaction**, sau `lockGroup`, nên không ai rời nhóm được giữa lúc kiểm và lúc ghi.

### 3D.4 Tạo bill trong một transaction (BR7)

```ts
export async function createBill(userId: string, groupId: string, input: BillInput): Promise<BillDetail> {
  await requireMember(userId, groupId); // người ngoài bị chặn trước khi chạm vào khóa nhóm
  return prisma.$transaction(async (tx) => {
    await lockGroup(tx, groupId);
    const member = await requireMember(userId, groupId, tx);
    const shares = computeShares(input);
    await assertActiveMembers(tx, groupId, input);
    const bill = await tx.bill.create({
      data: {
        groupId,
        title: input.title,
        description: input.description,
        totalAmount: input.totalAmount,
        payerId: input.payerId,
        splitType: input.splitType,
        occurredAt: ymdToDate(input.occurredAt),
        createdById: userId,
        shares: { create: shares },
      },
      include: BILL_INCLUDE,
    });
    return toDetail(bill, canModify(member, bill, userId), []);
  });
}
```

Thứ tự trong transaction:
1. `requireMember` **trước** khi mở transaction: người ngoài bị chặn sớm, không chiếm được khóa nhóm.
2. `lockGroup` là việc đầu tiên trong transaction (xem 3C.2). Hai người tạo bill cùng lúc sẽ xếp hàng.
3. `requireMember(..., tx)` lần nữa, **trong lúc đang giữ khóa**: tham số thứ ba là `tx`. Nếu chỉ kiểm ở bước 1, người đó có thể bị xóa khỏi nhóm ngay sau đó.
4. Tính phần chia, kiểm người tham gia, rồi `bill.create` kèm `shares: { create: shares }`. Prisma ghi `Bill` và mọi `BillShare` trong cùng transaction: hoặc có đủ cả bill lẫn phần chia, hoặc không có gì.
5. `createdById: userId` lấy từ **session**. Schema zod `.strict()` từ chối khóa `createdById` nếu client gửi lên.

### 3D.5 Sửa bill và kiểm `version` (BR11)

```ts
export async function updateBill(userId: string, billId: string, input: UpdateBillInput): Promise<BillDetail> {
  const head = await prisma.bill.findUnique({ where: { id: billId }, select: { groupId: true } });
  if (!head) throw notFound();
  await requireMember(userId, head.groupId);

  return prisma.$transaction(async (tx) => {
    await lockGroup(tx, head.groupId);
    const member = await requireMember(userId, head.groupId, tx);
    const bill = await tx.bill.findUnique({ where: { id: billId }, include: BILL_INCLUDE });
    if (!bill) throw notFound();
    if (!canModify(member, bill, userId)) throw forbidden("Chỉ người tạo bill hoặc trưởng nhóm mới sửa được.");
    if (bill.deletedAt) throw new AppError("ALREADY_DELETED", "Bill này đã bị xóa.");
    if (bill.version !== input.version) {
      throw new AppError("STALE_VERSION", "Bill vừa được người khác sửa. Hãy tải lại trang rồi sửa tiếp.");
    }

    const shares = computeShares(input);
    const departed = await departedMembers(tx, bill);
    const meta = { title: input.title, description: input.description, occurredAt: ymdToDate(input.occurredAt) };

    if (departed.length > 0) {
      // BR8: có người đã rời thì chỉ cho đổi tên, ghi chú, ngày. So với dữ liệu đã lưu, có đổi tiền thì từ chối.
      const sameShares =
        shares.length === bill.shares.length &&
        shares.every((s) => bill.shares.some((o) => o.userId === s.userId && o.amount === s.amount && o.percentBp === s.percentBp));
      if (bill.totalAmount !== input.totalAmount || bill.payerId !== input.payerId || bill.splitType !== input.splitType || !sameShares) {
        throw new AppError(
          "BILL_LOCKED_INACTIVE_MEMBER",
          "Bill này có người đã rời nhóm nên chỉ sửa được tên, ghi chú và ngày. Muốn đổi số tiền hay cách chia, hãy tạo bill mới.",
        );
      }
      await bumpVersion(tx, billId, input.version, meta);
    } else {
      await assertActiveMembers(tx, head.groupId, input);
      await bumpVersion(tx, billId, input.version, {
        ...meta,
        totalAmount: input.totalAmount,
        payerId: input.payerId,
        splitType: input.splitType,
      });
      await tx.billShare.deleteMany({ where: { billId } });
      await tx.billShare.createMany({ data: shares.map((s) => ({ billId, ...s })) });
    }

    const fresh = await tx.bill.findUniqueOrThrow({ where: { id: billId }, include: BILL_INCLUDE });
    return toDetail(fresh, true, departed);
  });
}
```

```ts
async function bumpVersion(tx: Prisma.TransactionClient, billId: string, version: number, data: Prisma.BillUncheckedUpdateManyInput): Promise<void> {
  const { count } = await tx.bill.updateMany({ where: { id: billId, version, deletedAt: null }, data: { ...data, version: { increment: 1 } } });
  if (count === 0) throw new AppError("STALE_VERSION", "Bill vừa được người khác sửa. Hãy tải lại trang rồi sửa tiếp.");
}
```

Hai lớp chống ghi đè:
- **Kiểm `bill.version !== input.version` trong lúc giữ khóa.** Người sửa sau thấy version đã tăng nên nhận 409 với thông điệp "Bill vừa được người khác sửa".
- **`updateMany({ where: { id, version, deletedAt: null } })`** đếm số dòng bị sửa. 0 dòng nghĩa là có người chen vào, cũng 409. Lớp này thừa khi mọi ghi đều qua `lockGroup`, nhưng giữ lại để code vẫn đúng nếu sau này có chỗ ghi quên khóa.

*Ví dụ.* Bill đang ở version 0. An và Bình cùng mở trang sửa (cả hai cầm version 0).
1. An bấm Lưu trước: khóa nhóm, version 0 = 0, ghi, version thành 1.
2. Bình bấm Lưu: chờ khóa, rồi thấy version lưu là 1 còn mình gửi 0, nên nhận 409 `STALE_VERSION`. Bình phải tải lại trang để thấy bản của An.

Test `bill.service.test.ts` chạy đúng tình huống này bằng `Promise.allSettled` trên DB thật: hai lần sửa cùng version, **đúng một** thành công, một nhận `STALE_VERSION`.

Sửa là **thay toàn bộ** phần chia: `deleteMany` rồi `createMany` trong cùng transaction, thay vì đối chiếu từng dòng. Cách này đơn giản và không thể để lại phần chia cũ của người đã bị bỏ khỏi bill.

### 3D.6 Bill có người đã rời nhóm: khóa tiền (BR8, BR12)

Nếu một người **đã rời nhóm** đang là người trả hoặc có phần chia trong bill, đổi tiền bill sẽ làm đổi số dư của người không còn trong nhóm. Vì vậy bill bị khóa tiền: chỉ sửa được tên, ghi chú, ngày.

```ts
async function departedMembers(db: Prisma.TransactionClient, bill: Pick<BillRow, "groupId" | "payerId" | "shares">): Promise<string[]> {
  const ids = [...new Set([bill.payerId, ...bill.shares.map((s) => s.userId)])];
  const gone = await db.groupMember.findMany({ where: { groupId: bill.groupId, userId: { in: ids }, leftAt: { not: null } }, select: { userId: true } });
  return gone.map((m) => m.userId);
}
```

Trong `updateBill`, nhánh `departed.length > 0` **so dữ liệu gửi lên với dữ liệu đã lưu** (tổng, người trả, kiểu chia và từng phần chia). Giống hệt thì chỉ cập nhật tên, ghi chú, ngày. Khác thì 409 `BILL_LOCKED_INACTIVE_MEMBER`. `deleteBill` với bill bị khóa cũng 409.

Vì sao phải so **giá trị** mà không cấm theo tên trường: `PUT` thay toàn bộ nên form luôn gửi cả bộ dữ liệu, các trường tiền có mặt dù không đổi. Chỉ so với bản đã lưu mới biết có đổi thật hay không. Nhánh này cũng **bỏ qua** kiểm BR5: người đã rời nằm sẵn trong bill nên kiểm sẽ luôn thất bại, trong khi dữ liệu giống hệt bản lưu thì không làm đổi gì.

**BR12 ("khi sửa, BR5 chỉ áp dụng cho người mới thêm")** được cài bằng cách này: bill chưa có ai rời thì mọi người trong `participants` đều phải đang ở nhóm (đúng với cả người cũ lẫn người mới, vì người cũ chắc chắn còn ở nhóm). Bill đã có người rời thì không thêm được ai, vì thêm người là đổi phần chia.

*Ví dụ.* Bill 90.000 ₫ chia đều An, Bình, Dũng. Dũng rời nhóm.
- Đổi tên "Lẩu" thành "Lẩu tối thứ bảy": được (phần chia giống hệt bản lưu).
- Đổi tổng thành 120.000: 409.
- Bỏ Dũng khỏi bill: 409 (phần chia khác bản lưu).
- Xóa bill: 409.

### 3D.7 Xóa mềm

```ts
export async function deleteBill(userId: string, billId: string): Promise<void> {
  const head = await prisma.bill.findUnique({ where: { id: billId }, select: { groupId: true } });
  if (!head) throw notFound();
  await requireMember(userId, head.groupId);

  await prisma.$transaction(async (tx) => {
    await lockGroup(tx, head.groupId);
    const member = await requireMember(userId, head.groupId, tx);
    const bill = await tx.bill.findUnique({ where: { id: billId }, include: BILL_INCLUDE });
    if (!bill) throw notFound();
    if (!canModify(member, bill, userId)) throw forbidden("Chỉ người tạo bill hoặc trưởng nhóm mới xóa được.");
    if (bill.deletedAt) throw new AppError("ALREADY_DELETED", "Bill này đã bị xóa.");
    if ((await departedMembers(tx, bill)).length > 0) {
      throw new AppError("BILL_LOCKED_INACTIVE_MEMBER", "Bill này có người đã rời nhóm nên không xóa được.");
    }
    await tx.bill.update({ where: { id: billId }, data: { deletedAt: new Date(), version: { increment: 1 } } });
  });
}
```

Bill không bị `DELETE` khỏi DB: chỉ đặt `deletedAt`, và tăng `version` để trang đang mở bị nhận ra là cũ. Mọi truy vấn đọc (`getBill`, `listBills`, và sau này sổ nợ) đều lọc `deletedAt: null`, nên số dư tự tính lại như chưa từng có bill đó (BR4: không có bảng nợ để sửa). Giữ lại dòng trong DB để còn dấu vết và để `BillShare` không bị mồ côi.

### 3D.8 Ngày của bill (`lib/dates.ts`)

`occurredAt` là **ngày theo lịch** (`YYYY-MM-DD`), lưu vào cột `DATE`, không có giờ và múi giờ. Mọi phép tính làm trên chuỗi và trên UTC, không dùng getter theo giờ máy.

```ts
export function todayInVietnam(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
```

**Hiển thị và nhập:** người dùng luôn thấy và gõ `DD-MM-YYYY` (`formatYmd`, `parseDmy`, ô `DateField`); API và DB vẫn dùng `YYYY-MM-DD`, nên việc đổi cách hiển thị không đụng tới dữ liệu đã lưu.

Luật "ngày bill không quá hôm nay + 1" tính theo giờ Việt Nam, cộng 1 ngày để chừa chỗ cho người ở múi giờ khác.

*Ví dụ.* Lúc 17:30 UTC ngày 31/12/2026, ở Việt Nam đã là 00:30 ngày 01/01/2027. `todayInVietnam()` trả `2027-01-01`. Người dùng ghi bill ngày 01/01 hợp lệ, dù server chạy ở UTC vẫn đang là ngày 31/12. Test `schemas/bill.test.ts` kiểm đúng ví dụ này.

Ngày mặc định của form tạo bill do **server tính** rồi truyền xuống dưới dạng prop. Client không tự tính lúc render, nếu không server và trình duyệt có thể ra hai ngày khác nhau và gây lỗi hydration.

### 3D.9 Xem trước trong form dùng chính code của server (`lib/bill-draft.ts`)

Form bill hiện phần chia của từng người ngay khi gõ, cùng dòng "Đã chia X / Y" hoặc "Còn thiếu N ₫". Phần này tính bằng `computePreview`, gọi thẳng `splitEqual` và `splitPercent` của `domain/`. `domain/` là code thuần (không import server, Prisma, React) nên chạy được ở trình duyệt.

```ts
export function computePreview(d: BillDraft): Preview {
  const total = d.totalAmount;
  if (total === null || total < 1 || total > 1_000_000_000) return idle("Nhập số tiền của bill để xem cách chia.");
  if (d.selected.length === 0) return idle("Chọn ít nhất một người tham gia.");

  if (d.splitType === "EQUAL") {
    if (total < d.selected.length) {
      return { shares: {}, ok: false, tone: "warn", message: `Tổng tiền ${formatVnd(total)} nhỏ hơn số người (${d.selected.length}), không chia đều được.` };
    }
    return done(splitEqual(total, d.selected, d.payerId), total);
  }

  if (d.splitType === "EXACT") {
    const amounts = d.selected.map((id) => parseMoneyInput(d.exact[id] ?? "") ?? 0);
    const shares = Object.fromEntries(d.selected.map((id, i) => [id, amounts[i]]));
    const diff = total - sum(amounts);
    if (amounts.some((a) => a < 1)) return { shares, ok: false, tone: "warn", message: "Mỗi người tham gia cần một số tiền lớn hơn 0." };
    if (diff > 0) return { shares, ok: false, tone: "warn", message: `Còn thiếu ${formatVnd(diff)} chưa chia cho ai.` };
    if (diff < 0) return { shares, ok: false, tone: "warn", message: `Đang thừa ${formatVnd(-diff)} so với tổng bill.` };
    return { shares, ok: true, tone: "ok", message: `Đã chia ${formatVnd(total)} / ${formatVnd(total)}` };
  }

  // PERCENT
  const pcts = d.selected.map((id) => parsePercentInput(d.percent[id] ?? ""));
  if (pcts.some((p) => !Number.isFinite(p) || p <= 0 || p > 100 || Math.abs(p * 100 - Math.round(p * 100)) > 1e-6)) {
    return idle("Nhập tỷ lệ phần trăm cho từng người (lớn hơn 0, tối đa 2 chữ số thập phân).");
  }
  const bps = pcts.map(percentToBp);
  const bpSum = sum(bps);
  if (bpSum !== 10_000) {
    const left = (10_000 - bpSum) / 100;
    const msg = left > 0 ? `Tổng tỷ lệ là ${(bpSum / 100).toLocaleString("vi-VN")}%, còn thiếu ${left.toLocaleString("vi-VN")}%.` : `Tổng tỷ lệ là ${(bpSum / 100).toLocaleString("vi-VN")}%, đang thừa ${(-left).toLocaleString("vi-VN")}%.`;
    return { shares: {}, ok: false, tone: "warn", message: msg };
  }
  try {
    return done(
      splitPercent(total, d.selected.map((userId, i) => ({ userId, bp: bps[i] })), d.payerId),
      total,
    );
  } catch {
    return { shares: {}, ok: false, tone: "warn", message: "Tổng tiền quá nhỏ để chia theo tỷ lệ này: có người bị chia ra 0 ₫." };
  }
}
```

Vì cùng một đoạn code chạy ở hai nơi, số trên màn hình **khớp số server lưu tới từng đồng**. Test `bill-draft.test.ts` chứng minh điều đó bằng 2000 ca ngẫu nhiên có seed cố định (700 chia đều, 600 theo số tiền, 700 theo phần trăm): với mỗi ca, so phần xem trước với `computeShares` của server.

Xem trước chỉ là tiện ích. Server **không tin** nó: mọi bill gửi lên đều được validate và tính lại từ đầu.

### 3D.10 Chưa làm trong M4 (cố ý)
- **Chia theo món** (mỗi món chọn người ăn): nằm trong danh sách cắt giảm của roadmap. Form hiện có 3 kiểu chia (đều, số tiền, phần trăm). Hàm `itemsToExact` ở domain đã có và có test, chỉ thiếu giao diện.
- **`ResponsiveSheet`:** thay bằng trang riêng `/groups/:gid/bills/new` và `/bills/:bid/edit`. Trang riêng có URL, quay lại được, không phải xử lý sheet, focus trap và bàn phím ảo trên điện thoại.

### 3D.11 Ảnh hóa đơn (M4.4)

Mỗi bill có tối đa một ảnh hóa đơn. Đây là **dữ liệu người dùng tải lên**, nên gần như mọi dòng code ở đây là để phòng thủ. Ảnh đi qua 4 lớp: giới hạn dung lượng, nhận dạng bằng magic bytes, nén lại bằng sharp, và lưu ngoài `public/`.

**Ai được làm gì.** Xem: mọi thành viên của nhóm. Thêm, đổi, xóa: người tạo bill hoặc trưởng nhóm (cùng `canModify` với sửa bill). Người ngoài nhóm, bill đã xóa, bill chưa có ảnh: 404. Bill bị khóa tiền (BR8) vẫn đổi ảnh được: `requirements.md` BR8 ghi rõ "chỉ được sửa tên, mô tả, ngày và ảnh", và ảnh không ảnh hưởng số dư. Đổi ảnh **không tăng `version`**, nên form sửa bill đang mở không bị báo sai là "bill vừa bị người khác sửa".

**Lớp 1: giới hạn dung lượng, không nuốt cả body vào bộ nhớ.** `req.formData()` của Next đọc hết body rồi mới cho ta kiểm. `parseUpload` đọc từng mảnh và dừng ngay khi vượt 5 MB (cộng 64 KB cho phần đầu đuôi multipart), kể cả khi client không khai `Content-Length`:

```ts
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > limit) {
      await reader.cancel();
      throw tooLarge();
    }
    chunks.push(value);
  }
```

Kiểm tay: gửi 8 MB bằng kiểu chunked (không có `Content-Length`): server cắt kết nối ngay, trả 413. Gửi 6 MB bình thường: 413 `FILE_TOO_LARGE`.

**Lớp 2: magic bytes, không tin tên file hay `Content-Type`.** Client có thể đặt tên `a.jpg`, `Content-Type: image/jpeg` cho một file SVG chứa `<script>`. Server đọc vài byte đầu:

```ts
export function detectImageType(b: Uint8Array): ImageKind | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return "png";
  // WebP: "RIFF" + 4 byte độ dài + "WEBP"
  if (b.length >= 12 && [0x52, 0x49, 0x46, 0x46].every((v, i) => b[i] === v) && [0x57, 0x45, 0x42, 0x50].every((v, i) => b[8 + i] === v)) return "webp";
  return null;
}
```

| File | Byte đầu | Kết quả |
|---|---|---|
| JPEG | `FF D8 FF` | nhận |
| PNG | `89 50 4E 47 0D 0A 1A 0A` | nhận |
| WebP | `RIFF` + 4 byte + `WEBP` | nhận |
| SVG, HTML, WAV (`RIFF....WAVE`), rỗng | khác | 415 `UNSUPPORTED_TYPE` |

**Lớp 3: nén lại bằng sharp.** Không lưu file gốc của người dùng; ta lưu ảnh **do sharp vẽ lại**:

```ts
export async function toReceiptWebp(input: Uint8Array): Promise<Buffer> {
  if (detectImageType(input) === null) {
    throw new AppError("UNSUPPORTED_TYPE", "Chỉ nhận ảnh JPEG, PNG hoặc WebP.");
  }
  try {
    return await sharp(input, { limitInputPixels: MAX_PIXELS, failOn: "error" })
      .rotate()
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
  } catch (err) {
    if (err instanceof Error && /pixel limit/i.test(err.message)) {
      throw new AppError("FILE_TOO_LARGE", "Ảnh có kích thước quá lớn. Hãy chụp hoặc chọn ảnh nhỏ hơn.");
    }
    throw new AppError("UNSUPPORTED_TYPE", "Không đọc được ảnh này. Hãy thử ảnh khác.");
  }
}
```

- `failOn: "error"`: file có magic bytes đúng nhưng ruột hỏng thì giải mã lỗi, trả 415.
- `limitInputPixels: 24_000_000`: chặn "bom giải nén". Ví dụ: ảnh PNG đen 6000x5000 chỉ nặng vài chục KB (qua được giới hạn 5 MB) nhưng cần 30 triệu điểm ảnh để giải mã, tức vài trăm MB RAM. Sharp từ chối, ta trả 413.
- `.rotate()` xoay theo EXIF, sau đó metadata **bị bỏ** (sharp mặc định không giữ): vị trí GPS, tên máy ảnh không bị lưu lại. Ảnh chụp dọc vẫn đứng đúng.
- Thu về cạnh dài tối đa 1600 px, WebP chất lượng 80: ảnh chụp điện thoại vài MB còn vài trăm KB.

**Lớp 4: lưu ngoài `public/`, tên do server sinh.** Thư mục `UPLOAD_DIR` (mặc định `./storage/uploads`) không nằm trong `public/`, nên không có đường dẫn tĩnh nào tới file. Mọi lần đọc đều qua `GET /api/bills/:bid/receipt`, nơi service kiểm quyền. Tên file là UUID do `randomUUID()` sinh, và **tên lấy từ DB cũng bị kiểm lại** trước khi ghép đường dẫn:

```ts
const NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;

/** Đường dẫn tuyệt đối của file ảnh. Tên lấy từ DB cũng được kiểm lại, phòng khi dữ liệu bị sửa tay. */
function receiptPath(name: string): string {
  if (!NAME.test(name)) throw new Error("Tên file ảnh không hợp lệ");
  return path.join(receiptsDir(), name);
}
```

Ví dụ: DB bị sửa tay thành `../../../.env` thì `NAME.test(...)` sai, hàm ném lỗi, service trả 404, **không đọc được file ngoài thư mục**. Test `receipt.service.test.ts` làm đúng việc này.

**Ghi file và DB không cùng transaction được**, nên thứ tự được chọn để lỗi nào cũng không để lại file mồ côi:

```ts
export async function setReceipt(userId: string, billId: string, data: Uint8Array): Promise<{ receiptUrl: string }> {
  const { head, member } = await loadHead(userId, billId);
  if (!canModify(member, { createdById: head.createdById }, userId)) throw forbidden("Chỉ người tạo bill hoặc trưởng nhóm mới đổi được ảnh.");
  if (data.byteLength > MAX_UPLOAD_BYTES) throw new AppError("FILE_TOO_LARGE", "Ảnh lớn hơn 5 MB. Hãy chọn ảnh nhỏ hơn.");

  const webp = await toReceiptWebp(data);
  const name = await saveReceiptFile(webp);
  try {
    const old = await prisma.$transaction(async (tx) => {
      await lockGroup(tx, head.groupId);
      const m = await requireMember(userId, head.groupId, tx);
      const bill = await tx.bill.findFirst({ where: { id: billId, deletedAt: null }, select: { createdById: true, receiptPath: true } });
      if (!bill) throw notFound();
      if (!canModify(m, bill, userId)) throw forbidden("Chỉ người tạo bill hoặc trưởng nhóm mới đổi được ảnh.");
      await tx.bill.update({ where: { id: billId }, data: { receiptPath: name } });
      return bill.receiptPath;
    });
    await removeReceiptFile(old);
  } catch (err) {
    await removeReceiptFile(name);
    throw err;
  }
  return { receiptUrl: `/api/bills/${billId}/receipt` };
}
```

1. Kiểm quyền và dung lượng trước (người lạ không làm server tốn CPU nén ảnh).
2. Nén ảnh **ngoài khóa nhóm** (tốn CPU, không nên giữ khóa).
3. Ghi file mới với tên mới (cờ `wx`, không bao giờ ghi đè).
4. Trong transaction: khóa nhóm, kiểm lại quyền và bill chưa xóa, đổi `receiptPath`.
5. Commit xong mới xóa file cũ. Bất kỳ bước 3 đến 5 lỗi: xóa file mới vừa ghi rồi ném lỗi tiếp.

**Phục vụ ảnh** (`app/api/bills/[billId]/receipt/route.ts`): `Content-Type: image/webp`, `X-Content-Type-Options: nosniff` (trình duyệt không được đoán lại loại file), `Content-Security-Policy: default-src 'none'` (dù là ảnh, nếu ai mở thẳng cũng không chạy được gì), `Cache-Control: private, no-cache` (chỉ bộ nhớ đệm của người dùng, và luôn hỏi lại server). `ETag` là tên file; mỗi lần đổi ảnh tên đổi nên ETag đổi. Trình duyệt gửi `If-None-Match` thì server vẫn **kiểm quyền trước**, rồi mới trả 304.

**Ví dụ tính tay, ảnh chụp điện thoại 4000x3000 px, 4,2 MB, có GPS:** dung lượng 4,2 MB ≤ 5 MB nên qua lớp 1. Byte đầu `FF D8 FF` nên qua lớp 2. 12 triệu điểm ảnh ≤ 24 triệu nên sharp chịu giải mã. Xoay theo EXIF, thu về 1600x1200, lưu WebP khoảng 150 KB, không còn GPS. DB ghi `receiptPath = "3f2a...e1.webp"`.

| Thử nghiệm | Kết quả |
|---|---|
| SVG, SVG đổi tên `.jpg` kèm `image/jpeg`, JPEG giả (magic đúng, ruột rác) | 415 |
| 6 MB; 8 MB chunked; PNG 6000x5000 nhỏ nhưng 30 triệu điểm ảnh | 413 |
| Người ngoài nhóm xem, tải lên, xóa | 404 |
| Thành viên không phải người tạo: tải lên, xóa | 403 (xem vẫn được) |
| Trưởng nhóm đổi ảnh của bill người khác | 200 |
| EXIF (tên máy ảnh) sau khi lưu | không còn |
| Đổi ảnh | file cũ bị xóa, thư mục chỉ còn một file |
| `receiptPath` bị sửa thành `../../../.env` | 404 |
| Xóa ảnh hai lần | cả hai 204 |

Code: `server/storage/image.ts`, `server/storage/files.ts`, `server/services/receipt.service.ts`, `parseUpload` trong `server/http.ts`. Test: `tests/server/image.test.ts` (8), `tests/server/receipt.service.test.ts` (9), `tests/lib/receipt-file.test.ts` (3, phần kiểm sớm ở trình duyệt). Form tạo bill gửi ảnh SAU khi bill đã lưu (cần id bill); ảnh lỗi thì bill vẫn còn.

**Chưa xử lý (ghi nhận):** (a) Bill bị xóa mềm thì file ảnh vẫn nằm trên đĩa (giữ được để khôi phục, và đề không có chức năng dọn). (b) Người đã đăng nhập nhưng không thuộc nhóm vẫn khiến server đọc tới 5 MB body trước khi nhận 404, vì xác định bill sau khi đọc body; chấp nhận được ở quy mô đồ án. (c) Ảnh nặng hơn 5 MB bị từ chối thay vì tự thu nhỏ ở trình duyệt.

---

## 3E. Thanh toán, sổ nợ, rời nhóm, xóa nhóm (M5)

Các luật: **BR5** (chỉ người đang ở nhóm), **BR6** (thanh toán > 0, người chuyển khác người nhận), **BR8** (khóa tiền khi có người đã rời, nay áp cả cho thanh toán), **Q6** (trả dư phải xác nhận), **Q8** (ai được ghi, ai được xóa), **Q3/Q5** (rời hoặc bị xóa chỉ khi số dư = 0), **Q11** (xóa nhóm), **Q12** (trưởng nhóm ở một mình vẫn không "rời" được). Code ở `balance.service.ts`, `payment.service.ts`, `membership.service.ts`, `access.ts`.

### 3E.1 Một hàm tính số dư cho mọi nơi: `groupNet`
Sổ nợ, cảnh báo trả dư và mọi điều kiện "số dư = 0" đều gọi **cùng một hàm**, nên không thể có hai con số khác nhau cho cùng một người:

```ts
export async function groupNet(db: Prisma.TransactionClient, groupId: string, excludePaymentId?: string): Promise<Map<string, number>> {
  const { bills, payments } = await loadLedger(db, groupId, excludePaymentId);
  try {
    return computeNet(bills, payments);
  } catch (err) {
    throw fromDomainError(err);
  }
}
```
(`balance.service.ts:31`). `loadLedger` chỉ đọc bill và thanh toán **chưa xóa** (`deletedAt: null`), gồm cả người đã rời. Vì không có bảng nợ (BR4), xóa một bill hay một thanh toán là số dư tự đổi ở lần đọc sau: đó chính là tiêu chí "xóa bill thì số dư tính lại" của M4.3 (đã kiểm bằng trình duyệt).
Khi gọi trong transaction đã `lockGroup`, ta truyền `tx` để số đọc ra không bị bill mới chen vào giữa lúc kiểm và lúc ghi.

**Ví dụ tính tay (ví dụ #4 của đề).** B nợ A 50.000, C nợ A 30.000, A nợ D 20.000. Số dư ròng: A = +50 +30 −20 = **+60.000**, B = **−50.000**, C = **−30.000**, D = **+20.000**; tổng = 0. Gợi ý "để cả nhóm hết nợ" (tham lam, Q7): sắp người nợ giảm dần (B 50, C 30) và người được nợ giảm dần (A 60, D 20), ghép lần lượt lấy `min`: B→A 50.000 (A còn 10.000), C→A 10.000 (C còn 20.000), C→D 20.000. Ba giao dịch, A không phải làm trung gian. Test `payment.service.test.ts` kiểm đúng các con số này.

### 3E.2 Ai được ghi thanh toán (Q8), người chuyển và người nhận còn trong nhóm (BR5, BR6)
```ts
const canRecord = (member: Pick<GroupMember, "role">, userId: string, from: string, to: string) => member.role === "OWNER" || from === userId || to === userId;
```
(`payment.service.ts:23`). Người ngoài nhóm nhận 404 trước; thành viên không liên quan và không phải trưởng nhóm nhận 403; rồi mới tới 422. `assertPair` chặn `from === to` (`SELF_PAYMENT`) và người đã rời (`NOT_ACTIVE_MEMBER`), giống BR5 của bill. DB có thêm CHECK `amount > 0` và `from <> to` làm lớp thứ hai.

### 3E.3 Trả dư phải xác nhận (Q6)
```ts
  const net = (await groupNet(tx, groupId, excludePaymentId)).get(from) ?? 0;
  const owed = Math.max(0, -net);
  if (amount <= owed) return [];
```
(`payment.service.ts:71`). "Đang nợ" tính **trước** khoản này; khi sửa thì `excludePaymentId` bỏ chính khoản đang sửa ra, nếu không sửa một khoản vừa đủ sẽ bị báo trả dư nhầm. Ví dụ: C nợ A 100.000, C chuyển 150.000: `owed = 100.000`, `150.000 > 100.000` nên có cảnh báo; khoản vẫn được phép, A thành nợ C 50.000.

**Xác nhận trước khi lưu (sửa Q6 ngày 2027-01-01).** Có cảnh báo mà chưa có cờ `confirmOverpayment` thì server ném 409, **trước mọi lệnh ghi** và trong lúc đang giữ khóa nhóm:
```ts
function requireOverpaymentConfirmed(warnings: Warning[], confirmed: boolean | undefined): void {
  if (warnings.length > 0 && !confirmed) throw new AppError("OVERPAYMENT_NOT_CONFIRMED", warnings[0].message);
}
```
Vì số "đang nợ" dùng để hỏi và số dùng để ghi cùng nằm trong một transaction đã khóa, không ai chen bill vào giữa. Việc quyết định "có trả dư không" nằm hoàn toàn ở server (máy khách không tự tính số nợ nên không thể tính sai); form chỉ hiện câu hỏi khi nhận 409 và gửi lại kèm cờ khi người dùng bấm "Vẫn ghi nhận". Sửa bất kỳ ô nào trong lúc đang hỏi thì câu hỏi bị hủy, vì xác nhận chỉ đúng với con số đã hỏi.

### 3E.4 Sửa và xóa thanh toán; khóa tiền (BR8)
Sửa kiểm `version` như bill (`updateMany where {id, version, deletedAt: null}` rồi `increment`), thứ tự lỗi 404 → 403 → 409 `ALREADY_DELETED` → 409 `STALE_VERSION` → 409 khóa → 422. Quyền sửa: Q8 được kiểm lại trên **cặp mới**. Xóa: người tạo, trưởng nhóm, hoặc **người nhận**. Nếu một trong hai người của khoản đã rời nhóm thì chỉ đổi được ghi chú và ngày; đổi tiền hoặc xóa là 409 `PAYMENT_LOCKED_INACTIVE_MEMBER`, nếu không người đã rời (số dư đã = 0 lúc rời) sẽ bị đổi số dư sau lưng họ. API trả thêm `canEdit`, `canDelete`, `lockedFields` để giao diện ẩn nút đúng.

### 3E.5 Rời nhóm, xóa thành viên (Q3, Q5)
```ts
    const net = (await groupNet(tx, groupId)).get(userId) ?? 0;
    if (net !== 0) throw new AppError("BALANCE_NOT_ZERO", `${describeNet(net, "self")}. Hãy thanh toán hết trước khi rời nhóm.`);
    await tx.groupMember.update({ where: { groupId_userId: { groupId, userId } }, data: { leftAt: new Date() } });
```
(`membership.service.ts:32`). Toàn bộ nằm trong `$transaction` sau `lockGroup`, nên bill hay thanh toán khác không chen được giữa "kiểm số dư" và "đặt `leftAt`". Test đua (`payment.service.test.ts`, 6 vòng) cho một người rời nhóm đồng thời với một khoản thanh toán tới: kết quả luôn nhất quán (hoặc rời được và khoản bị từ chối, hoặc khoản ghi trước và việc rời bị 409). Thông báo 409 nói rõ số tiền ("Bạn đang nợ 100.000 ₫…"). Xóa thành viên cùng điều kiện, thêm: chỉ trưởng nhóm (403), không xóa chính mình (422 `CANNOT_REMOVE_OWNER`).

### 3E.6 Trưởng nhóm: chuyển quyền, và vì sao không "rời" một mình (Q4, Q12)
Trưởng nhóm bấm "Rời nhóm" luôn bị 409 `OWNER_MUST_TRANSFER`: còn người khác thì gợi ý chuyển quyền, ở một mình thì gợi ý xóa nhóm (Q12). Chuyển quyền hạ người cũ xuống `MEMBER` **trước** rồi mới nâng người mới, vì DB có unique index "một trưởng nhóm mỗi nhóm" (nâng trước thì có lúc hai OWNER và DB từ chối); cuối cùng đếm lại phải đúng một, sai thì rollback.

### 3E.7 Xóa nhóm (Q11)
```ts
    const open = [...(await groupNet(tx, groupId)).values()].filter((v) => v !== 0).length;
    if (open > 0) throw new AppError("BALANCE_NOT_ZERO", `Còn ${open} người chưa hết nợ. Hãy thanh toán hết trước khi xóa nhóm.`);
    await tx.group.update({ where: { id: groupId }, data: { deletedAt: new Date() } });
```
(`membership.service.ts:85`). Xóa **mềm** bằng cột mới `Group.deletedAt` (migration `20270101103718_group_soft_delete`). `requireMember` coi nhóm đã xóa như không tồn tại (404 với tất cả), `lockGroup` lọc `deletedAt IS NULL`, `listMyGroups` và tra mã mời cũng lọc, nên mã mời ngừng dùng được và không ghi được bill vào nhóm đã xóa. Dữ liệu vẫn còn trong DB.

### 3E.8 Chưa làm trong M5 (cố ý)
Hoạt ảnh "gạch nợ" (mục cắt giảm #1); chia sẻ lời nhắc bằng Web Share (chỉ sao chép vào bộ nhớ tạm). Thống kê đã làm ở M6 (mục 3F).

---

## 3F. Thống kê và trang chủ (M6)

Luật: **FR-S1** (tổng chi tiêu chỉ tính bill, không tính thanh toán), **FR-S2** (theo tháng), **FR-S3** (người trả nhiều nhất, người đang nợ nhiều nhất), **FR-S4** (đã trả và đã tiêu của từng người, lọc theo tháng), **FR-S5** (trang chủ: bạn đã tiêu bao nhiêu mỗi nhóm), **FR-S6** (khoản nợ nổi bật, bill mới nhất). Code ở `domain/stats.ts` (hàm thuần), `stats.service.ts`, `schemas/stats.ts`. Các quyết định đã chốt với chủ đề tài: "đã tiêu" = tổng các phần **bạn phải chịu**; `topDebtor` luôn là nợ **hiện tại**, không đổi theo bộ lọc tháng.

### 3F.1 `computeStats`: một vòng duyệt bill, rồi kiểm tra chéo
Hàm nhận bill (không nhận thanh toán, nên thanh toán không thể lọt vào chi tiêu) và danh sách tháng cần xem. Tháng lấy bằng cắt chuỗi `occurredAt.slice(0, 7)`: cột DATE không có múi giờ nên không lệch ngày.

```ts
  let totalSpent = 0;
  let billCount = 0;
  for (const bill of bills) {
    if (bill.deletedAt != null) continue;
    const month = bill.occurredAt.slice(0, 7);
    if (!inRange.has(month)) continue;
    const sum = bill.shares.reduce((s, x) => s + x.amount, 0);
    if (sum !== bill.totalAmount) {
      throw new DomainError("SHARE_SUM_MISMATCH", `Tổng các phần (${fmt(sum)}) khác tổng bill (${fmt(bill.totalAmount)}).`);
    }
    const m = byMonth.get(month)!;
    m.total += bill.totalAmount;
    m.billCount += 1;
    totalSpent += bill.totalAmount;
    billCount += 1;
    of(bill.payerId).paid += bill.totalAmount;
    for (const s of bill.shares) of(s.userId).consumed += s.amount;
  }
```

Sau vòng lặp, ba tổng phải trùng nhau, nếu không dữ liệu đã hỏng và hàm ném lỗi thay vì trả số sai:

```ts
  const paidSum = byMember.reduce((s, x) => s + x.paid, 0);
  const consumedSum = byMember.reduce((s, x) => s + x.consumed, 0);
  if (paidSum !== totalSpent || consumedSum !== totalSpent) {
    throw new DomainError("BALANCE_MISMATCH", `Đã trả (${fmt(paidSum)}), đã tiêu (${fmt(consumedSum)}) và tổng (${fmt(totalSpent)}) phải bằng nhau.`);
  }
```

**Ví dụ tính tay** (khoảng 11 đến 12 năm 2026, đúng như `stats.service.test.ts`): bill 1 (01-11, A trả 300.000, chia đều A, B, C: 100.000 mỗi người), bill 2 (30-11, B trả 100.000, A và B mỗi người 50.000), bill 3 (01-12, C trả 60.000, B và C mỗi người 30.000). Tổng = 300.000 + 100.000 + 60.000 = **460.000**. Tháng 11 = 400.000 (2 bill), tháng 12 = 60.000 (1 bill). A: đã trả 300.000, đã tiêu 100.000 + 50.000 = 150.000. B: trả 100.000, tiêu 100.000 + 50.000 + 30.000 = 180.000. C: trả 60.000, tiêu 100.000 + 30.000 = 130.000. Cộng cột đã trả = 460.000, cộng cột đã tiêu = 150.000 + 180.000 + 130.000 = 460.000: khớp. Bill ngày 31-10 (nằm ngoài khoảng), bill đã xóa mềm 999.000 và khoản B chuyển A 50.000 **không** có mặt trong các số trên.

### 3F.2 Lọc theo tháng bằng cột DATE, không qua múi giờ
Service lấy bill có ngày từ mùng 1 của tháng đầu đến **trước** mùng 1 của tháng sau tháng cuối, nên ngày 31 và mùng 1 không bao giờ bị tính nhầm sang tháng kề:

```ts
        occurredAt: { gte: ymdToDate(`${range.from}-01`), lt: ymdToDate(`${addMonths(range.to, 1)}-01`) },
```

Tháng trống vẫn có dòng 0 ₫ (biểu đồ liền mạch). Khoảng tối đa 24 tháng, mặc định 6 tháng gần nhất; `from`/`to` sai dạng, ngược thứ tự hoặc quá dài bị `statsQuery` (`.strict()`) từ chối 422, còn trang web thì rơi về khoảng mặc định và báo cho người dùng.

### 3F.3 `topDebtor` là nợ hiện tại của cả nhóm
Lấy từ `groupNet` (cùng nguồn với sổ nợ), người có số dư âm nhỏ nhất, bằng nhau thì `userId` nhỏ hơn; không ai âm thì `null`:

```ts
  const debtor = [...net].filter(([, v]) => v < 0).sort(([ia, a], [ib, b]) => a - b || compareId(ia, ib))[0];
```

Vì nợ là số cộng dồn nên "nợ trong tháng 11" không có nghĩa; giao diện ghi rõ "Tính đến hôm nay, không theo khoảng tháng". Người đã rời nhóm vẫn hiện ở bảng theo thành viên (kèm `isActive: false`) nếu có số trong khoảng; người đang ở nhóm luôn hiện, kể cả 0 ₫.

### 3F.4 Trang chủ: `getMySummary`
Chỉ tính các nhóm bạn **đang ở** và chưa bị xóa. `mySpent` là tổng các dòng `BillShare` của chính bạn trong bill chưa xóa:

```ts
  const spent = new Map<string, number>();
  for (const s of myShares) spent.set(s.bill.groupId, (spent.get(s.bill.groupId) ?? 0) + s.amount);
```

`highlights` lấy từ `me.owes` và `me.owedBy` của từng nhóm, tức đúng danh sách "Để cả nhóm hết nợ" (tham lam, không phải nợ theo cặp), nên con số khớp trang nhóm và dùng được cho nút [Trả] và [Nhắc]. Lớn nhất trước, tối đa 5:

```ts
  const highlights = memberships
    .flatMap((m, i) => [
      ...balances[i].me.owes.map((o) => ({ kind: "owe" as const, groupId: m.group.id, groupName: m.group.name, userId: o.userId, name: o.name, amount: o.amount })),
      ...balances[i].me.owedBy.map((o) => ({ kind: "owed" as const, groupId: m.group.id, groupName: m.group.name, userId: o.userId, name: o.name, amount: o.amount })),
    ])
    .sort((a, b) => b.amount - a.amount || compareId(a.userId, b.userId) || compareId(a.groupId, b.groupId))
    .slice(0, HIGHLIGHT_LIMIT);
```

`latestBills` lấy 10 bill mới nhất chỉ từ các nhóm đó, kèm `myShare` (null nếu bạn không tham gia bill). Người đã rời nhóm không thấy bill phát sinh sau đó ở trang chủ (có test).

**Đánh đổi:** mỗi nhóm trên trang chủ gọi `getBalances` một lần (tính sổ nợ từ bill và thanh toán). Với quy mô đồ án (vài nhóm, vài trăm bill) là vài chục ms; nếu nhóm lớn sẽ phải lưu đệm.

### 3F.5 Biểu đồ
`MonthlyChart` dùng shadcn chart (Recharts 3.8, hỗ trợ React 19), nạp bằng `next/dynamic` với `ssr: false` nên không làm nặng trang. Một chuỗi nên một màu (`--muc`), cột dày tối đa 24px, đầu cột bo 4px, lưới ngang mờ. Bảng dữ liệu `sr-only` được render ở server trong `StatsChart`, nên người dùng trình đọc màn hình (hoặc khi JavaScript chưa chạy) vẫn đọc đủ số. Bảng "Theo thành viên" là `<table>` thật có `<caption>`.

### 3F.6 Chưa làm trong M6 (cố ý)
Số liệu "khớp với seed" (tiêu chí M6.1) chưa kiểm được vì seed là M7; đã kiểm bằng ví dụ tính tay. Biểu đồ theo thành viên và top chỉ hiển thị dạng bảng, không có biểu đồ thứ hai (mục cắt giảm #3 nếu thiếu thời gian).

---

## 4. Tầng API `src/server/` (M0)

### 4.1 `http.ts`: cổng chung của mọi API

#### Chống CSRF: `assertSameOrigin`
**Nghiệp vụ bảo vệ:** người dùng đã đăng nhập không bị trang khác lừa gửi lệnh ghi (tạo bill, ghi thanh toán) mà không biết.

```ts
// src/server/http.ts
export function assertSameOrigin(req: Request): void {
  if (!MUTATING.has(req.method)) return;
  const origin = req.headers.get("origin");
  // Chạy local, không có reverse proxy, nên không tin x-forwarded-host.
  const host = req.headers.get("host");
  let originHost: string | null = null;
  try {
    originHost = origin ? new URL(origin).host : null;
  } catch {
    originHost = null;
  }
  if (!originHost || !host || originHost !== host) {
    throw new AppError("BAD_ORIGIN", "Yêu cầu không hợp lệ.");
  }
}
```
Đọc:
- Chỉ kiểm POST, PUT, PATCH, DELETE (`MUTATING`). GET chỉ đọc nên không cần.
- Lấy `Origin` (trình duyệt tự gắn, trang độc không giả được) và `Host` (máy chủ mình).
- Lấy phần `host` của `Origin`. `Origin` hỏng thì coi như không có.
- Thiếu, hoặc **khác nhau** thì từ chối 403.

| Tình huống | `Origin` | `Host` | Kết quả |
|---|---|---|---|
| Form của app | `http://localhost:3000` | `localhost:3000` | Cho qua |
| Trang độc `evil.com` gửi lệnh | `http://evil.com` | `localhost:3000` | **403** |
| Công cụ không gửi Origin | (không có) | `localhost:3000` | **403** (khi thử bằng file `.http` phải tự thêm Origin) |
| Kẻ giả `x-forwarded-host: evil.com` | `http://evil.com` | `localhost:3000` | **403** (không đọc header giả) |

#### Bọc API: `handler`
```ts
// src/server/http.ts
export function handler<C>(fn: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    try {
      assertSameOrigin(req);
      return await fn(req, ctx);
    } catch (err) {
      return errorResponse(err);
    }
  };
}
```
Mọi `route.ts` sau này sẽ viết `export const POST = handler(async (req) => {...})`. Hàm bọc làm hai việc: **kiểm Origin trước**, và **bắt mọi lỗi** để đổi thành JSON chuẩn. Nhờ vậy từng route không cần tự viết `try/catch`, và không route nào quên kiểm Origin. **Kiểm quyền cố ý không đặt ở đây** vì quyền phụ thuộc dữ liệu cụ thể (ai là người tạo bill này), nên làm trong service.

#### Che lỗi hệ thống: `errorResponse`
```ts
// src/server/http.ts
  console.error("[api] unhandled error", err);
  return Response.json(
    { error: { code: "INTERNAL", message: "Có lỗi xảy ra phía máy chủ. Thử lại sau." } },
    { status: 500 },
  );
```
Lỗi **lường trước** (`AppError`) trả đúng mã và thông báo. Lỗi **không lường trước** chỉ ghi vào log phía server, người dùng chỉ thấy câu chung chung. Lý do: nội dung lỗi thật có thể chứa câu SQL, đường dẫn file hay mật khẩu. Test `http.test.ts` đã chứng minh chuỗi `password=secret` không lọt ra response.

#### Kiểm dữ liệu vào: `parseJson`
```ts
// src/server/http.ts
  const type = (req.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase();
  if (type !== "application/json") {
    throw new AppError("UNSUPPORTED_TYPE", "Body phải gửi kèm Content-Type: application/json.");
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new AppError("VALIDATION_ERROR", "Body phải là JSON hợp lệ.");
  }
  const result = schema.safeParse(body);
  if (!result.success) throw validationError(result.error);
  return result.data;
```
**Content-Type (M8.2):** `architecture.md` §7 yêu cầu body phải là JSON. Nếu không kiểm, trình duyệt có thể gửi chéo trang một form `text/plain` mà server vẫn `req.json()` được. Lớp chính chống CSRF vẫn là `assertSameOrigin`, đây là lớp thứ hai. Kiểm trong `parseJson` chứ không trong `handler()` vì các route không có body (rời nhóm, vào nhóm, tạo lại mã mời) không gửi header này. Ví dụ tính tay: `Content-Type: Application/JSON; charset=utf-8` → cắt trước `;`, bỏ khoảng trắng, hạ chữ thường → `application/json` → qua. `text/plain` hoặc thiếu header → 415, chưa đọc body. Test: `tests/server/http.test.ts` (4 ca mới).

Schema zod dùng `.strict()`: dữ liệu có **trường lạ cũng bị từ chối**. Nhờ đó client không lén gửi thêm `createdById` hay `role: "OWNER"`. Dữ liệu trả về đã có kiểu chắc chắn, các tầng dưới khỏi phải kiểm lại.

### 4.2 `errors.ts`: lỗi có mã ổn định
```ts
// src/server/services/errors.ts
    this.status = STATUS[code];
// ...
export const notFound = () => new AppError("NOT_FOUND", "Không tìm thấy.");
```
Mỗi lỗi có `code` cố định (`STALE_VERSION`, `SHARE_SUM_MISMATCH`…) để giao diện xử lý theo mã, và bảng `STATUS` đổi mã thành HTTP status. **Người ngoài nhóm nhận `NOT_FOUND` (404), không phải 403**: 403 nghĩa là "có tồn tại nhưng anh không được xem", tức là tiết lộ nhóm đó có thật.

### 4.3 `db.ts`: một kết nối dùng chung
```ts
// src/server/db.ts
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({ log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"] });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
```
Đọc: nếu đã có `prisma` cất trong `globalThis` thì dùng lại (`??`), chưa có mới tạo. Khi phát triển, Next nạp lại code sau mỗi lần lưu file; không cất lại thì mỗi lần tạo một kết nối mới, vài chục lần là Postgres báo hết kết nối.

---

## 5. Ràng buộc ở tầng database (M0)

Cùng các luật nghiệp vụ, DB kiểm thêm một lần nữa bằng SQL. Đây là lớp cuối: lỡ code có chỗ sót thì dữ liệu sai vẫn không lọt vào.

```sql
-- prisma/migrations/20261214165227_init/migration.sql
ALTER TABLE "Bill"        ADD CONSTRAINT "Bill_total_pos"       CHECK ("totalAmount" > 0);
ALTER TABLE "BillShare"   ADD CONSTRAINT "BillShare_amount_pos" CHECK ("amount" > 0);
ALTER TABLE "Payment"     ADD CONSTRAINT "Payment_from_ne_to"   CHECK ("fromUserId" <> "toUserId");
ALTER TABLE "User"        ADD CONSTRAINT "User_email_lower"     CHECK ("email" = lower("email"));
CREATE UNIQUE INDEX "GroupMember_one_active_owner"
  ON "GroupMember"("groupId") WHERE "role" = 'OWNER' AND "leftAt" IS NULL;
```

| Ràng buộc | Luật bảo vệ | Ý nghĩa |
|---|---|---|
| `Bill_total_pos`, `BillShare_amount_pos` | BR9 | Tổng bill và mọi phần chia phải dương |
| `Payment_from_ne_to` | BR6 | Không ai tự trả cho chính mình |
| `User_email_lower` | | Email luôn viết thường, nên `A@x.vn` và `a@x.vn` không thành hai tài khoản |
| `GroupMember_one_active_owner` | | **Partial unique index**: chỉ xét các dòng `role = OWNER` và chưa rời nhóm, mỗi nhóm chỉ được một dòng. Hai trưởng nhóm cùng lúc là không thể, nhưng một người đã rời nhóm vẫn có thể còn dòng OWNER cũ trong lịch sử |

Còn 4 ràng buộc nữa (`Payment_amount_pos`, `BillShare_bp_range`, `GroupMember_left_after_join`, `Group_invite_format`), xem trực tiếp trong file `migration.sql`.

**Bằng chứng:** ngày 2026-12-14 đã thử chèn tiền âm, tự trả cho chính mình, email viết hoa và hai trưởng nhóm. Postgres từ chối cả bốn.

---

## 6. Chưa làm (sẽ bổ sung vào file này khi xong)

| Module | Sẽ giải thích ở đây |
|---|---|
| M6 Thống kê | Công thức "đã trả", "đã tiêu", gom theo tháng |

Quy tắc giữ file này đầy đủ nằm trong `CLAUDE.md`.
