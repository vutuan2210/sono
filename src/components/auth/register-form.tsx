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
import { registerSchema } from "@/schemas/auth";

type Values = z.input<typeof registerSchema>;

export function RegisterForm({ next }: { next: string }) {
  const router = useRouter();
  const [formError, setFormError] = useState("");
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values, unknown, z.output<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "", phone: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError("");
    const res = await apiFetch("/api/auth/register", "POST", values);
    if (res.ok) {
      router.replace(safeNext(next));
      router.refresh();
      return;
    }
    if (!applyFieldErrors(setError, res.error.fields, ["name", "email", "password", "phone"])) setFormError(res.error.message);
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <TextField label="Tên hiển thị" autoComplete="name" error={errors.name?.message} {...register("name")} />
      <TextField label="Email" type="email" autoComplete="email" inputMode="email" spellCheck={false} error={errors.email?.message} {...register("email")} />
      <TextField
        label="Mật khẩu"
        type="password"
        autoComplete="new-password"
        hint="Ít nhất 8 ký tự."
        error={errors.password?.message}
        {...register("password")}
      />
      <TextField label="Số điện thoại (không bắt buộc)" type="tel" autoComplete="tel" inputMode="tel" error={errors.phone?.message} {...register("phone")} />
      <FormError>{formError}</FormError>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Đang tạo tài khoản…" : "Tạo tài khoản"}
      </Button>
      <p className="text-body text-chi-nhat">
        Đã có tài khoản?{" "}
        <Link className="inline-flex min-h-11 items-center font-semibold text-muc underline underline-offset-4 hover:text-chi" href={next === "/" ? "/login" : `/login?next=${encodeURIComponent(next)}`}>
          Đăng nhập
        </Link>
      </p>
    </form>
  );
}
