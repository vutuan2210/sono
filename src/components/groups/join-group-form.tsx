"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { TextField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { extractInviteCode } from "@/lib/invite-link";

/**
 * Ô nhập mã hoặc link mời ở trang chủ. Chỉ dẫn tới `/join/<mã>`: việc vào nhóm thật vẫn nằm ở nút xác nhận
 * trên trang đó, nên nhập nhầm mã không thay đổi gì và mã sai được báo ở một chỗ duy nhất.
 */
export function JoinGroupForm() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  // useTransition thay cho useState: trạng thái "đang chuyển" tự hết khi sang trang xong (xem logout-button.tsx).
  const [pending, startNavigation] = useTransition();

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const code = extractInviteCode(value);
    if (!code) {
      setError("Hãy dán link mời hoặc nhập mã mời (8 đến 12 ký tự chữ và số).");
      inputRef.current?.focus(); // đưa con trỏ về ô có lỗi
      return;
    }
    setError("");
    startNavigation(() => router.push(`/join/${code}`));
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-sm gap-4">
      <TextField
        ref={inputRef}
        name="inviteCode"
        label="Mã hoặc link mời"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        placeholder="Dán link hoặc nhập mã mời…"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        error={error}
      />
      <div>
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? "Đang mở…" : "Xem nhóm"}
        </Button>
      </div>
    </form>
  );
}
