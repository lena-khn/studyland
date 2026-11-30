/**
 * Text hygiene for user generated content. React escapes HTML on render, so the
 * goal here is length limits, control-character stripping and blocking of
 * personal contact details in community spaces. The same rules are enforced
 * again in PostgreSQL (see supabase/migrations) — never rely on the client alone.
 */
export function cleanText(input: string, max = 500): string {
  // eslint-disable-next-line no-control-regex
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/\s{3,}/g, '  ').trim().slice(0, max);
}

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE = /(?:\+?\d[\s-.]?){8,}/;
const URL_RE = /\b(?:https?:\/\/|www\.)\S+|\b\S+\.(?:com|net|org|io|gg|me|app|xyz|ru|tk)\b/i;
const HANDLE = /\b(?:snap(?:chat)?|insta(?:gram)?|discord|telegram|whatsapp|kik|tiktok)\b\s*[:@]?/i;
const BLOCKLIST = /\b(?:fuck|shit|bitch|cunt|nigg\w*|fag\w*|retard\w*|kys)\b/i;

export type ContentIssue = 'contact' | 'link' | 'language' | 'empty' | 'too_long';

export function checkCommunityText(text: string, max = 1000): ContentIssue | null {
  const t = text.trim();
  if (!t) return 'empty';
  if (t.length > max) return 'too_long';
  if (EMAIL.test(t) || PHONE.test(t) || HANDLE.test(t)) return 'contact';
  if (URL_RE.test(t)) return 'link';
  if (BLOCKLIST.test(t)) return 'language';
  return null;
}

export const issueMessage: Record<ContentIssue, string> = {
  contact: 'To keep everyone safe, please don’t share emails, phone numbers or social handles.',
  link: 'Links aren’t allowed in community posts yet.',
  language: 'That message contains language that isn’t allowed here.',
  empty: 'Write something first!',
  too_long: 'That’s a little long — please shorten it.',
};

export function isValidUsername(u: string) {
  return /^[a-z0-9_]{3,20}$/.test(u);
}
