"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";

/** Link và mã mời. Trưởng nhóm có thêm nút đổi mã (mã cũ hết hiệu lực ngay). */
export function InvitePanel({ groupId, inviteCode, isOwner }: { groupId: string; inviteCode: string; isOwner: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  // Link dựng từ origin của trình duyệt, nên chạy ở localhost hay tên miền khác đều đúng.
  const link = () => `${window.location.origin}/join/${inviteCode}`;

  async function copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(done);
    } catch {
      toast.error("Không sao chép được. Hãy chọn và sao chép thủ công.");
    }
  }

  async function regenerate() {
    setPending(true);
    const res = await apiFetch(`/api/groups/${groupId}/invite-code`, "POST");
    setPending(false);
    if (res.ok) {
      toast.success("Đã đổi mã mời. Mã cũ không dùng được nữa.");
      router.refresh();
    } else {
      toast.error(res.error.message);
    }
  }

  return (
    <div className="grid gap-3">
      <p className="text-body text-chi-nhat">Gửi link hoặc mã này cho bạn bè. Họ cần có tài khoản mới vào được nhóm.</p>
      <p translate="no" className="num font-heading text-title font-bold tracking-[0.2em] text-chi">
        <span className="sr-only">Mã mời: </span>
        {inviteCode}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => copy(link(), "Đã sao chép link mời")}>
          Sao chép link
        </Button>
        <Button type="button" variant="outline" onClick={() => copy(inviteCode, "Đã sao chép mã mời")}>
          Sao chép mã
        </Button>
        {isOwner ? (
          <Button type="button" variant="ghost" onClick={regenerate} disabled={pending}>
            {pending ? "Đang đổi…" : "Đổi mã mới"}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
