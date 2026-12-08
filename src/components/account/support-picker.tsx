"use client";

import { useState } from "react";
import { ChipPicker } from "@/components/forms/fields";
import { SUPPORT_GROUPS } from "@/lib/domain/participant-support";

/** M12 step 3 and N07: the three support groups as chips. Every chip posts as `support`. */
export function SupportPicker({ defaultValue, onChange }: { defaultValue: string[]; onChange?: (v: string[]) => void }) {
  const [sel, setSel] = useState<Record<string, string[]>>(() => Object.fromEntries(SUPPORT_GROUPS.map((g) => [g.key, defaultValue.filter((v) => (g.options as readonly string[]).includes(v))])));
  return (
    <div className="flex flex-col gap-4">
      {SUPPORT_GROUPS.map((g) => (
        <div key={g.key} className="flex flex-col gap-2">
          <p className="text-[13px] font-bold text-bark">{g.title}</p>
          <ChipPicker name="support" options={[...g.options]} defaultValue={sel[g.key]} onChange={(v) => { const next = { ...sel, [g.key]: v }; setSel(next); onChange?.(SUPPORT_GROUPS.flatMap((x) => next[x.key] ?? [])); }} />
        </div>
      ))}
    </div>
  );
}
