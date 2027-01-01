"use client";

import { useState } from "react";
import { TextField } from "@/components/form-field";
import { formatYmd, isValidYmd, parseDmy } from "@/lib/dates";

/**
 * Ô nhập ngày theo DD-MM-YYYY. Không dùng `type="date"` vì trình duyệt hiện ngày theo ngôn ngữ của máy
 * (có máy ra MM/DD/YYYY) và ta không ép được. Giá trị ra ngoài luôn là `YYYY-MM-DD`; gõ chưa đúng thì trả chuỗi rỗng,
 * để schema zod báo "Ngày không hợp lệ" và form hiện lỗi đúng dưới ô này.
 */
export function DateField({ name, label, value, onValueChange, error }: { name: string; label: string; value: string; onValueChange: (ymd: string) => void; error?: string }) {
  const [text, setText] = useState(isValidYmd(value) ? formatYmd(value) : "");
  return (
    <TextField
      name={name}
      label={label}
      inputMode="numeric"
      autoComplete="off"
      placeholder="Ví dụ: 05-01-2027…"
      hint="Nhập theo dạng DD-MM-YYYY."
      maxLength={10}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        onValueChange(parseDmy(e.target.value) ?? "");
      }}
      error={error}
    />
  );
}
