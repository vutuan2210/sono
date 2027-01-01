"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { FormError, TextField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { apiFetch, applyFieldErrors } from "@/lib/api-client";
import { createGroupSchema } from "@/schemas/group";

type Values = z.input<typeof createGroupSchema>;

export function CreateGroupForm() {
  const router = useRouter();
  const [formError, setFormError] = useState("");
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values, unknown, z.output<typeof createGroupSchema>>({
    resolver: zodResolver(createGroupSchema),
    defaultValues: { name: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError("");
    const res = await apiFetch<{ group: { id: string } }>("/api/groups", "POST", values);
    if (res.ok) {
      router.push(`/groups/${res.data.group.id}`);
      return;
    }
    if (!applyFieldErrors(setError, res.error.fields, ["name"])) setFormError(res.error.message);
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-sm gap-4">
      <TextField label="Tên nhóm" autoComplete="off" placeholder="Ví dụ: Phòng 304 KTX khu B…" error={errors.name?.message} {...register("name")} />
      <FormError>{formError}</FormError>
      <div>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Đang tạo…" : "Tạo nhóm"}
        </Button>
      </div>
    </form>
  );
}
