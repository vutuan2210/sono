"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";

interface ConfirmProps {
  label: string;
  question: string;
  confirmLabel: string;
  ariaLabel?: string;
  /** Gọi API; trả về thông báo lỗi nếu thất bại, hoặc null nếu xong. */
  run: () => Promise<string | null>;
}

/**
 * Hành động nguy hiểm, hai bước: bấm nút thì hiện câu hỏi ngay tại chỗ (không dùng window.confirm), bấm xác nhận mới gọi API.
 * Lỗi của server (ví dụ "Bạn đang nợ 50.000 ₫. Hãy thanh toán hết trước khi rời nhóm.") hiện ngay bên dưới và không mất khi bấm lại.
 */
function ConfirmAction({ label, question, confirmLabel, ariaLabel, run }: ConfirmProps) {
  const [asking, setAsking] = useState(false);
  const [calling, setCalling] = useState(false);
  const [error, setError] = useState("");
  const askBtn = useRef<HTMLButtonElement>(null);
  const keepBtn = useRef<HTMLButtonElement>(null);
  const wasAsking = useRef(false);
  useEffect(() => {
    if (asking) keepBtn.current?.focus();
    else if (wasAsking.current) askBtn.current?.focus();
    wasAsking.current = asking;
  }, [asking]);

  async function confirm() {
    setCalling(true);
    setError("");
    const problem = await run();
    setCalling(false);
    if (problem) {
      setError(problem);
      setAsking(false);
    }
  }

  return (
    <div className="grid justify-items-start gap-2">
      {asking ? (
        <div role="group" aria-label={question} className="flex flex-wrap items-center gap-2 border-l-2 border-do bg-giay py-1 pl-3">
          <span className="text-body text-do">{question}</span>
          <Button type="button" variant="destructive" disabled={calling} onClick={confirm}>
            {calling ? "Đang xử lý…" : confirmLabel}
          </Button>
          <Button ref={keepBtn} type="button" variant="outline" disabled={calling} onClick={() => setAsking(false)}>
            Giữ nguyên
          </Button>
        </div>
      ) : (
        <Button ref={askBtn} type="button" variant="outline" aria-label={ariaLabel} onClick={() => setAsking(true)}>
          {label}
        </Button>
      )}
      {error ? (
        <p role="alert" className="text-body text-do">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Sau khi rời hoặc xóa nhóm, trang nhóm là 404 với bạn: đưa về trang chủ. */
function useLeaveToHome() {
  const router = useRouter();
  const [, startNavigation] = useTransition();
  return (message: string) => {
    toast.success(message);
    startNavigation(() => {
      router.replace("/");
      router.refresh();
    });
  };
}

export function LeaveGroupButton({ groupId }: { groupId: string }) {
  const done = useLeaveToHome();
  return (
    <ConfirmAction
      label="Rời nhóm"
      question="Rời nhóm này?"
      confirmLabel="Rời nhóm"
      run={async () => {
        const res = await apiFetch(`/api/groups/${groupId}/leave`, "POST");
        if (!res.ok) return res.error.message;
        done("Đã rời nhóm");
        return null;
      }}
    />
  );
}

export function DeleteGroupButton({ groupId }: { groupId: string }) {
  const done = useLeaveToHome();
  return (
    <ConfirmAction
      label="Xóa nhóm"
      question="Xóa nhóm này cho tất cả mọi người?"
      confirmLabel="Xóa nhóm"
      run={async () => {
        const res = await apiFetch(`/api/groups/${groupId}`, "DELETE");
        if (!res.ok) return res.error.message;
        done("Đã xóa nhóm");
        return null;
      }}
    />
  );
}

/** Hai việc của trưởng nhóm trên một thành viên khác: chuyển quyền, hoặc xóa khỏi nhóm. */
export function MemberActions({ groupId, userId, name }: { groupId: string; userId: string; name: string }) {
  const router = useRouter();
  const [, startNavigation] = useTransition();
  const refresh = (message: string) => {
    toast.success(message);
    // Dòng thành viên đang giữ focus sắp biến mất (xóa khỏi nhóm) hoặc đổi nút (chuyển quyền): đưa focus về vùng nội dung chính.
    document.getElementById("main")?.focus();
    startNavigation(() => router.refresh());
  };
  return (
    <div className="flex flex-wrap items-start gap-2">
      <ConfirmAction
        label="Chuyển quyền"
        ariaLabel={`Chuyển quyền trưởng nhóm cho ${name}`}
        question={`Chuyển quyền trưởng nhóm cho ${name}? Bạn sẽ thành thành viên thường.`}
        confirmLabel="Chuyển quyền"
        run={async () => {
          const res = await apiFetch(`/api/groups/${groupId}/transfer-ownership`, "POST", { userId });
          if (!res.ok) return res.error.message;
          refresh(`${name} là trưởng nhóm mới`);
          return null;
        }}
      />
      <ConfirmAction
        label="Xóa khỏi nhóm"
        ariaLabel={`Xóa ${name} khỏi nhóm`}
        question={`Xóa ${name} khỏi nhóm?`}
        confirmLabel="Xóa khỏi nhóm"
        run={async () => {
          const res = await apiFetch(`/api/groups/${groupId}/members/${userId}`, "DELETE");
          if (!res.ok) return res.error.message;
          refresh(`Đã xóa ${name} khỏi nhóm`);
          return null;
        }}
      />
    </div>
  );
}
