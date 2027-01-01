"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { FormError, TextField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { apiFetch, applyFieldErrors } from "@/lib/api-client";
import { changePasswordSchema, updateProfileSchema } from "@/schemas/auth";

type ProfileValues = z.input<typeof updateProfileSchema>;

export function ProfileForm({ name, phone }: { name: string; phone: string }) {
  const router = useRouter();
  const [formError, setFormError] = useState("");
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProfileValues, unknown, z.output<typeof updateProfileSchema>>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { name, phone },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError("");
    const res = await apiFetch("/api/me", "PATCH", values);
    if (res.ok) {
      toast.success("Đã lưu hồ sơ");
      router.refresh(); // cập nhật tên ở thanh trên
      return;
    }
    if (!applyFieldErrors(setError, res.error.fields, ["name", "phone"])) setFormError(res.error.message);
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-sm gap-4">
      <TextField label="Tên hiển thị" autoComplete="name" error={errors.name?.message} {...register("name")} />
      <TextField label="Số điện thoại (không bắt buộc)" type="tel" autoComplete="tel" inputMode="tel" error={errors.phone?.message} {...register("phone")} />
      <FormError>{formError}</FormError>
      <div>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Đang lưu…" : "Lưu hồ sơ"}
        </Button>
      </div>
    </form>
  );
}

type PasswordValues = z.input<typeof changePasswordSchema>;

export function ChangePasswordForm() {
  const [formError, setFormError] = useState("");
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues, unknown, z.output<typeof changePasswordSchema>>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError("");
    const res = await apiFetch("/api/me/password", "POST", values);
    if (res.ok) {
      toast.success("Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất.");
      reset();
      return;
    }
    if (!applyFieldErrors(setError, res.error.fields, ["currentPassword", "newPassword"])) setFormError(res.error.message);
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-sm gap-4">
      <TextField label="Mật khẩu hiện tại" type="password" autoComplete="current-password" error={errors.currentPassword?.message} {...register("currentPassword")} />
      <TextField
        label="Mật khẩu mới"
        type="password"
        autoComplete="new-password"
        hint="Ít nhất 8 ký tự."
        error={errors.newPassword?.message}
        {...register("newPassword")}
      />
      <FormError>{formError}</FormError>
      <div>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Đang đổi…" : "Đổi mật khẩu"}
        </Button>
      </div>
    </form>
  );
}
