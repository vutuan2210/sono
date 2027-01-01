# CLAUDE.md: Đề 3, sổ nợ nhóm

@AGENTS.md

## Bối cảnh
- Đồ án sinh viên, **1 người làm**, hạn khoảng 2027-01-04.
- Đề bài: `D:\project1\topic\de3.pdf`. Tài liệu chính thức nằm trong `docs/`. Đọc tài liệu trước khi sửa code.
- Ngôn ngữ: giao diện và tài liệu viết **tiếng Việt**. Tên biến, hàm, file viết tiếng Anh.

## Quy trình làm việc
- Làm theo từng phase, có cổng duyệt. **Không code khi kiến trúc và roadmap chưa được chủ đề tài duyệt.**
- Không tự đoán yêu cầu nghiệp vụ chưa rõ. Hỏi lại, rồi ghi câu trả lời vào `docs/requirements.md` §9–10.
- **Không làm tính năng mở rộng** (requirements §7) khi M0–M9 trong roadmap chưa xong. Xong thì nhắc chủ đề tài để chọn.
- Giao diện: làm theo `docs/design-system.md`. Quy trình là Design → chọn component (21st.dev, shadcn) → code → test trên trình duyệt (Playwright) → review (`web-design-guidelines`, `21st check`) → chỉnh sửa. Một trang chỉ coi là xong khi đã mở thật trên trình duyệt.
- Code thay đổi thì cập nhật tài liệu liên quan ngay trong cùng lượt.
- **Mỗi file mới phải có mục trong `docs/code-walkthrough.md`** (vai trò, nguồn gốc, bên trong, vì sao, câu có thể bị hỏi), viết ngay trong lượt tạo file. Sửa file mà làm lệch số dòng đã trích thì cập nhật luôn.
- **Mỗi luật nghiệp vụ hoặc hàm lõi mới** (tính tiền, quyền, transaction, bảo mật) phải có mục trong `docs/business-logic.md`: luật nào được cài, đoạn code trích nguyên văn, ví dụ tính tay. Cập nhật bảng BR1–BR13 ở mục 2 của file đó. `code-walkthrough.md` nói file để làm gì, `business-logic.md` nói code bên trong chạy ra sao.

## Quy tắc kỹ thuật bắt buộc
- **Tiền là số nguyên VND (`Int`).** Không dùng float, BigInt hay Decimal. Phần trăm lưu bằng basis point (`percentBp`).
- **Không có bảng nợ.** Số dư luôn được tính từ Bill, BillShare và Payment, bằng hàm thuần trong `src/domain/`.
- **Mọi thao tác ghi đều qua route handler `/api/*`.** Không dùng server action. Server component đọc dữ liệu bằng cách gọi service trực tiếp.
- **Kiểm quyền nằm trong service** (`src/server/services/access.ts`), gọi ngay dòng đầu. Không coi middleware là lớp bảo mật. Bill và payment lấy `groupId` từ chính bản ghi. Người ngoài nhóm nhận 404.
- **Ghi làm thay đổi số dư** thì dùng `prisma.$transaction` và gọi `lockGroup` đầu tiên. Bill và Payment kiểm `version` khi sửa.
- **Xóa mềm** (`deletedAt`, `leftAt`). Mọi truy vấn đều lọc `deletedAt: null`.
- **Chia phần dư:** người trả được ưu tiên trước, sau đó theo `userId` tăng dần. Luôn assert Σ phần chia = tổng bill và Σ số dư = 0.
- **Validate** bằng zod `.strict()`, schema dùng chung ở `src/schemas/`. `createdById` chỉ lấy từ session.
- **Ảnh** để ngoài `public/`, kiểm tra magic bytes, re-encode bằng sharp, và chỉ phục vụ qua `/api/bills/:bid/receipt` (có kiểm quyền). Avatar (`/api/users/:uid/avatar`) đã cắt khỏi phạm vi, chưa xây; nếu làm lại thì cũng phải phục vụ qua endpoint có kiểm quyền.
- **Ghim Prisma 6.** Đọc tài liệu đúng phiên bản Next.js đã cài, vì Next 16 có thay đổi về `proxy.ts` và `params` dạng async.

## Lệnh (chạy ở thư mục gốc `de3/`)
- `npm run db:up`: chạy Postgres (Docker, project `sono-no-nhom`, cổng **5433** vì máy đã có Postgres riêng ở 5432).
- `npm run dev`: chạy app. `npm run build`: build production.
- `npm test`, `npm run typecheck`, `npm run lint`: phải sạch trước khi coi task là xong. **`npm test` cần Postgres đang chạy (`npm run db:up`)**: test của `bill.service` chạy trên DB thật. Các file test đụng DB (`bill.service`, `receipt.service`, và payment, ledger ở M5) chạy song song được vì mỗi file tạo user và nhóm riêng theo `tag` ngẫu nhiên và chỉ dọn đúng dữ liệu của mình; thư mục ảnh tạm (`UPLOAD_DIR`) cũng riêng theo từng file. **Giữ nguyên quy ước này** cho mọi test DB mới: đừng dùng dữ liệu chung, đừng `deleteMany` không lọc.
- `npm run db:migrate`: tạo hoặc áp migration. Ràng buộc CHECK và partial index được viết tay trong migration `init`.
- `npm run db:reset`: xóa DB, migrate lại và seed.

## Ghi chú môi trường
- Next **16.5** bật `cacheComponents`: dữ liệu mặc định là động. Không dùng `force-dynamic`, không dùng `use cache` cho dữ liệu người dùng. Middleware nay là `src/proxy.ts`. Đọc `node_modules/next/dist/docs/` (xem `AGENTS.md`) trước khi dùng API Next.
- shadcn bản mới dùng Base UI (`@base-ui/react`) và gói `cn`, không dùng Radix.
- Vitest chạy trên vite 8/rolldown. Trên Windows cần gói `@rolldown/binding-win32-x64-msvc` (đã ghim trong devDependencies).
