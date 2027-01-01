"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { DateField } from "@/components/date-field";
import { FormError, TextField } from "@/components/form-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api-client";
import { buildParticipants, computePreview, parseMoneyInput, type BillDraft, type SplitType } from "@/lib/bill-draft";
import { formatVnd } from "@/lib/format-vnd";
import { checkReceiptFile, RECEIPT_TYPES } from "@/lib/receipt-file";
import { createBillSchema, updateBillSchema } from "@/schemas/bill";
import { SplitModePicker } from "./split-mode-picker";
import { MoneyCell, VndInput } from "./vnd-input";

export interface MemberOption {
  userId: string;
  name: string;
  /** false: đã rời nhóm (chỉ xuất hiện khi sửa bill cũ có người này). */
  active: boolean;
}

export interface BillFormInitial extends BillDraft {
  title: string;
  description: string;
  occurredAt: string;
}

interface Props {
  groupId: string;
  members: MemberOption[];
  initial: BillFormInitial;
  /** Có `edit` thì là form sửa (PUT kèm version); không có thì là form tạo (POST). */
  edit?: { billId: string; version: number; lockedMoney: boolean };
}

const fieldClass =
  "h-10 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60";

/**
 * Form tạo và sửa bill. Phần "xem trước" của từng người và dòng "Đã chia X / Y" được tính bằng `computePreview`,
 * tức là đúng các hàm chia tiền mà server dùng (`domain/split.ts`), nên số hiện ra khớp số được lưu.
 * Ngày mặc định do server tính (props `initial`), không tính lúc render ở client, để tránh lệch hydration.
 */
