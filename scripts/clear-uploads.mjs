// Xóa ảnh đã upload (hóa đơn, avatar) trước khi dựng lại DB, vì sau reset không còn bill nào trỏ tới các file đó.
// Chỉ xóa bên trong thư mục UPLOAD_DIR (mặc định ./storage/uploads) và chỉ khi nó nằm trong dự án.
import { existsSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";

const root = path.resolve(process.cwd(), process.env.UPLOAD_DIR ?? "./storage/uploads");
if (!root.startsWith(process.cwd() + path.sep)) {
  console.log(`Bỏ qua: UPLOAD_DIR (${root}) nằm ngoài dự án, không tự xóa.`);
  process.exit(0);
}
if (existsSync(root)) {
  for (const name of readdirSync(root)) rmSync(path.join(root, name), { recursive: true, force: true });
  console.log(`Đã dọn ${root}`);
}
