import Link from "next/link";
import type { ReactNode } from "react";

interface Props {
  title: ReactNode;
  back?: { href: string; label: string };
  /** Dòng phụ dưới tiêu đề. */
  children?: ReactNode;
  /** Nút chính của trang, nằm bên phải tiêu đề. */
  action?: ReactNode;
}

/** Dải mực xanh đầu trang: link quay về, tiêu đề, dòng phụ. Tờ giấy nội dung (`sheet`) đặt ngay sau sẽ đè lên mép dưới của dải. */
export function PageTop({ title, back, children, action }: Props) {
  return (
    <div className="ink-band pt-2 pb-20 sm:pt-4">
      {back ? (
        <Link href={back.href} className="inline-flex min-h-11 items-center gap-1.5 text-body text-white/85 hover:text-white hover:underline">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M10 3 5 8l5 5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="max-w-[70vw] truncate">{back.label}</span>
        </Link>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="max-w-full min-w-0 grow">
          <h1 className="font-heading text-h1 font-bold tracking-tight text-balance break-words sm:text-[40px] sm:leading-12">{title}</h1>
          {children ? <div className="mt-1 text-body text-white/85">{children}</div> : null}
        </div>
        {action}
      </div>
    </div>
  );
}
