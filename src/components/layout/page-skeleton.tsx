/** Hiện trong lúc chờ dữ liệu, thay cho trang trắng. Cùng khung với trang thật nên nội dung tới nơi không làm trang giật. */
export function PageSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Đang mở trang…</span>
      <div aria-hidden="true" className="ink-band pt-2 pb-20 sm:pt-4">
        <div className="h-11" />
        <div className="h-10 w-56 max-w-full rounded-lg bg-white/20" />
      </div>
      <SheetSkeleton />
    </div>
  );
}

/** Riêng phần tờ giấy, dùng khi dải đầu trang đã hiện sẵn. */
export function SheetSkeleton() {
  return (
    <div aria-hidden="true" className="sheet -mt-12 grid gap-4">
      {[70, 45, 60, 35].map((w) => (
        <div key={w} className="h-6 animate-pulse rounded bg-muted" style={{ width: `${w}%` }} />
      ))}
    </div>
  );
}
