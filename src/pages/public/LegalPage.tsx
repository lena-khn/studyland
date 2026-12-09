/**
 * StudyLand's legal and info pages (privacy, terms, subscription, refunds,
 * guidelines, about & contact), dressed in the landing's identity: the shared
 * site header and footer, cream paper, ink type with a honey drop, numbered
 * ink discs, a plush panda reading the small print, and a calm editorial
 * column for the text itself.
 *
 * The wording of every policy below is the operator's: it is kept exactly as
 * written. The subscription page is assembled from paragraphs that already
 * appear in the terms and the refund policy, so nothing new is promised.
 */
import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { SiteShell } from '@/components/site/SiteChrome';
import { Companion } from '@/assets/characters';
import { LogoMark } from '@/components/brand';
import { cn } from '@/lib/utils';

type BaseDoc = 'privacy' | 'terms' | 'guidelines' | 'about' | 'refunds';
export type Doc = BaseDoc | 'subscription';
interface LegalDoc {
  title: string;
  updated?: string;
  sections: Array<[string, string[]]>;
}

const DOCS: Record<BaseDoc, LegalDoc> = {
  privacy: {
    title: 'Privacy policy',
    updated: 'Template — the site operator must review and complete this before launch.',
    sections: [
      ['What we collect', ['In guest mode, everything (your house, tasks, sessions, settings) is stored only on your device in your browser’s IndexedDB. Nothing is sent to a server.', 'If you create an account, we store your email address (for sign-in), display name, optional username and bio, avatar choices, house layout, owned items, Study Point transactions, focus sessions, tasks and the settings you choose to sync.', 'We do not collect your real name, school, exact location, phone number or contacts, and we ask you not to share them in your profile or the community.']],
      ['How it’s used', ['To run the app: saving your house, validating rewards and purchases, showing your statistics to you, and powering features you opt into (friends, study rooms, showcase).', 'Your study statistics are private. They are never shown to other users unless you explicitly opt in to the capped weekly balance board, which only shows a capped point total.']],
      ['Sharing', ['We don’t sell data or show ads. Our database and authentication are hosted by Supabase; static files by our hosting provider.', 'If you subscribe to StudyLand Plus, payments are processed by Paddle.com, our Merchant of Record. Paddle receives your email, country and payment details under its own privacy policy. StudyLand stores only your Paddle customer and subscription ids, plan, status, billing dates and payment amounts, never card details.', 'House preview links you create contain your house layout (and your name only if you choose) inside the link itself.']],
      ['Your choices', ['Profiles, houses and status are private by default. You can change visibility in Settings → Privacy.', 'You can export all your data as JSON and permanently delete your account at any time from Settings → Account.']],
      ['Children', ['Users under 13 can use personal features but cannot access friends, study rooms with others, the community or the showcase. Teens (13–17) can use moderated community spaces; there are no private messages.']],
      ['Contact', ['See the About page for how to reach the operator of this StudyLand site.']],
    ],
  },
  terms: {
    title: 'Terms of service',
    updated: 'Template — the site operator must review and complete this before launch.',
    sections: [
      ['Using StudyLand', ['StudyLand is a free productivity app with an optional subscription, StudyLand Plus. Please use it kindly and lawfully, and follow the community guidelines.']],
      ['StudyLand Plus', [
        'Our order process is conducted by our online reseller Paddle.com. Paddle.com is the Merchant of Record for all our orders. Paddle provides all customer service inquiries and handles returns.',
        'Plus is a subscription, billed monthly or yearly at the price shown at checkout (including any tax that applies where you live). It renews automatically at the end of each period until you cancel.',
        'You can cancel any time in Settings → Subscription or in Paddle’s billing portal. Cancelling stops the next renewal; Plus stays active until the end of the period you already paid for.',
        'Plus must be bought by an adult account holder. Younger players can use everything that is free; a parent or guardian can subscribe from their own account.',
        'Plus adds cosmetic content, places and extra features. It never changes Study Points, XP, rewards or rankings. When Plus ends, everything you made or obtained stays in your account; you can’t pick new Plus content until you subscribe again.',
        'Refunds are described in our refund policy (/refunds).',
      ]],
      ['Virtual items', ['Study Points, experience, items and houses are virtual. They have no monetary value, cannot be bought, sold, transferred or withdrawn, and are provided as part of the service.', 'We may rebalance prices or rewards to keep the game fair. Items you own stay yours.']],
      ['Your content', ['You keep ownership of what you write. By posting in shared spaces you allow us to display it there. We may remove content or restrict accounts that break the guidelines.']],
      ['Availability', ['We do our best to keep StudyLand running, but free hosting tiers have limits and the service is provided “as is”. Guest data lives on your device — export backups if it matters to you.']],
      ['Wellbeing', ['StudyLand is not a medical service. Rewards are capped to encourage balance; please rest, eat and sleep well.']],
    ],
  },
  guidelines: {
    title: 'Community guidelines',
    sections: [
      ['Be kind', ['Encourage each other. Celebrate small houses and big ones alike. No bullying, harassment, hate or mocking anyone’s progress.']],
      ['Keep it safe', ['Never share personal information — yours or anyone else’s: real names, schools, addresses, phone numbers, emails or social media handles. Messages containing contact details or links are blocked automatically.', 'Adults must not seek out or pressure younger users in any way. There are no private messages on StudyLand.']],
      ['Keep it on topic', ['Use the right channel. No spam, advertising or repeated posts. Posting is rate-limited.']],
      ['Healthy studying', ['Don’t encourage skipping sleep, meals or breaks. Rankings only count capped, balanced activity on purpose.']],
      ['Reporting & moderation', ['Use the flag button on any post or profile. Reports go to a human moderation queue. Moderators can hide posts, warn or suspend accounts from community spaces. Automated filters help, but people make the decisions.', 'Block anyone at any time — they won’t be able to find you, send requests, join your rooms or see your house.']],
    ],
  },
  refunds: {
    title: 'Refund policy',
    updated: 'Template — the site operator must review and complete this before launch.',
    sections: [
      ['Who handles refunds', ['StudyLand Plus is sold through Paddle.com, our Merchant of Record. Refund requests are handled by Paddle; you can also ask us and we’ll pass it on.']],
      ['Your rights', ['If you’re not happy, you can request a refund within 14 days of your first payment or of a renewal. Where your local law gives you more rights (for example a statutory cooling-off period), those apply.']],
      ['What happens after a refund', ['A refunded payment ends Plus for the period it paid for. Nothing you made is removed: your houses, furniture, outfits, companions and rooms stay in your account.']],
      ['Cancelling instead', ['If you only want to stop future payments, cancel in Settings → Subscription. Plus stays until the end of the paid period and you won’t be charged again.']],
    ],
  },
  about: {
    title: 'About StudyLand',
    sections: [
      ['Our idea', ['Real-world focus should create something you can see. In StudyLand, every session adds a little more to a home you design yourself — starting from an empty patch of grass.']],
      ['Made with care', ['All artwork is original and drawn procedurally in SVG. Ambient sounds are synthesised live in your browser. There are no ads, no loot boxes and no paid currency.']],
      ['Contact', ['This page is a template. The operator of this StudyLand site should add a contact email or form here before launch. Please don’t post personal contact details in the community.']],
    ],
  },
};


