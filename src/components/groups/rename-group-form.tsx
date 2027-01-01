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
import { updateGroupSchema } from "@/schemas/group";

type Values = z.input<typeof updateGroupSchema>;

/** Đổi tên nhóm. Chỉ trưởng nhóm thấy form này; server vẫn kiểm quyền lại (403). */
export function RenameGroupForm({ groupId, name }: { groupId: string; name: string }) {
  const router = useRouter();
  const [formError, setFormError] = useState("");
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values, unknown, z.output<typeof updateGroupSchema>>({
    resolver: zodResolver(updateGroupSchema),
    defaultValues: { name },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError("");
    const res = await apiFetch(`/api/groups/${groupId}`, "PATCH", values);
    if (res.ok) {
      toast.success("Đã đổi tên nhóm");
      router.refresh();
      return;
    }
    if (!applyFieldErrors(setError, res.error.fields, ["name"])) setFormError(res.error.message);
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-sm gap-4">
      <TextField label="Tên nhóm" autoComplete="off" error={errors.name?.message} {...register("name")} />
      <FormError>{formError}</FormError>
      <div>
        <Button type="submit" variant="outline" disabled={isSubmitting}>
          {isSubmitting ? "Đang lưu…" : "Lưu tên"}
        </Button>
      </div>
    </form>
  );
}
