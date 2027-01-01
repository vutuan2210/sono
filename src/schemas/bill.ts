import { z } from "zod";
import { addDaysYmd, isValidYmd, todayInVietnam } from "@/lib/dates";

/** Tiền VND: số nguyên 1 đến 1 tỷ (khớp `assertMoney` trong domain và CHECK của DB). */
export const moneyField = z
  .number("Hãy nhập số tiền.")
  .int("Số tiền phải là số nguyên, không có phần lẻ.")
  .min(1, "Số tiền phải lớn hơn 0.")
  .max(1_000_000_000, "Số tiền tối đa 1.000.000.000 ₫.");

const idField = z.string().min(1).max(64);

/** Ngày bill: `YYYY-MM-DD`, có thật, và không quá "hôm nay + 1 ngày" theo giờ VN (chừa chỗ cho chênh múi giờ). */
export const occurredAtField = z
  .string()
  .refine(isValidYmd, "Ngày không hợp lệ.")
  .refine((v) => v <= addDaysYmd(todayInVietnam(), 1), "Ngày của bill không được ở tương lai.");

/**
 * Phần trăm gửi lên dưới dạng số có tối đa 2 chữ số thập phân (33,33). Không kiểm bằng `Number.isInteger(p*100)`
 * vì số thực hay lệch: 4.35*100 = 434.99999999999994 và 0.57*100 = 56.99999999999999. So với số nguyên gần nhất, với sai số nhỏ, thì đúng.
 */
export const percentField = z
  .number("Hãy nhập tỷ lệ phần trăm.")
  .gt(0, "Tỷ lệ phải lớn hơn 0%.")
  .max(100, "Tỷ lệ không quá 100%.")
  .refine((p) => Math.abs(p * 100 - Math.round(p * 100)) < 1e-6, "Tỷ lệ chỉ có tối đa 2 chữ số thập phân.");

/** Đổi % sang basis point (1% = 100 bp). Client gửi % nguyên dạng; hàm này dùng chung cho server và phần xem trước của form. */
export const percentToBp = (percent: number): number => Math.round(percent * 100);

const common = {
  title: z.string().trim().min(1, "Hãy nhập tên bill.").max(100, "Tên bill tối đa 100 ký tự."),
  description: z
    .string()
    .trim()
    .max(1000, "Ghi chú tối đa 1000 ký tự.")
    .nullish()
    .transform((v) => (v ? v : null)),
  occurredAt: occurredAtField,
  totalAmount: moneyField,
  payerId: idField,
};

const participants = <T extends z.ZodType>(item: T) => z.array(item).min(1, "Chọn ít nhất một người tham gia.").max(50, "Tối đa 50 người.");

const equalParticipant = z.object({ userId: idField }).strict();
const exactParticipant = z.object({ userId: idField, amount: moneyField }).strict();
const percentParticipant = z.object({ userId: idField, percent: percentField }).strict();

/** `extra` thêm vào mọi kiểu chia (dùng cho `version` khi sửa). `.strict()`: từ chối mọi khóa lạ như `createdById`. */
function billSchema<S extends z.ZodRawShape>(extra: S) {
  return z.discriminatedUnion("splitType", [
    z.object({ ...common, ...extra, splitType: z.literal("EQUAL"), participants: participants(equalParticipant) }).strict(),
    z.object({ ...common, ...extra, splitType: z.literal("EXACT"), participants: participants(exactParticipant) }).strict(),
    z.object({ ...common, ...extra, splitType: z.literal("PERCENT"), participants: participants(percentParticipant) }).strict(),
  ]);
}

export const createBillSchema = billSchema({});
export const updateBillSchema = billSchema({ version: z.number().int().min(0) });

export type BillInput = z.output<typeof createBillSchema>;
export type UpdateBillInput = z.output<typeof updateBillSchema>;

/** Query của danh sách bill. `coerce` vì query string luôn là chuỗi. */
export const listBillsQuery = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    from: z.string().refine(isValidYmd, "Ngày bắt đầu không hợp lệ.").optional(),
    to: z.string().refine(isValidYmd, "Ngày kết thúc không hợp lệ.").optional(),
  })
  .strict();
export type ListBillsQuery = z.output<typeof listBillsQuery>;
