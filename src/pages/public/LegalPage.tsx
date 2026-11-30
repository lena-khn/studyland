import { PublicShell } from './PublicLayout';
import { Card } from '@/components/ui';

type Doc = 'privacy' | 'terms' | 'guidelines' | 'about';

const DOCS: Record<Doc, { title: string; updated?: string; sections: Array<[string, string[]]> }> = {
  privacy: {
    title: 'Privacy policy',
    updated: 'Template — the site operator must review and complete this before launch.',
    sections: [
      ['What we collect', ['In guest mode, everything (your house, tasks, sessions, settings) is stored only on your device in your browser’s IndexedDB. Nothing is sent to a server.', 'If you create an account, we store your email address (for sign-in), display name, optional username and bio, avatar choices, house layout, owned items, Study Point transactions, focus sessions, tasks and the settings you choose to sync.', 'We do not collect your real name, school, exact location, phone number or contacts, and we ask you not to share them in your profile or the community.']],
      ['How it’s used', ['To run the app: saving your house, validating rewards and purchases, showing your statistics to you, and powering features you opt into (friends, study rooms, showcase).', 'Your study statistics are private. They are never shown to other users unless you explicitly opt in to the capped weekly balance board, which only shows a capped point total.']],
      ['Sharing', ['We don’t sell data or show ads. Our database and authentication are hosted by Supabase; static files by our hosting provider.', 'House preview links you create contain your house layout (and your name only if you choose) inside the link itself.']],
      ['Your choices', ['Profiles, houses and status are private by default. You can change visibility in Settings → Privacy.', 'You can export all your data as JSON and permanently delete your account at any time from Settings → Account.']],
      ['Children', ['Users under 13 can use personal features but cannot access friends, study rooms with others, the community or the showcase. Teens (13–17) can use moderated community spaces; there are no private messages.']],
      ['Contact', ['See the About page for how to reach the operator of this StudyLand site.']],
    ],
  },
  terms: {
    title: 'Terms of service',
    updated: 'Template — the site operator must review and complete this before launch.',
    sections: [
      ['Using StudyLand', ['StudyLand is a free productivity app. Please use it kindly and lawfully, and follow the community guidelines.']],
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
  about: {
    title: 'About StudyLand',
    sections: [
      ['Our idea', ['Real-world focus should create something you can see. In StudyLand, every session adds a little more to a home you design yourself — starting from an empty patch of grass.']],
      ['Made with care', ['All artwork is original and drawn procedurally in SVG. Ambient sounds are synthesised live in your browser. There are no ads, no loot boxes and no paid currency.']],
      ['Contact', ['This page is a template. The operator of this StudyLand site should add a contact email or form here before launch. Please don’t post personal contact details in the community.']],
    ],
  },
};

export default function LegalPage({ doc }: { doc: Doc }) {
  const d = DOCS[doc];
  return (
    <PublicShell>
      <article className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-4xl">{d.title}</h1>
        {d.updated && <p className="mt-2 rounded-2xl bg-butter/70 px-3 py-2 text-sm font-bold">{d.updated}</p>}
        <div className="mt-6 flex flex-col gap-4">
          {d.sections.map(([h, ps]) => (
            <Card key={h}>
              <h2 className="mb-2 text-xl">{h}</h2>
              {ps.map((p, i) => (
                <p key={i} className="mb-2 text-muted last:mb-0">
                  {p}
                </p>
              ))}
            </Card>
          ))}
        </div>
      </article>
    </PublicShell>
  );
}
