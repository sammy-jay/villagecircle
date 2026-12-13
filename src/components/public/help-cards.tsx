import Link from "next/link";
import { Icon } from "@/components/dc/icons";
import { H, IconTile } from "./kit";

/* Cards shared by the help center (/help) and the contact page (/contact). */

/** Something urgent or unsafe: points to Report a concern. */
export function UrgentCard() {
  return (
    <section className="rounded-[26px] bg-blush p-[22px] text-blush-ink lg:rounded-[28px] lg:p-[26px]">
      <IconTile icon="flag" tone="blush" white size={48} iconSize={24} radius={16} className="mb-3.5 max-lg:hidden" />
      <H className="text-[23px] lg:text-[25px]">Something urgent or unsafe?</H>
      <p className="mt-1 text-[15px] leading-normal opacity-90 lg:mt-1.5 lg:text-[15.5px]">Use Report a concern. It is monitored every day, including weekends.</p>
      <Link href="/help/report" className="dc-btn dc-btn-outline mt-3.5 h-[50px] w-full lg:mt-4 lg:w-auto"><Icon name="flag" size={18} />Report a concern</Link>
    </section>
  );
}

/** Emergency numbers. */
export function SafetyLine() {
  return (
    <section className="dc-card p-5 lg:p-6">
      <div className="flex items-center gap-3">
        <IconTile icon="phone" tone="mint" size={42} iconSize={21} radius={16} className="lg:hidden" />
        <IconTile icon="phone" tone="mint" size={44} iconSize={22} radius={16} className="max-lg:hidden" />
        <H className="text-[21px] lg:text-[22px]">Safety line</H>
      </div>
      <p className="mt-2.5 text-[15px] leading-normal text-bark lg:mt-3 lg:text-[15.5px]">Call or text 911 if someone is in danger.<span className="max-lg:hidden"> You can also call your local police or the nearest hospital.</span></p>
      <p className="mt-2.5 text-caption leading-[1.4] text-stone max-lg:hidden">Emergency number in the US. In Nigeria, call 112. Local police and hospitals can also help.</p>
    </section>
  );
}
