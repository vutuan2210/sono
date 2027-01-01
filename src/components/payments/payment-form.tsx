"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { VndInput } from "@/components/bills/vnd-input";
import { DateField } from "@/components/date-field";
import { FormError, TextField } from "@/components/form-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api-client";
import { createPaymentSchema, updatePaymentSchema } from "@/schemas/payment";

export interface PaymentMember {
  userId: string;
  name: string;
  active: boolean;
}

interface Props {
  groupId: string;
  members: PaymentMember[];
  meId: string;
  initial: { fromUserId: string; toUserId: string; amount: number | null; paidAt: string; note: string };
  /** Có `edit` thì là form sửa (PUT kèm version). `lockedMoney`: có người đã rời nhóm, chỉ sửa ghi chú và ngày (BR8). */
  edit?: { paymentId: string; version: number; lockedMoney: boolean };
}

const fieldClass =
  "h-10 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60";

/**
 * Form ghi nhận thanh toán ("A chuyển cho B số tiền X"). Từ nút [Trả] thì người nhận và số tiền đã điền sẵn.
 * Server kiểm lại mọi thứ (quyền, người còn trong nhóm, số tiền); form chỉ báo lỗi sớm bằng cùng schema zod.
 * Trả dư vẫn được ghi, nhưng phải xác nhận: server từ chối lần đầu (409 OVERPAYMENT_NOT_CONFIRMED, chưa ghi gì),
 * form hỏi ngay tại chỗ, bấm "Vẫn ghi nhận" mới gửi lại kèm `confirmOverpayment`. Đổi bất kỳ ô nào thì phải hỏi lại.
 */
export function PaymentForm({ groupId, members, meId, initial, edit }: Props) {
  const router = useRouter();
  const uid = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [fromUserId, setFrom] = useState(initial.fromUserId);
  const [toUserId, setTo] = useState(initial.toUserId);
  const [amount, setAmount] = useState<number | null>(initial.amount);
  const [paidAt, setPaidAt] = useState(initial.paidAt);
  const [note, setNote] = useState(initial.note);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [overpay, setOverpay] = useState(""); // có chữ = đang chờ người dùng xác nhận trả dư
  const confirmRef = useRef<HTMLButtonElement>(null);
  const [isNavigating, startNavigation] = useTransition();
  const pending = saving || isNavigating;
  const locked = edit?.lockedMoney ?? false;
  const active = members.filter((m) => m.active);

  const focusFirstInvalid = () => requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());

  /** Đổi dữ liệu thì lời xác nhận cũ không còn đúng: hủy, để lần bấm sau server tính lại và hỏi lại nếu cần. */
  const edited = () => {
    setFormError("");
    setOverpay("");
  };

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void submit(false);
  }

  async function submit(confirmed: boolean) {
    setErrors({});
    setFormError("");
    const body = { fromUserId, toUserId, amount: amount ?? 0, note: note.trim() === "" ? null : note, paidAt, ...(confirmed ? { confirmOverpayment: true } : {}), ...(edit ? { version: edit.version } : {}) };
    const parsed = (edit ? updatePaymentSchema : createPaymentSchema).safeParse(body);
    const fields: Record<string, string> = {};
    if (!parsed.success) for (const i of parsed.error.issues) fields[String(i.path[0] ?? "_")] ??= i.message;
    if (fromUserId === toUserId) fields.toUserId = "Người nhận phải khác người chuyển.";
    if (Object.keys(fields).length > 0) {
      setErrors(fields);
      focusFirstInvalid();
      return;
    }
    setSaving(true);
    const res = edit
      ? await apiFetch<{ warnings: { message: string }[] }>(`/api/payments/${edit.paymentId}`, "PUT", body)
      : await apiFetch<{ warnings: { message: string }[] }>(`/api/groups/${groupId}/payments`, "POST", body);
    setSaving(false);
    if (!res.ok && res.error.code === "OVERPAYMENT_NOT_CONFIRMED") {
      setOverpay(res.error.message);
      requestAnimationFrame(() => confirmRef.current?.focus());
      return;
    }
    if (!res.ok) {
      setErrors(res.error.fields ?? {});
      setFormError(res.error.message);
      focusFirstInvalid();
      return;
    }
    toast.success("Đã ghi nhận thanh toán");
    startNavigation(() => {
      router.push(`/groups/${groupId}`);
      router.refresh();
    });
  }

  const person = (id: string, label: string, value: string, set: (v: string) => void, error?: string) => (
    <div className="grid gap-1">
      <Label htmlFor={`${uid}-${id}`}>{label}</Label>
      <select
        id={`${uid}-${id}`}
        name={id}
        className={fieldClass}
        value={value}
        disabled={locked}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${uid}-${id}-err` : undefined}
        onChange={(e) => {
          edited();
          set(e.target.value);
        }}
      >
        {(locked ? members : active).map((m) => (
          <option key={m.userId} value={m.userId}>
            {m.name}
            {m.userId === meId ? " (bạn)" : ""}
            {m.active ? "" : " (đã rời nhóm)"}
          </option>
        ))}
      </select>
      {error ? (
        <p id={`${uid}-${id}-err`} className="text-caption text-do">
          {error}
        </p>
      ) : null}
    </div>
  );

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="grid max-w-xl gap-5">
      {locked ? (
        <p className="border-l-2 border-muc bg-giay py-1 pl-3 text-body">Khoản này có người đã rời nhóm nên chỉ sửa được ghi chú và ngày. Muốn đổi số tiền, hãy tạo khoản mới.</p>
      ) : null}
      {person("fromUserId", "Người chuyển tiền", fromUserId, setFrom, errors.fromUserId)}
      {person("toUserId", "Người nhận tiền", toUserId, setTo, errors.toUserId)}
      <VndInput
        name="amount"
        label="Số tiền (₫)"
        placeholder="Ví dụ: 50.000…"
        value={amount}
        onValueChange={(v) => {
          edited();
          setAmount(v);
        }}
        error={errors.amount}
        disabled={locked}
      />
      <DateField name="paidAt" label="Ngày chuyển" value={paidAt} onValueChange={(v) => { edited(); setPaidAt(v); }} error={errors.paidAt} />
      <TextField name="note" label="Ghi chú (không bắt buộc)" autoComplete="off" placeholder="Ví dụ: Chuyển khoản Vietcombank…" value={note} onChange={(e) => { edited(); setNote(e.target.value); }} error={errors.note} maxLength={200} />
      <FormError>{formError}</FormError>
      {overpay ? (
        <div role="group" aria-label="Xác nhận trả dư" className="grid gap-3 border-l-2 border-do bg-giay py-2 pl-3">
          <p role="alert" className="text-body">
            {overpay} <span className="font-semibold">Bạn vẫn muốn ghi nhận?</span>
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              ref={confirmRef}
              type="button"
              variant="outline"
              onClick={() => {
                setOverpay("");
                requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('input[name="amount"]')?.focus());
              }}
            >
              Sửa số tiền
            </Button>
            <Button type="button" variant="destructive" disabled={pending} onClick={() => void submit(true)}>
              {pending ? "Đang lưu…" : "Vẫn ghi nhận"}
            </Button>
          </div>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending || overpay !== ""}>
          {pending ? "Đang lưu…" : "Ghi nhận"}
        </Button>
        <Link href={edit ? `/groups/${groupId}/payments` : `/groups/${groupId}`} className={buttonVariants({ variant: "outline" })}>
          Hủy
        </Link>
      </div>
    </form>
  );
}