const section = (doc: LegalDoc, heading: string) => doc.sections.find(([h]) => h === heading) as [string, string[]];

/** Built only from paragraphs already published in the terms and the refund policy. */
const SUBSCRIPTION: LegalDoc = {
  title: 'Subscription & cancellation',
  updated: DOCS.terms.updated,
  sections: [
    ['StudyLand Plus', section(DOCS.terms, 'StudyLand Plus')[1]],
    ['Cancelling', section(DOCS.refunds, 'Cancelling instead')[1]],
    ['Refunds', [...section(DOCS.refunds, 'Who handles refunds')[1], ...section(DOCS.refunds, 'Your rights')[1]]],
  ],
};

const ALL: Record<Doc, LegalDoc> = { ...DOCS, subscription: SUBSCRIPTION };

/** Page furniture (not policy text): the order in the switcher, a one-line summary, and the panda's pose. */
const META: Record<Doc, { short: string; lede: string; mood: 'read' | 'wave' | 'happy' | 'focus' }> = {
  privacy: { short: 'privacy', lede: 'What StudyLand keeps, why, and the choices you have.', mood: 'read' },
  terms: { short: 'terms', lede: 'The ground rules for using StudyLand and StudyLand Plus.', mood: 'focus' },
  subscription: { short: 'subscription', lede: 'How StudyLand Plus renews, and how to stop it.', mood: 'read' },
  refunds: { short: 'refunds', lede: 'Who handles refunds and what happens after one.', mood: 'read' },
  guidelines: { short: 'guidelines', lede: 'How we look after each other in shared spaces.', mood: 'wave' },
  about: { short: 'about & contact', lede: 'Why StudyLand exists, and how to reach us.', mood: 'happy' },
};
const ORDER: Doc[] = ['privacy', 'terms', 'subscription', 'refunds', 'guidelines', 'about'];

