import type { ReactNode } from "react";
import { Book } from "@/components/book/book";
import { Tilt } from "@/components/book/tilt";

const SAMPLE = [
  ["Lan", "223.000 ₫"],
  ["Tuấn", "76.000 ₫"],
  ["Minh", "62.000 ₫"],
];

/** Khung cho trang khách (đăng nhập, đăng ký): cuốn vở 3D hé mở trên nền mực xanh, form nằm trên giấy trắng bên cạnh (điện thoại: bên dưới). */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid flex-1 bg-giay max-lg:content-start lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <Tilt className="auth-cover flex items-center justify-center overflow-hidden px-6 py-8 lg:py-16">
        <div className="book-scene w-36 sm:w-44 lg:w-80">
          <Book
            cover={1}
            className="book-intro"
            label={
              <span translate="no" className="font-heading text-title leading-tight font-bold text-chi lg:text-[40px] lg:leading-11">
                Sổ nợ nhóm
              </span>
            }
            inside={
              <span className="absolute inset-x-0 top-1/4 hidden pr-4 pl-[38%] text-right text-caption leading-8 lg:block">
                {SAMPLE.map(([who, amount]) => (
                  <span key={who} className="block pr-2">
                    {who} <span className="num font-semibold text-do">{amount}</span>
                  </span>
                ))}
              </span>
            }
          />
        </div>
      </Tilt>
      <main className="mx-auto flex w-full max-w-sm flex-col justify-center px-4 py-8 lg:py-10">{children}</main>
    </div>
  );
}
