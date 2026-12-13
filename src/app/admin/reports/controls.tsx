"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { Icon } from "@/components/dc/icons";
import { cn } from "@/lib/cn";
import { nudgeMentorAction, type NudgeState } from "./actions";

/** The one filter: a date-range menu of presets. Every number on the page follows it. */
export function RangeMenu({ value, label, text, options }: { value: number; label: string; text: string; options: { days: number; label: string; href: string }[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button type="button" aria-haspopup="true" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="flex h-12 items-center gap-3 rounded-full border border-line bg-card pl-4 pr-3.5 text-left">
        <Icon name="calendar" size={18} className="text-bark" />
        <span className="leading-tight"><b className="block text-[14.5px]">{label}</b><span className="block text-[12.5px] text-stone">{text}</span></span>
        <Icon name="chevronDown" size={18} className={cn("text-bark transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <ul className="absolute left-0 z-30 mt-2 w-[220px] overflow-hidden rounded-[18px] border border-line bg-card py-1.5 shadow-lg">
          {options.map((o) => (
            <li key={o.days}>
              <Link href={o.href} onClick={() => setOpen(false)} aria-current={o.days === value ? "true" : undefined}
                className={cn("flex items-center justify-between px-4 py-2.5 text-[14.5px] hover:bg-sand/60", o.days === value && "font-bold")}>
                {o.label}{o.days === value && <Icon name="check" size={16} strokeWidth={2.6} className="text-forest" />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function NudgeSubmit() {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className="dc-btn dc-btn-ghost dc-btn-sm px-4 text-[14px]">{pending ? "Sending…" : "Send nudge"}</button>;
}

/** "Send nudge" in the Mentors to nudge list. After sending it says so in place. */
export function NudgeButton({ userId, name, nudgedOn }: { userId: string; name: string; nudgedOn: string | null }) {
  const [state, run] = useFormState<NudgeState, FormData>(nudgeMentorAction, {});
  if (state.ok) return <span role="status" className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-forest"><Icon name="check" size={16} />Nudge sent</span>;
  if (nudgedOn) return <span className="text-[13px] font-semibold text-stone">Nudged {nudgedOn}</span>;
  return (
    <form action={run} className="flex flex-col items-end gap-1">
      <input type="hidden" name="userId" value={userId} />
      <span className="sr-only">Send {name} a nudge</span>
      <NudgeSubmit />
      {state.error && <span role="alert" className="max-w-[200px] text-right text-[12.5px] font-semibold text-clay">{state.error}</span>}
    </form>
  );
}
