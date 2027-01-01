import { formatVnd } from "@/lib/format-vnd";
import type { Balances } from "@/server/services/balance.service";

/** Mũi tên chỉ chiều chuyển tiền. Là hình, không phải chữ, nên ẩn với trình đọc màn hình (câu đã có "trả" hoặc "→" bằng chữ ở aria-label). */
function Arrow() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" className="shrink-0 text-chi-nhat">
      <path d="M2 8h11m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Khối "vở ô li": nền lưới, lề đỏ bên trái; mỗi dòng cao 32px khớp ô kẻ.
 * Hai phần: gợi ý "Để cả nhóm hết nợ" (tham lam, tối đa n-1 dòng) và "Số dư từng người".
 */
export function LedgerList({ balances, meId }: { balances: Balances; meId: string }) {
  const nameOf = new Map(balances.members.map((m) => [m.userId, m.name]));
  const who = (id: string) => (id === meId ? "bạn" : (nameOf.get(id) ?? "?"));
  const people = balances.members.filter((m) => m.isActive);
  return (
    <div className="paper-grid relative border-t border-oli-dam pb-8 pl-14 pr-4 before:absolute before:inset-y-0 before:left-10 before:w-0.5 before:bg-do/55">
      <h2 className="pt-8 text-title font-semibold leading-8">Để cả nhóm hết nợ</h2>
      {balances.transfers.length === 0 ? (
        <p className="text-body leading-8 text-chi-nhat">Cả nhóm đã hết nợ.</p>
      ) : (
        <ul>
          {balances.transfers.map((t) => (
            <li key={`${t.fromUserId}-${t.toUserId}`} className="flex min-h-8 items-center justify-between gap-2 leading-8" aria-label={`${who(t.fromUserId)} trả ${who(t.toUserId)} ${formatVnd(t.amount)}`}>
              <span className="flex min-w-0 items-center gap-2 text-body">
                <span className={`max-w-[40%] shrink-0 truncate ${t.fromUserId === meId ? "font-semibold" : ""}`}>{who(t.fromUserId)}</span>
                <Arrow />
                <span className={`min-w-0 truncate ${t.toUserId === meId ? "font-semibold" : ""}`}>{who(t.toUserId)}</span>
              </span>
              <span className={`num font-semibold ${t.toUserId === meId ? "text-muc" : t.fromUserId === meId ? "text-do" : ""}`}>{formatVnd(t.amount)}</span>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-8 text-title font-semibold leading-8">Số dư từng người</h2>
      <ul>
        {people.map((m) => (
          <li key={m.userId} className="flex min-h-8 items-baseline justify-between gap-2 leading-8">
            {/* Tên dài thì cắt ở tên; nhãn "được nợ / đang nợ" đứng ngoài để không bao giờ bị cắt (màu luôn đi kèm chữ). */}
            <span className="flex min-w-0 items-baseline gap-2">
              <span className={`min-w-0 truncate text-body ${m.userId === meId ? "font-semibold" : ""}`}>{m.userId === meId ? "Bạn" : m.name}</span>
              <span className="shrink-0 text-caption font-normal text-chi-nhat">{m.net > 0 ? "được nợ" : m.net < 0 ? "đang nợ" : "hết nợ"}</span>
            </span>
            <span className={`num font-semibold ${m.net > 0 ? "text-muc" : m.net < 0 ? "text-do" : "text-chi-nhat"}`}>{formatVnd(Math.abs(m.net))}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
