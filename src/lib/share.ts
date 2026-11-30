/**
 * Public read-only house links. The layout is compressed into the URL fragment
 * (#...), which browsers never send to servers — no account data, tasks or
 * activity is included, only the house and an optional display name.
 */
import type { HouseLayout } from '@/engine/types';
import type { AvatarConfig, CompanionKind } from '@/assets/characters';

export interface SharePayload {
  v: 1;
  house: HouseLayout;
  name?: string;
  avatar?: AvatarConfig;
  companion?: CompanionKind;
}

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const res = new Response(new Blob([data as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

export async function encodeShare(p: SharePayload): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify(p));
  if (typeof CompressionStream !== 'undefined') return 'z' + b64url(await pipe(raw, new CompressionStream('deflate-raw')));
  return 'j' + b64url(raw);
}

export async function decodeShare(s: string): Promise<SharePayload | null> {
  try {
    const bytes = fromB64url(s.slice(1));
    const raw = s[0] === 'z' ? await pipe(bytes, new DecompressionStream('deflate-raw')) : bytes;
    const obj = JSON.parse(new TextDecoder().decode(raw));
    if (obj?.v !== 1 || !obj.house || typeof obj.house.land !== 'number') return null;
    // strip anything unexpected
    const h = obj.house as HouseLayout;
    const safe: SharePayload = {
      v: 1,
      house: { version: 1, land: Math.min(16, Math.max(4, h.land)), floors: h.floors ?? {}, walls: h.walls ?? {}, roofs: h.roofs ?? {}, objects: Array.isArray(h.objects) ? h.objects.slice(0, 2000) : [], paint: h.paint ?? 'paint-cream' },
      name: typeof obj.name === 'string' ? obj.name.slice(0, 40) : undefined,
      avatar: obj.avatar,
      companion: obj.companion,
    };
    return safe;
  } catch {
    return null;
  }
}