export function BillForm({ groupId, members, initial, edit }: Props) {
  const router = useRouter();
  const titleId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const [occurredAt, setOccurredAt] = useState(initial.occurredAt);
  const [draft, setDraft] = useState<BillDraft>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [receiptError, setReceiptError] = useState("");
  const [saving, setSaving] = useState(false);
  const [isNavigating, startNavigation] = useTransition();
  const pending = saving || isNavigating;
  const locked = edit?.lockedMoney ?? false;

  const preview = computePreview(draft);
  const activeMembers = members.filter((m) => m.active);
  // Mọi thay đổi của người dùng xóa lỗi cũ: lỗi chỉ nói về lần lưu trước, không nên còn lại sau khi đã sửa.
  const set = <K extends keyof BillDraft>(key: K, value: BillDraft[K]) => {
    setFormError("");
    setDraft((d) => ({ ...d, [key]: value }));
  };
  const toggle = (userId: string) =>
    set("selected", draft.selected.includes(userId) ? draft.selected.filter((id) => id !== userId) : [...draft.selected, userId]);

  /** Sau khi báo lỗi, đưa con trỏ về ô lỗi đầu tiên (chờ React vẽ xong `aria-invalid` rồi mới tìm). */
  function focusFirstInvalid() {
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    setFormError("");
    const body = {
      title,
      description: description.trim() === "" ? null : description,
      occurredAt,
      totalAmount: draft.totalAmount ?? 0,
      payerId: draft.payerId,
      splitType: draft.splitType,
      participants: buildParticipants(draft),
      ...(edit ? { version: edit.version } : {}),
    };
    const parsed = (edit ? updateBillSchema : createBillSchema).safeParse(body);
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) fields[String(issue.path[0] ?? "_")] ??= issue.message;
      setErrors(fields);
      if (fields.participants || fields._) setFormError(fields.participants ?? fields._);
      focusFirstInvalid();
      return;
    }
    if (!preview.ok) {
      setFormError(preview.message || "Kiểm tra lại cách chia tiền.");
      return;
    }
    setSaving(true);
    const res = edit
      ? await apiFetch<{ bill: { id: string } }>(`/api/bills/${edit.billId}`, "PUT", body)
      : await apiFetch<{ bill: { id: string } }>(`/api/groups/${groupId}/bills`, "POST", body);
    setSaving(false);
    if (!res.ok) {
      const f = res.error.fields ?? {};
      setErrors({ title: f.title ?? "", totalAmount: f.totalAmount ?? "", occurredAt: f.occurredAt ?? "" });
      setFormError(res.error.message);
      focusFirstInvalid();
      return;
    }
    // Ảnh gửi SAU khi bill đã lưu (POST /receipt cần id của bill). Ảnh lỗi thì bill vẫn còn: báo rõ và cho thêm lại ở trang chi tiết.
    let receiptFailed = "";
    if (receipt && !edit) {
      const up = new FormData();
      up.append("file", receipt);
      const r = await apiFetch(`/api/bills/${res.data.bill.id}/receipt`, "POST", up);
      if (!r.ok) receiptFailed = r.error.message;
    }
    if (receiptFailed) toast.warning(`Đã lưu bill, nhưng chưa tải được ảnh: ${receiptFailed} Bạn thêm lại ảnh ở trang này.`);
    else toast.success("Đã lưu bill");
    startNavigation(() => {
      router.push(`/bills/${res.data.bill.id}`);
      router.refresh();
    });
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="grid max-w-xl gap-5">
      {locked ? (
        <p className="border-l-2 border-muc bg-giay py-1 pl-3 text-body">
          Bill này có người đã rời nhóm nên chỉ sửa được tên, ghi chú và ngày. Muốn đổi số tiền hay cách chia, hãy tạo bill mới.
        </p>
      ) : null}

      <TextField
        name="title"
        label="Tên bill"
        autoComplete="off"
        placeholder="Ví dụ: Lẩu Thái cuối tuần…"
        value={title}
        onChange={(e) => {
          setTitle(e.target.value);
          setFormError("");
        }}
        error={errors.title}
        maxLength={100}
      />

      <VndInput name="totalAmount" label="Số tiền (₫)" placeholder="Ví dụ: 480.000…" value={draft.totalAmount} onValueChange={(v) => set("totalAmount", v)} error={errors.totalAmount} disabled={locked} />

      <DateField name="occurredAt" label="Ngày" value={occurredAt} onValueChange={setOccurredAt} error={errors.occurredAt} />

      <div className="grid gap-1">
        <Label htmlFor={`${titleId}-payer`}>Ai trả tiền</Label>
        <select id={`${titleId}-payer`} name="payerId" className={fieldClass} value={draft.payerId} disabled={locked} onChange={(e) => set("payerId", e.target.value)}>
          {members.map((m) => (
            <option key={m.userId} value={m.userId} disabled={!m.active && draft.payerId !== m.userId}>
              {m.name}
              {m.active ? "" : " (đã rời nhóm)"}
            </option>
          ))}
        </select>
      </div>

      <SplitModePicker value={draft.splitType} onChange={(v: SplitType) => set("splitType", v)} disabled={locked} />

      <fieldset disabled={locked} className="grid gap-1">
        <legend className="mb-1 text-body font-medium">Ai tham gia</legend>
        <ul className="divide-y divide-oli border-y border-oli">
          {(locked ? members : activeMembers).map((m) => {
            const on = draft.selected.includes(m.userId);
            return (
              <li key={m.userId} className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 px-1 py-1">
                {/* Chia đều: tên và phần chia nằm một dòng. Có ô nhập (số tiền, %): trên điện thoại tên một dòng, ô nhập xuống dòng dưới. */}
                <label className={`flex min-w-0 cursor-pointer items-center gap-3 py-1 ${on && draft.splitType !== "EQUAL" ? "max-sm:w-full sm:flex-1" : "flex-1"}`}>
                  <input type="checkbox" name="participant" value={m.userId} className="size-5 shrink-0 accent-[var(--muc)]" checked={on} onChange={() => toggle(m.userId)} />
                  <span className="min-w-0 truncate text-body">
                    {m.name}
                    {m.active ? "" : <span className="text-chi-nhat"> (đã rời nhóm)</span>}
                  </span>
                </label>
                {on && draft.splitType === "EXACT" ? (
                  <MoneyCell
                    name={`amount-${m.userId}`}
                    aria-label={`Số tiền của ${m.name}`}
                    placeholder="0"
                    className={`${fieldClass} w-32 text-right max-sm:ml-8`}
                    value={parseMoneyInput(draft.exact[m.userId] ?? "")}
                    onValueChange={(n) => set("exact", { ...draft.exact, [m.userId]: n === null ? "" : String(n) })}
                  />
                ) : null}
                {on && draft.splitType === "PERCENT" ? (
                  <span className="flex items-center gap-1 max-sm:ml-8">
                    <input
                      name={`percent-${m.userId}`}
                      aria-label={`Phần trăm của ${m.name}`}
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="0"
                      className={`${fieldClass} w-20 text-right`}
                      value={draft.percent[m.userId] ?? ""}
                      onChange={(e) => set("percent", { ...draft.percent, [m.userId]: e.target.value.replace(/[^\d.,]/g, "") })}
                    />
                    <span aria-hidden="true" className="text-chi-nhat">
                      %
                    </span>
                  </span>
                ) : null}
                <span className="ml-auto w-28 shrink-0 text-right text-body tabular-nums">
                  {on && preview.shares[m.userId] !== undefined ? formatVnd(preview.shares[m.userId]) : ""}
                </span>
              </li>
            );
          })}
        </ul>
        <p aria-live="polite" className={`mt-1 text-body ${preview.tone === "warn" ? "text-do" : preview.tone === "ok" ? "text-muc" : "text-chi-nhat"}`}>
          {preview.message}
        </p>
      </fieldset>

      <div className="grid gap-1">
        <Label htmlFor={`${titleId}-desc`}>Ghi chú (không bắt buộc)</Label>
        <textarea
          id={`${titleId}-desc`}
          name="description"
          rows={3}
          maxLength={1000}
          autoComplete="off"
          className={`${fieldClass} h-auto py-2`}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      {edit ? null : (
        <div className="grid gap-1">
          <Label htmlFor={`${titleId}-receipt`}>Ảnh hóa đơn (không bắt buộc)</Label>
          <input
            id={`${titleId}-receipt`}
            name="receipt"
            type="file"
            accept={RECEIPT_TYPES.join(",")}
            aria-invalid={receiptError ? true : undefined}
            aria-describedby={receiptError ? `${titleId}-receipt-err` : undefined}
            className={`${fieldClass} h-auto py-1.5 file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-1 file:text-body`}
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              const problem = f ? checkReceiptFile(f) : null;
              setReceiptError(problem ?? "");
              setReceipt(problem ? null : f);
              if (problem) e.target.value = "";
            }}
          />
          {receiptError ? (
            <p id={`${titleId}-receipt-err`} role="alert" className="text-caption text-do">
              {receiptError}
            </p>
          ) : null}
        </div>
      )}

      <FormError>{formError}</FormError>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Đang lưu…" : "Lưu bill"}
        </Button>
        <Link href={edit ? `/bills/${edit.billId}` : `/groups/${groupId}`} className={buttonVariants({ variant: "outline" })}>
          Hủy
        </Link>
      </div>
    </form>
  );
}
