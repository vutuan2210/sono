"use client";

import { useLayoutEffect, useRef, type ComponentProps, type KeyboardEvent } from "react";
import { TextField } from "@/components/form-field";
import { parseMoneyInput } from "@/lib/bill-draft";
import { formatAmount } from "@/lib/format-vnd";

/**
 * Logic chung của mọi ô nhập tiền VND. Người dùng gõ 300000 hoặc 300.000 đều được: mọi ký tự không phải chữ số bị bỏ,
 * rồi hiển thị lại có dấu chấm ngăn cách ("300.000"). Giá trị giữ ở dạng SỐ NGUYÊN (hoặc null khi rỗng).
 *
 * Vì hiển thị lại mỗi lần gõ, trình duyệt sẽ đẩy con trỏ về cuối ô. Hook này giữ con trỏ đúng chỗ bằng cách đếm
 * "có bao nhiêu chữ số nằm trước con trỏ" trước khi định dạng, rồi đặt lại con trỏ sau chữ số thứ ngần ấy.
 * Bấm Backspace ngay sau dấu chấm thì xóa chữ số đứng trước dấu chấm (nếu không, dấu chấm bị "xóa" rồi tự mọc lại
 * và người dùng tưởng ô bị kẹt).
 */
export function useMoneyInput(value: number | null, onValueChange: (value: number | null) => void) {
  const ref = useRef<HTMLInputElement>(null);
  const digitsBeforeCaret = useRef<number | null>(null);
  const text = value === null ? "" : formatAmount(value);

  useLayoutEffect(() => {
    const el = ref.current;
    const want = digitsBeforeCaret.current;
    if (!el || want === null || document.activeElement !== el) return;
    digitsBeforeCaret.current = null;
    let pos = 0;
    for (let seen = 0; pos < text.length && seen < want; pos++) if (/\d/.test(text[pos])) seen++;
    el.setSelectionRange(pos, pos);
  });

  return {
    ref,
    value: text,
    inputMode: "numeric" as const,
    autoComplete: "off",
    onChange: (e: { target: HTMLInputElement }) => {
      const raw = e.target.value;
      digitsBeforeCaret.current = raw.slice(0, e.target.selectionStart ?? raw.length).replace(/\D/g, "").length;
      onValueChange(parseMoneyInput(raw));
    },
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
      const el = e.currentTarget;
      const caret = el.selectionStart;
      if (e.key !== "Backspace" || caret === null || caret !== el.selectionEnd || caret === 0 || /\d/.test(text[caret - 1])) return;
      // Con trỏ đứng ngay sau dấu chấm: xóa chữ số đứng trước dấu chấm.
      e.preventDefault();
      const digits = text.replace(/\D/g, "");
      const before = text.slice(0, caret).replace(/\D/g, "").length;
      if (before === 0) return;
      const next = digits.slice(0, before - 1) + digits.slice(before);
      digitsBeforeCaret.current = before - 1;
      onValueChange(next === "" ? null : Number(next));
    },
  };
}

type Props = Omit<ComponentProps<typeof TextField>, "value" | "onChange" | "type" | "inputMode"> & {
  value: number | null;
  onValueChange: (value: number | null) => void;
};

/** Ô nhập tiền có nhãn (TextField): dùng cho ô "Số tiền" của bill. */
export function VndInput({ value, onValueChange, ...rest }: Props) {
  return <TextField {...rest} type="text" {...useMoneyInput(value, onValueChange)} />;
}

/** Ô nhập tiền không nhãn, gọn, dùng trong từng dòng người tham gia (chia theo số tiền). Nhãn truyền qua `aria-label`. */
export function MoneyCell({ value, onValueChange, ...rest }: Omit<ComponentProps<"input">, "value" | "onChange" | "type"> & { value: number | null; onValueChange: (value: number | null) => void }) {
  return <input {...rest} type="text" {...useMoneyInput(value, onValueChange)} />;
}
