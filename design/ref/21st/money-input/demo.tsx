"use client";

import MoneyInput from "@/components/ui/money-input";
import { useState } from "react";

export default function MoneyInputDemo() {
  const [cents, setCents] = useState<number | null>(1500);

  return (
    <div className="flex w-full max-w-sm items-center justify-center p-10">
      <MoneyInput
        label="Amount"
        name="amount"
        value={cents}
        onValueChange={setCents}
        currencies={["USD", "EUR", "GBP"]}
        min={100}
        max={100000}
        quickAdd={[5, 10, 20]}
      />
    </div>
  );
}