const slug = (h: string) => h.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** A small plush scene: the panda on a hill with the doc's mood, two flowers and a sparkle. */
function HeroArt({ mood }: { mood: (typeof META)[Doc]['mood'] }) {
  return (
    <svg viewBox="-58 -62 116 76" className="sl-inked sl-inked-fine h-auto w-full max-w-[19rem]" aria-hidden>
      <circle cx={34} cy={-40} r={13} fill="#ffe7a6" />
      {/* a soft rounded mound of grass, like the landing's little islands */}
      <path d="M-52 6 C-50 -6 -30 -11 -2 -11 C 26 -11 48 -6 52 6 C 40 11 -40 11 -52 6Z" fill="#b9e0a4" />
      <path d="M-34 -6 q1 -5 3 -7 M-30 -6 q0 -4 -2 -6 M30 -7 q1 -4 3 -6" stroke="#5c9d4f" strokeWidth={1.2} fill="none" strokeLinecap="round" />
      <g transform="translate(-22 -8)">
        <circle r={2.6} fill="#ff9cc2" />
        <circle r={1} fill="#ffd23f" />
      </g>
      <g transform="translate(36 -7)">
        <circle r={2.2} fill="#fff8ec" />
        <circle r={0.9} fill="#ffd23f" />
      </g>
      <path d="M-22 -40 l1.4 3.4 3.4 1.4 -3.4 1.4 -1.4 3.4 -1.4 -3.4 -3.4 -1.4 3.4 -1.4z" fill="#ffd23f" className="anim-twinkle" />
      <g transform="translate(4 -2) scale(1.3)">
        <Companion kind="panda" mood={mood} />
      </g>
    </svg>
  );
}

