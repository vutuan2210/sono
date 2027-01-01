const nf = new Intl.NumberFormat("vi-VN");

/** 1234567 → "1.234.567" (không kèm ký hiệu). Tiền luôn là số nguyên VND. */
export function formatAmount(amount: number): string {
  return nf.format(amount);
}

/** 1234567 → "1.234.567 ₫" với khoảng trắng không ngắt dòng. */
export function formatVnd(amount: number): string {
  return `${nf.format(amount)} ₫`;
}
