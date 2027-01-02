"use client";

import { useId } from "react";
import type { SplitType } from "@/lib/bill-draft";

const OPTIONS: { value: SplitType; label: string; hint: string }[] = [
  { value: "EQUAL", label: "Chia đều", hint: "Mỗi người một phần bằng nhau" },
  { value: "EXACT", label: "Số tiền", hint: "Nhập số tiền từng người" },
  { value: "PERCENT", label: "Phần trăm", hint: "Nhập tỷ lệ từng người" },
];

/** Chọn cách chia. Dùng radio thật của trình duyệt (bàn phím mũi tên, trình đọc màn hình), chỉ đổi giao diện thành 3 ô lớn. */
export function SplitModePicker({ value, onChange, disabled }: { value: SplitType; onChange: (v: SplitType) => void; disabled?: boolean }) {
  const name = useId();
  return (
    <fieldset disabled={disabled} className="grid gap-2">
      <legend className="mb-1 text-body font-medium">Cách chia</legend>
      <div className="grid grid-cols-3 gap-2">
        {OPTIONS.map((o) => (
          <label
            key={o.value}
            className="relative flex cursor-pointer min-h-11 flex-col justify-center gap-0.5 rounded-lg border border-vien bg-white px-1 py-2 sm:px-3 text-center has-checked:border-muc has-checked:bg-accent has-checked:shadow-[inset_0_0_0_1px_var(--muc)] has-focus-visible:ring-2 has-focus-visible:ring-ring has-disabled:cursor-not-allowed has-disabled:opacity-60"
          >
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
            <span className="text-body font-semibold">{o.label}</span>
            <span className="text-caption text-chi-nhat max-sm:hidden">{o.hint}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
