import { z } from "zod";
import { isValidYmd, todayInVietnam } from "@/lib/dates";
import { moneyField } from "./bill";

const idField = z.string().min(1).max(64);

/** Ngày thanh toán: `YYYY-MM-DD`, có thật, không ở tương lai (theo giờ Việt Nam). Khác bill: không chừa thêm 1 ngày. */
export const paidAtField = z
  .string()
  .refine(isValidYmd, "Ngày không hợp lệ.")
  .refine((v) => v <= todayInVietnam(), "Ngày thanh toán không được ở tương lai.");

const common = {
  fromUserId: idField,
  toUserId: idField,
  amount: moneyField,
  note: z
    .string()
    .trim()
    .max(200, "Ghi chú tối đa 200 ký tự.")
    .nullish()
    .transform((v) => (v ? v : null)),
  /** Bỏ trống thì server lấy hôm nay (giờ Việt Nam). */
  paidAt: paidAtField.optional(),
  /** Trả dư (nhiều hơn số đang nợ) phải được xác nhận: chưa có cờ này thì server từ chối, không ghi gì. */
  confirmOverpayment: z.boolean().optional(),
};

/** `.strict()`: từ chối mọi khóa lạ (`createdById`, `groupId`...). */
export const createPaymentSchema = z.object(common).strict();
export const updatePaymentSchema = z.object({ ...common, version: z.number().int().min(0) }).strict();
export type PaymentInput = z.output<typeof createPaymentSchema>;
export type UpdatePaymentInput = z.output<typeof updatePaymentSchema>;

export const listPaymentsQuery = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    /** Chỉ lấy khoản có người này là người chuyển hoặc người nhận. */
    userId: idField.optional(),
  })
  .strict();
export type ListPaymentsQuery = z.output<typeof listPaymentsQuery>;
