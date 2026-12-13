import Link from "next/link";
import { Icon } from "@/components/dc/icons";
import { RoleShell } from "@/components/app/app-shell";
import { Card, PASTEL } from "@/components/app/feed";
import { PublicFooter } from "@/components/public/footer";
import { ContactForm } from "@/components/public/forms";
import { PublicHeader } from "@/components/public/header";
import { SafetyLine, UrgentCard } from "@/components/public/help-cards";
import { Eyebrow, Gutter, H, IconTile, PAGE_STACK } from "@/components/public/kit";
import { getSession } from "@/lib/auth";
import { settingsPage, type SettingsCtx } from "@/lib/settings-ctx";
import { cn } from "@/lib/cn";
import { MemberContactForm } from "./member-form";

export const metadata = { title: "Contact the team" };
export const dynamic = "force-dynamic";

/**
 * One address for contacting the team.
 * Signed in as a participant, mentor or guardian: N11 Talk to the team inside their dashboard; the reply comes in the app.
 * Everyone else (visitors, team accounts, an unverified email): the public HP3 contact page; the reply comes by email.
 */
export default async function Contact() {
  const s = await getSession();
  if (s?.user?.id) {
    const r = await settingsPage();
    if ("ctx" in r) return <MemberContact c={r.ctx} />;
  }
  return <PublicContact signedIn={!!s?.user?.id} />;
}

const HOME = { PARTICIPANT: "/home", MENTOR: "/mentor", GUARDIAN: "/guardian" } as const;

function MemberContact({ c }: { c: SettingsCtx }) {
  const young = c.role === "PARTICIPANT";
  const steps: [string, string][] = [["You send it", "Today"], ["A team member reads it", "Within 1 working day"], ["We reply in the app", young && c.minor ? "Your guardian can see it too" : "You get a notification"]];
  const aside = (
    <>
      <Card className="p-[18px]">
        <h2 className="font-display text-[18px] font-extrabold leading-[1.12] tracking-[-.01em]">What happens next</h2>
        <ol className="mt-3 flex flex-col gap-3">{steps.map(([a, b], i) => <li key={a} className="flex items-start gap-3"><span className={cn("flex size-8 shrink-0 items-center justify-center rounded-[10px] font-display text-[15px] font-extrabold", PASTEL[(["butter", "mint", "blush"] as const)[i]!].both)}>{i + 1}</span><div><p className="text-[15px] font-extrabold">{a}</p><p className="text-[13.5px] text-stone">{b}</p></div></li>)}</ol>
      </Card>
      <section className="flex flex-col gap-2.5 rounded-card bg-blush p-[18px] text-blush-ink">
        <h2 className="font-display text-[18px] font-extrabold leading-[1.12]">Worried about someone?</h2>
        <p className="text-[13.5px] leading-normal">{young ? "If a mentor or a message made you feel uncomfortable, report it. Nobody is told it was you." : "If something about a conversation or a young person worries you, report it. The safeguarding lead sees it the same day."}</p>
        <Link href="/report" className="inline-flex items-center gap-1.5 self-start rounded-full border-[1.5px] border-current px-[13px] py-[7px] text-[13.5px] font-semibold"><Icon name="flag" size={16} />Report a concern</Link>
      </section>
      <p className="text-[12.5px] text-stone">We are not an emergency service. In an emergency call 911.</p>
    </>
  );
  return (
    <RoleShell c={c} aside={aside} phone={{ back: young ? "/me" : "/settings", title: "Talk to the team" }}>
      <div className="max-lg:hidden"><h1 className="font-display text-[40px] font-extrabold leading-[1.12] tracking-[-.01em]">Talk to the team</h1><p className="mt-1 text-[16px] text-bark">A real person on our team reads every message.</p></div>
      <h1 className="sr-only lg:hidden">Talk to the team</h1>
      {/* The crisis line is for the young people; adults get the report route in the side panel. */}
      {young && (
        <section className="flex gap-3 rounded-card bg-blush p-5 text-blush-ink">
          <Icon name="heart" size={24} className="shrink-0" />
          <div><p className="font-display text-[19px] font-extrabold">Need help right now? Do not wait for us</p><p className="mt-1 text-[14.5px] leading-normal">If you are in danger or may hurt yourself, get help now. In the US call <b>911</b>. You do not need to explain everything. Then tell an adult you trust.</p><Link href="/crisis" className="mt-2 inline-block font-bold underline">Get support now</Link></div>
        </section>
      )}
      <MemberContactForm home={HOME[c.role]} />
      <div className="flex flex-col gap-4 lg:hidden">{aside}</div>
    </RoleShell>
  );
}

function PublicContact({ signedIn }: { signedIn: boolean }) {
  return (
    <>
      <PublicHeader />
      <main id="main">
        <Gutter className={PAGE_STACK}>
          <section className="pt-8 lg:pt-14">
            <Eyebrow>Contact</Eyebrow>
            <h1 className="mt-2.5 font-display text-[42px] font-extrabold leading-[1.12] tracking-[-.02em] lg:mt-3 lg:text-[64px] lg:tracking-[-.03em]">Contact the team</h1>
            <p className="mt-2.5 max-w-[640px] text-[16px] leading-normal text-bark lg:mt-3 lg:text-[19px]">A real person reads every message, not a bot. We reply by email within two business days.</p>
          </section>

          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-7">
            <section className="dc-card min-w-0 flex-1 p-5 lg:p-8">
              <H className="text-[26px] lg:text-[30px]">Send us a message</H>
              {!signedIn && <p className="mt-1 text-[14.5px] leading-normal text-bark lg:text-[15.5px]">Already a member? <Link href="/login?next=/contact" className="font-bold text-clay">Log in</Link> and we will reply in the app instead.</p>}
              <ContactForm />
            </section>
            <aside className="flex flex-col gap-4 lg:w-[380px] lg:flex-none lg:gap-[18px]">
              <UrgentCard />
              <SafetyLine />
              <section className="dc-card p-5 lg:p-6">
                <div className="flex items-center gap-3">
                  <IconTile icon="book" tone="butter" size={44} iconSize={22} radius={16} />
                  <H className="text-[21px] lg:text-[22px]">Quick answers</H>
                </div>
                <p className="mt-2.5 text-[15px] leading-normal text-bark lg:mt-3 lg:text-[15.5px]">Most questions about signing up, Asks and guardian approval are answered in the help center.</p>
                <Link href="/help" className="mt-3 inline-flex items-center gap-1.5 text-[15px] font-bold text-clay">Visit the help center<Icon name="arrowRight" size={17} /></Link>
              </section>
            </aside>
          </div>
        </Gutter>
      </main>
      <PublicFooter />
    </>
  );
}
