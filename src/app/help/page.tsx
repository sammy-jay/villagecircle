import Link from "next/link";
import { Icon, type IconName } from "@/components/dc/icons";
import { PublicFooter } from "@/components/public/footer";
import { PublicHeader } from "@/components/public/header";
import { SafetyLine, UrgentCard } from "@/components/public/help-cards";
import { Eyebrow, Gutter, H, IconTile, TONE, type Tone, PAGE_STACK } from "@/components/public/kit";
import { cn } from "@/lib/cn";

export const metadata = { title: "Help center" };

const TOPICS: { icon: IconName; tone: Tone; title: string; sub: string; topic: string }[] = [
  { icon: "rocket", tone: "butter", title: "Getting started", sub: "Signing up, the age check and guardian approval", topic: "start" },
  { icon: "message", tone: "mint", title: "Asks and conversations", sub: "Writing an Ask, scheduling, rescheduling", topic: "asks" },
  { icon: "users", tone: "blush", title: "For mentors", sub: "Application, hours, passing on an Ask", topic: "mentors" },
  { icon: "lock", tone: "butter", title: "Privacy and data", sub: "Exporting or deleting your information", topic: "privacy" },
];

/** HP3 Help center. Search and topics go to the FAQ answers; "Contact the team" goes to its own page, /contact. */
export default function Help() {
  return (
    <>
      <PublicHeader />
      <main id="main">
        <Gutter className={PAGE_STACK}>
          <section className="pt-8 lg:flex lg:flex-col lg:items-center lg:pt-14 lg:text-center">
            <Eyebrow>Help center</Eyebrow>
            <h1 className="mt-2.5 font-display text-[42px] font-extrabold leading-[1.12] tracking-[-.02em] lg:mt-3 lg:text-[72px] lg:tracking-[-.03em]">How can we help?</h1>
            <p className="mt-2.5 text-[16px] leading-normal text-bark lg:mt-3 lg:text-[19px]">Pick what is closest. You will get a reply from a person, not a bot.</p>
            <form action="/faq" role="search" className="mt-4 w-full lg:mt-[26px] lg:w-[640px]">
              <label className="flex h-[52px] items-center gap-2.5 rounded-full border-2 border-line bg-card px-[18px] text-[15px] text-stone focus-within:border-ink lg:h-[58px]">
                <Icon name="search" size={19} />
                <input type="search" name="q" placeholder="Search help articles" aria-label="Search help articles" className="min-w-0 flex-1 bg-transparent text-ink placeholder:text-stone focus:outline-none" />
              </label>
            </form>
          </section>

          <section aria-label="Topics" className="flex flex-col gap-4 lg:flex-row lg:gap-[18px]">
            {TOPICS.map((t) => (
              <Link key={t.title} href={`/faq?topic=${t.topic}`} className={cn("flex flex-1 items-center gap-3.5 rounded-[22px] p-4 lg:min-h-[170px] lg:flex-col lg:items-start lg:gap-0 lg:rounded-card lg:p-[18px]", TONE[t.tone].bg, TONE[t.tone].ink)}>
                <IconTile icon={t.icon} tone={t.tone} white size={46} iconSize={23} radius={16} className="lg:hidden" />
                <IconTile icon={t.icon} tone={t.tone} white size={44} iconSize={24} radius={14} className="max-lg:hidden" />
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[19px] font-extrabold leading-[1.12] lg:mt-3 lg:leading-[1.15]">{t.title}</span>
                  <span className="mt-0.5 block text-[13.5px] leading-normal opacity-90 lg:mt-1 lg:leading-[1.4] lg:opacity-85">{t.sub}</span>
                </span>
                <Icon name="chevronRight" size={20} className="lg:hidden" />
              </Link>
            ))}
          </section>

          {/* Still stuck: the contact form has its own page (/contact); urgent and emergency routes stay here too. */}
          <div className="grid gap-4 lg:grid-cols-3 lg:items-start lg:gap-[18px] lg:pt-8">
            <section className="dc-card p-5 lg:p-6">
              <div className="flex items-center gap-3">
                <IconTile icon="message" tone="butter" size={44} iconSize={22} radius={16} />
                <H className="text-[21px] lg:text-[22px]">Still need help?</H>
              </div>
              <p className="mt-2.5 text-[15px] leading-normal text-bark lg:mt-3 lg:text-[15.5px]">Send the team a message. A real person replies within two business days.</p>
              <Link href="/contact" className="dc-btn dc-btn-forest mt-3.5 h-[50px] w-full lg:mt-4 lg:w-auto"><Icon name="message" size={18} />Contact the team</Link>
            </section>
            <UrgentCard />
            <SafetyLine />
          </div>
        </Gutter>
      </main>
      <PublicFooter />
    </>
  );
}
