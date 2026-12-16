"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/dc/icons";
import { PHOTO_MIN_SIDE, PHOTO_RULES, type PhotoStatus } from "@/lib/domain/photos";
import { removePhotoAction, uploadPhotoAction } from "@/app/mentor/actions";
import { cn } from "@/lib/cn";

type Mine = { url: string; status: PhotoStatus; note: string | null } | null;

const LOOK: Record<PhotoStatus, [string, string]> = {
  PENDING: ["With the team", "bg-butter text-butter-ink"],
  APPROVED: ["Approved", "bg-mint text-mint-ink"],
  REJECTED: ["Needs a new photo", "bg-blush text-blush-ink"],
};

/**
 * The photo is made square and small here, before it is sent: phone photos are often 5 MB or more, far over what a
 * form may send. A portrait photo is cropped a little above the middle, where a face usually is. The server decodes and
 * re-encodes it again whatever arrives (lib/photos.ts), so this is for size, not for safety.
 */
async function shrink(file: File): Promise<Blob | string> {
  if (file.type && !file.type.startsWith("image/")) return "That file is not a photo. Use a JPG or PNG.";
  if (file.size > 30_000_000) return "That photo is too large. Try one under 30 MB.";
  const src = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const w = img.naturalWidth, h = img.naturalHeight, side = Math.min(w, h);
    if (side < PHOTO_MIN_SIDE) return `That photo is too small. Use one at least ${PHOTO_MIN_SIDE} pixels across.`;
    const out = Math.min(side, 800);
    const c = document.createElement("canvas");
    c.width = out; c.height = out;
    const g = c.getContext("2d");
    if (!g) return "Your browser could not prepare the photo. Try another browser.";
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, out, out);
    g.drawImage(img, (w - side) / 2, h > w ? (h - side) * 0.3 : 0, side, side, 0, 0, out, out);
    return await new Promise<Blob | string>((done) => c.toBlob((b) => done(b ?? "We could not read that photo. Try a JPG or PNG."), "image/jpeg", 0.88));
  } catch {
    return "We could not read that photo. Try a JPG or PNG.";
  } finally {
    URL.revokeObjectURL(src);
  }
}

/** The mentor's own photo: add, change or remove it, and see where the team's check is. Used on the profile and in sign-up. */
export function PhotoUpload({ photo, initials, required }: { photo: Mine; initials: string; required?: boolean }) {
  const router = useRouter();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, start] = useTransition();
  const [preview, setPreview] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const [confirm, setConfirm] = useState(false);
  // Once the page has the new photo, the local preview is no longer needed.
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => { setPreview(null); }, [photo?.url]);

  const shown = preview ?? photo?.url ?? null;
  const status = preview ? "PENDING" : photo?.status;

  function pick(f: File | undefined) {
    if (!f) return;
    setMsg({}); setConfirm(false);
    start(async () => {
      const blob = await shrink(f);
      if (typeof blob === "string") { setMsg({ error: blob }); return; }
      const fd = new FormData();
      fd.set("photo", new File([blob], "photo.jpg", { type: "image/jpeg" }));
      const r = await uploadPhotoAction(fd);
      if (r.error) { setMsg({ error: r.error }); return; }
      setPreview(URL.createObjectURL(blob));
      setMsg({ ok: "Photo sent. The team checks it before anyone sees it." });
      router.refresh();
    });
    if (input.current) input.current.value = "";
  }
  function remove() {
    setMsg({});
    start(async () => {
      const r = await removePhotoAction();
      if (r.error) { setMsg({ error: r.error }); return; }
      setPreview(null); setConfirm(false);
      setMsg({ ok: "Photo removed. Participants see your initials." });
      router.refresh();
    });
  }

  const line = !status ? `Add a clear photo of your face. Until the team approves it, participants see your initials, ${initials}.`
    : status === "PENDING" ? "The team checks every photo before anyone sees it. Until then, participants see your initials."
    : status === "APPROVED" ? "Participants and their guardians see this photo on your profile and on the Asks you take."
    : `The team asked for a new photo${photo?.note ? `: ${photo.note}` : "."}`;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative shrink-0">
          {shown
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={shown} alt="Your photo" width={96} height={96} className={cn("size-24 rounded-full bg-sand object-cover", busy && "opacity-60")} />
            : <span className="flex size-24 items-center justify-center rounded-full border-[3px] border-dashed border-gold bg-butter font-display text-[32px] font-extrabold text-butter-ink" aria-hidden="true">{initials}</span>}
          {busy && <span className="absolute inset-0 flex items-center justify-center"><span className="size-8 animate-spin rounded-full border-[3px] border-card border-t-transparent" aria-hidden="true" /></span>}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[17px] font-extrabold">Your photo{required && !status ? <span className="text-clay"> (needed)</span> : null}</p>
            {status && <span className={cn("rounded-full px-3 py-1 text-[12.5px] font-semibold", LOOK[status][1])}>{LOOK[status][0]}</span>}
          </div>
          <p className="mt-0.5 text-[14px] leading-normal text-bark">{line}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <input ref={input} id={id} type="file" accept="image/*" className="peer sr-only" disabled={busy} aria-describedby={`${id}-rules`} onChange={(e) => pick(e.target.files?.[0])} />
            <label htmlFor={id} className={cn("dc-btn dc-btn-soft h-10 cursor-pointer px-4 text-[13.5px] peer-focus-visible:ring-2 peer-focus-visible:ring-ink peer-focus-visible:ring-offset-2", busy && "pointer-events-none opacity-50")}>
              <Icon name="upload" size={16} />{status ? "Change photo" : "Add a photo"}
            </label>
            {photo && !preview && (confirm
              ? <span className="flex items-center gap-2 text-[13.5px]"><span className="text-bark">Remove your photo?</span>
                  <button type="button" onClick={remove} disabled={busy} className="font-bold text-clay disabled:opacity-50">Remove</button>
                  <button type="button" onClick={() => setConfirm(false)} className="font-bold text-bark">Keep it</button></span>
              : <button type="button" onClick={() => setConfirm(true)} disabled={busy} className="px-2 text-[13.5px] font-bold text-bark underline disabled:opacity-50">Remove</button>)}
          </div>
        </div>
      </div>
      <ul id={`${id}-rules`} className="flex flex-col gap-1 rounded-[16px] bg-sand/60 px-4 py-3 text-[13px] text-bark">
        {PHOTO_RULES.map((x) => <li key={x} className="flex gap-2"><Icon name="check" size={15} className="mt-0.5 shrink-0 text-forest" />{x}</li>)}
      </ul>
      <p role="status" aria-live="polite" className={cn("text-[13.5px] font-semibold empty:hidden", msg.error ? "text-clay" : "text-forest")}>{msg.error ?? msg.ok ?? ""}</p>
    </div>
  );
}
