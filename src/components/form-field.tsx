import { useId, type ComponentProps, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Omit id: id do useId() sinh để nhãn luôn trỏ đúng ô, không cho nơi gọi ghi đè.
type Props = Omit<ComponentProps<typeof Input>, "id"> & {
  label: string;
  error?: string;
  hint?: string;
};

/**
 * Nhãn + ô nhập + lời nhắc + lỗi ngay dưới ô. Lỗi gắn aria-invalid và aria-describedby để trình đọc màn hình đọc được.
 *
 * id luôn do useId() sinh, KHÔNG đặt tay. Lý do: với Cache Components, Next giữ trang trước ở trạng thái ẩn trong DOM
 * khi chuyển trang. Hai form cùng dùng id="email" sẽ trùng id, nhãn và aria-describedby có thể trỏ nhầm sang ô ẩn.
 */
export function TextField({ label, error, hint, ...input }: Props) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="grid gap-1">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} aria-invalid={error ? true : undefined} aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined} {...input} />
      {hint && !error ? (
        <p id={hintId} className="text-caption text-chi-nhat">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} aria-live="polite" className="text-caption text-do">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Lỗi ở mức cả form (sai mật khẩu, bị khóa, mất mạng). Có dải đỏ bên trái như lề sổ. */
export function FormError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="border-l-2 border-do bg-giay py-1 pl-3 text-body text-do">
      {children}
    </p>
  );
}
