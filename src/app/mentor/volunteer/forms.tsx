"use client";

import { useId, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { Icon } from "@/components/dc/icons";
import { useConfirmSubmit } from "@/components/app/confirm";
import { talkAction, volunteerAction, withdrawVolunteerAction, type MState } from "../actions";

function Btn({ label, busy, soft }: { label: string; busy: string; soft?: boolean }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className={`dc-btn h-[44px] disabled:opacity-60 ${soft ? "dc-btn-soft" : "dc-btn-forest"}`}>{pending ? busy : label}</button>;
}

function WithdrawBtn() {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className="text-[13px] font-bold text-clay disabled:opacity-60">{pending ? "Withdrawing…" : "Withdraw"}</button>;
}

/** D26 "Volunteer" on one event role, and "Withdraw" to take it back (made by mistake, or plans changed). */
export function VolunteerButton({ eventId, role, mine, full }: { eventId: string; role: string; mine: boolean; full: boolean }) {
  const [joined, setJoined] = useState(mine);
  const [state, action] = useFormState<MState, FormData>(async (prev, fd) => { const r = await volunteerAction(prev, fd); if (r.ok) setJoined(true); return r; }, {});
  const [out, withdraw] = useFormState<MState, FormData>(async (prev, fd) => { const r = await withdrawVolunteerAction(prev, fd); if (r.ok) setJoined(false); return r; }, {});
  const confirm = useConfirmSubmit({ title: "Withdraw from this role?", body: "Your place opens for another mentor. You can volunteer again while there is room.", confirmLabel: "Withdraw", cancelLabel: "Keep my place", danger: true });
  if (joined) return (
    <form action={withdraw} onSubmit={confirm.onSubmit} className="flex flex-col items-end gap-1.5">
      {confirm.dialog}
      <input type="hidden" name="eventId" value={eventId} /><input type="hidden" name="role" value={role} />
      <span className="inline-flex items-center gap-1.5 rounded-full bg-mint px-3.5 py-2 text-[13.5px] font-semibold text-mint-ink"><Icon name="check" size={15} />You volunteered</span>
      <WithdrawBtn />
      {out.error && <p role="alert" className="text-[12.5px] font-semibold text-clay">{out.error}</p>}
    </form>
  );
  if (full) return <span className="rounded-full bg-sand px-3.5 py-2 text-[13.5px] font-semibold text-stone">Full</span>;
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="eventId" value={eventId} /><input type="hidden" name="role" value={role} />
      <Btn label="Volunteer" busy="Sending…" />
      {state.error && <p role="alert" className="text-[12.5px] font-semibold text-clay">{state.error}</p>}
    </form>
  );
}

/** D26 "Share your story": propose a talk; the team helps shape it. */
export function ProposeTalk() {
  const [state, action] = useFormState<MState, FormData>(talkAction, {});
  const id = useId(); // the form shows in the side panel and on the phone, so each copy needs its own id
  if (state.ok) return <p role="status" className="text-[14.5px] font-semibold text-forest">Thank you. The team will be in touch to shape it with you.</p>;
  return (
    <form action={action} className="flex flex-col gap-2.5">
      <label htmlFor={id} className="sr-only">Your talk idea</label>
      <textarea id={id} name="note" rows={3} maxLength={1000} placeholder="What would you talk about, and who is it for?" className="dc-textarea" aria-invalid={state.field === "note" || undefined} />
      {state.error && <p role="alert" className="text-[13.5px] font-semibold text-clay">{state.error}</p>}
      <Btn label="Propose a talk" busy="Sending…" soft />
    </form>
  );
}
