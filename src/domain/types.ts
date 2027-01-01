// Kiểu dữ liệu dùng chung cho các hàm tính toán trong domain/.
// Chỉ có kiểu, không có logic. Mọi số tiền là số nguyên VND.

export type UserId = string;

/** Phần một người phải chịu trong một bill. */
export interface Share {
  userId: UserId;
  amount: number;
}

/** Một lần chuyển tiền (gợi ý hoặc nợ theo cặp): `from` phải trả cho `to`. */
export interface Transfer {
  from: UserId;
  to: UserId;
  amount: number;
}

/** Phần của bill mà hàm tính số dư cần biết. Bản ghi Prisma `Bill` + `shares` khớp kiểu này. */
export interface BillLike {
  payerId: UserId;
  totalAmount: number;
  shares: Share[];
  /** Khác null/undefined nghĩa là bill đã xóa mềm, không được tính. */
  deletedAt?: Date | null;
}

/** Bản ghi `Payment` của Prisma khớp kiểu này. */
export interface PaymentLike {
  fromUserId: UserId;
  toUserId: UserId;
  amount: number;
  deletedAt?: Date | null;
}