export default function LegalPage({ doc }: { doc: Doc }) {
  const d = ALL[doc];
  const m = META[doc];
  const { hash } = useLocation();

  // deep links like /about#contact land on their section
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
      return;
    }
    const el = document.getElementById(hash.slice(1));
    if (!el) return;
    const raf = window.requestAnimationFrame(() => el.scrollIntoView({ block: 'start' }));
    return () => window.cancelAnimationFrame(raf);
  }, [doc, hash]);

  useEffect(() => {
    const prev = document.title;
    document.title = `${d.title} · StudyLand`;
    return () => {
      document.title = prev;
    };
  }, [d.title]);

  return (
    <SiteShell>
      {/* hero */}
      <section className="mx-auto grid w-full max-w-6xl items-end gap-6 px-4 pt-10 md:grid-cols-[1fr_auto] md:px-7 md:pt-14">
        <div>
          <p className="sl-eyebrow mb-4">
            <span className="sl-eyebrow-n" aria-hidden>
              §
            </span>
            {doc === 'about' ? 'about studyland' : 'the small print'}
          </p>
          <h1 className="sl-display text-[clamp(2.6rem,6vw,4.6rem)]">{d.title}</h1>
          <p className="mt-5 max-w-xl text-[1.15rem] font-semibold leading-snug text-[#1d2a24]/80">{m.lede}</p>
          {d.updated && (
            /* a honey sticky note with a strip of tape: the one paper detail on the page */
            <p className="relative mt-7 inline-block max-w-md -rotate-1 rounded-[6px] bg-[#fbefb8] px-4 pb-3 pt-4 text-sm font-semibold leading-snug text-[#4a3d12] shadow-[0_8px_18px_-12px_rgba(60,45,10,.55)]">
              <span className="absolute -top-2 left-1/2 h-4 w-16 -translate-x-1/2 rotate-2 rounded-[2px] bg-[#e6d9be]/80" aria-hidden />
              {d.updated}
            </p>
          )}
        </div>
        <div className="hidden justify-self-end md:block">
          <HeroArt mood={m.mood} />
        </div>
      </section>

      {/* switch between the documents */}
      <nav aria-label="Legal pages" className="mx-auto mt-10 w-full max-w-6xl px-4 md:px-7">
        <ul className="sl-noscrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
          {ORDER.map((k) => {
            const on = k === doc;
            return (
              <li key={k} className="shrink-0">
                <Link
                  to={`/${k}`}
                  aria-current={on ? 'page' : undefined}
                  className={cn('sl-sticker sl-press px-4 py-1.5 text-[0.95rem] lowercase focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#1d2a24]', on && '!bg-[#ffd23f]')}
                >
                  {META[k].short}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* the text */}
      <div className="mx-auto mt-8 grid w-full max-w-6xl gap-10 px-4 md:px-7 lg:grid-cols-[14rem_1fr] lg:gap-16">
        <aside className="hidden lg:block">
          <nav aria-label="On this page" className="sticky top-8">
            <p className="sl-label mb-3 text-sm text-[#1d2a24]/60">on this page</p>
            <ol className="flex flex-col gap-1.5">
              {d.sections.map(([h], i) => (
                <li key={h}>
                  <a href={`#${slug(h)}`} className="group flex items-center gap-2.5 rounded-full py-1 pr-2 font-semibold text-[#1d2a24]/75 transition-colors hover:text-[#1d2a24] focus-visible:outline-2 focus-visible:outline-[#1d2a24]">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border-[1.5px] border-[#1d2a24]/25 text-[0.72rem] font-bold transition-colors group-hover:border-[#1d2a24] group-hover:bg-[#1d2a24] group-hover:text-[#fff8ec]">
                      {i + 1}
                    </span>
                    {h}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>

        <article className="min-w-0 max-w-[44rem]">
          {d.sections.map(([h, ps], i) => (
            <section key={h} id={slug(h)} className="scroll-mt-6 border-t border-[#1d2a24]/12 py-8 first:border-t-0 first:pt-0">
              <h2 className="flex items-center gap-3 font-display text-[1.6rem] font-bold leading-tight tracking-tight">
                {/* numbered discs in the brand's green shades, deepening down the page */}
                <span
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[0.95rem] text-white shadow-[0_0_0_2px_#f6efe3,0_0_0_3.5px_#1d2a24]"
                  style={{ background: ['#8daf92', '#6e9a79', '#5b8a67', '#4a7757', '#3a5f45', '#2e5240'][i % 6] }}
                  aria-hidden
                >
                  {i + 1}
                </span>
                {h}
              </h2>
              <div className="mt-4 flex flex-col gap-3.5 pl-0 sm:pl-12">
                {ps.map((p, j) => (
                  <p key={j} className="text-[1.0625rem] leading-[1.75] text-[#1d2a24]/85 [text-wrap:pretty]">
                    {p}
                  </p>
                ))}
              </div>
            </section>
          ))}

          {/* a gentle way onward (the about page already holds the contact details) */}
          {doc !== 'about' && (
          <aside className="mt-6 flex flex-col items-start gap-4 rounded-[1.25rem] border-2 border-[#1d2a24] bg-[#fff8ec] p-6 shadow-[3px_4px_0_#1d2a24] sm:flex-row sm:items-center">
            <LogoMark size={52} face="look" />
            <div className="flex-1">
              <p className="font-display text-xl font-bold">Still have a question?</p>
              <p className="mt-1 text-[#1d2a24]/75">The about page says how to reach the people who run this StudyLand site.</p>
            </div>
            <Link to="/about#contact" className="sl-sticker sl-press shrink-0 gap-2 px-5 py-2.5 lowercase focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#1d2a24]">
              get in touch <ArrowRight size={18} aria-hidden />
            </Link>
          </aside>
          )}
        </article>
      </div>
    </SiteShell>
  );
}
