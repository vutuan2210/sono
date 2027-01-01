"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormError } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";

/** Nút xác nhận vào nhóm. Chỉ khi bấm mới gửi POST; mở link thì chưa thay đổi gì (GET an toàn). */
export function JoinButton({ code }: { code: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function join() {
    setPending(true);
    setError("");
    const res = await apiFetch<{ groupId: string }>(`/api/invites/${encodeURIComponent(code)}/join`, "POST");
    if (res.ok) {
      router.replace(`/groups/${res.data.groupId}`);
      router.refresh();
      return;
    }
    setPending(false);
    setError(res.error.message);
  }

  return (
    <div className="grid gap-3">
      <FormError>{error}</FormError>
      <div>
        <Button type="button" onClick={join} disabled={pending}>
          {pending ? "Đang vào nhóm…" : "Vào nhóm"}
        </Button>
      </div>
    </div>
  );
}
