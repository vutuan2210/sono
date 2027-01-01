"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/**
 * Nút [Nhắc] (Q10): KHÔNG gửi gì đi, chỉ sao chép vào bộ nhớ tạm một câu nhắc soạn sẵn để bạn dán vào Zalo, Messenger.
 * Nhắc tự động qua thông báo hoặc email thuộc phần mở rộng (requirements §7).
 */
export function RemindButton({ name, amount, groupName }: { name: string; amount: string; groupName: string }) {
  async function copy() {
    const text = `Chào ${name}, bạn còn nợ mình ${amount} trong nhóm “${groupName}”. Khi tiện bạn chuyển giúp mình nhé, cảm ơn bạn!`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Đã sao chép lời nhắc. Hãy dán vào tin nhắn gửi cho bạn ấy.");
    } catch {
      // Chưa có quyền clipboard (ví dụ mở bằng http trên điện thoại): hiện luôn câu để tự chọn và chép.
      toast.error(`Không tự sao chép được. Hãy chép câu này: ${text}`, { duration: 15000 });
    }
  }
  return (
    <Button type="button" variant="outline" onClick={copy} aria-label={`Sao chép lời nhắc gửi ${name}`}>
      Nhắc
    </Button>
  );
}
