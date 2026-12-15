/**
 * Every upgrade screen talks about the thing that was picked: a headline, what comes with it, and the
 * free way on. `{name}` is the piece in the person's own words ("Rainy Tokyo").
 */
import type { PaywallContext } from '@/stores/plus';
import { track } from '@/services/analytics';

interface Copy {
  title: string;
  body: string;
  plus: [string, string, string];
  /** the free alternative, as the button that closes the sheet */
  stay: string;
}

const wardrobe = (title: string): Copy => ({
  title,
  body: 'It’s part of the Plus wardrobe.',
  plus: ['Every hairstyle, outfit, hat and bag', 'All expressions', 'Whatever you’re wearing stays if Plus ends'],
  stay: 'Keep my look',
});

export const KIND_COPY: Record<Exclude<PaywallContext['kind'], 'general' | 'limit'>, Copy> = {
  environment: {
    title: 'Make {name} yours.',
    body: 'Study there whenever you like, alone or with friends.',
    plus: ['Nine Plus places, from a night train to a winter lodge', 'Host as often as you like, for up to 12', 'Every sound to go with them'],
    stay: 'Continue in a free place',
  },
  item: {
    title: 'Make room for {name}.',
    body: 'It’s part of a Plus collection, bought with Study Points like everything else.',
    plus: ['Every furniture, garden and exterior collection', 'Three storeys and as many rooms as you like', 'Whole house styles in one tap'],
    stay: 'Keep my home as it is',
  },
  companion: {
    title: 'Meet {name}, and the whole family.',
    body: 'Your companion stays with you either way.',
    plus: ['All 14 companions to adopt with Study Points', 'Up to three out on your land together', 'Six coats and unlimited outings'],
    stay: 'Continue with my companion',
  },
  coat: {
    title: 'A coat for every season.',
    body: '{name} is one of six Plus coats. Any coat you put on stays on if Plus ends.',
    plus: ['Six coats for any companion', 'All 14 companions to adopt', 'Up to three out together'],
    stay: 'Keep the coat they have',
  },
  activity: {
    title: '{name}, for a whole session.',
    body: 'Your avatar keeps busy while you do.',
    plus: ['All nine focus activities', 'Swap between them whenever you like', 'Every sound to go with them'],
    stay: 'Continue with a free activity',
  },
  sound: {
    title: 'Turn up {name}.',
    body: 'It’s one of the Plus sounds.',
    plus: ['All 17 ambient sounds', 'Eleven ready-made mixes', 'Save as many of your own as you like'],
    stay: 'Continue with the free sounds',
  },
  hair: wardrobe('{name} suits you.'),
  outfit: wardrobe('{name} suits you.'),
  hat: wardrobe('{name} suits you.'),
  glasses: wardrobe('A new look: {name}.'),
  bag: wardrobe('{name} suits you.'),
  expression: wardrobe('{name} suits you.'),
  feature: {
    title: '{name} comes with Plus.',
    body: 'Studying itself is always free.',
    plus: ['Your full study history and reports', 'The revision planner for every exam', 'Study rooms for up to 12'],
    stay: 'Carry on with Free',
  },
};

/** What was closed before, in this browser: the next time the same kind of thing is picked the sheet is short and calm. */
const KEY = 'sl-plus-seen';
const list = (): string[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};
const keyOf = (c: PaywallContext) => `${c.kind}:${c.feature ?? ''}`;
export const wasDismissed = (c: PaywallContext) => c.kind !== 'general' && list().includes(keyOf(c));
export function rememberDismissed(c: PaywallContext) {
  track('upgrade-dismissed', { feature: c.feature ?? c.kind });
  try {
    localStorage.setItem(KEY, JSON.stringify([...new Set([...list(), keyOf(c)])].slice(-60)));
  } catch {
    /* private mode: it just shows in full again */
  }
}
