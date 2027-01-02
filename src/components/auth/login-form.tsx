"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { FormError, TextField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { apiFetch, applyFieldErrors } from "@/lib/api-client";
import { safeNext } from "@/lib/safe-next";
import { loginSchema } from "@/schemas/auth";

type Values = z.input<typeof loginSchema>;

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [formError, setFormError] = useState("");
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values, unknown, z.output<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError("");
    const res = await apiFetch("/api/auth/login", "POST", values);
    if (res.ok) {
      // safeNext kiểm lại lần nữa ở trình duyệt, đề phòng giá trị bị sửa giữa chừng.
      router.replace(safeNext(next));
      router.refresh();
      return;
    }
    if (!applyFieldErrors(setError, res.error.fields, ["email", "password"])) setFormError(res.error.message);
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <TextField label="Email" type="email" autoComplete="email" inputMode="email" spellCheck={false} error={errors.email?.message} {...register("email")} />
      <TextField label="Mật khẩu" type="password" autoComplete="current-password" error={errors.password?.message} {...register("password")} />
      <FormError>{formError}</FormError>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Đang đăng nhập…" : "Đăng nhập"}
      </Button>
      <p className="text-body text-chi-nhat">
        Chưa có tài khoản?{" "}
        <Link className="inline-flex min-h-11 items-center font-semibold text-muc underline underline-offset-4 hover:text-chi" href={next === "/" ? "/register" : `/register?next=${encodeURIComponent(next)}`}>
          Đăng ký
        </Link>
      </p>
    </form>
  );
}
