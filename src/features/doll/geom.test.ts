import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { HEAD, headR, onHead } from './geom';
import * as P from './parts';
import { blinkAt, faceFor, posePose, DOLL_POSES } from './rig';

function finite(g: THREE.BufferGeometry) {
  const a = g.attributes.position.array as Float32Array;
  return a.every((v) => Number.isFinite(v));
}
function box(g: THREE.BufferGeometry) {
  g.computeBoundingBox();
  return g.boundingBox!;
}

describe('doll sculpt', () => {
  it('head is a wide, round chibi head, symmetric left/right', () => {
    const g = P.head();
    expect(finite(g)).toBe(true);
    const b = box(g);
    const w = b.max.x - b.min.x;
    const h = b.max.y - b.min.y;
    expect(w).toBeGreaterThan(h * 0.98); // at least as wide as tall
    expect(Math.abs(b.max.x + b.min.x)).toBeLessThan(1e-3);
    expect(headR(0.3, -0.2, 0.9)).toBeCloseTo(headR(-0.3, -0.2, 0.9), 6);
  });

  it('head is ~60% of the doll and the doll is ~1 unit tall', () => {
    const top = HEAD.cy + box(P.head()).max.y;
    const chin = HEAD.cy + box(P.head()).min.y;
    expect(top).toBeGreaterThan(0.85);
    expect(top).toBeLessThan(1);
    expect((top - chin) / top).toBeGreaterThan(0.6);
  });

  it('every part builds without NaNs', () => {
    const parts: THREE.BufferGeometry[] = [
      P.hairCap('bob'),
      P.hairCap('curly'),
      P.hairDrape('bob'),
      P.hairDrape('long'),
      P.torso.dress(),
      P.torso.top(),
      P.limb.arm(),
      P.limb.foot(),
      ...P.hairBits.bunTufts(),
      P.hairBits.pony(),
      ...P.hats.beanie(),
      ...P.glasses('heart'),
      P.extras.headphones().band,
    ];
    for (const style of ['lashes', 'round', 'sparkle', 'gentle'] as const) {
      const e = P.eyeSet(style);
      parts.push(e.dome, e.lash, e.arc, e.closed, e.brow, ...e.flicks, ...e.hlBig);
    }
    const m = P.mouths();
    parts.push(m.v, m.smile, m.open, m.o, m.grin);
    for (const g of parts) expect(finite(g)).toBe(true);
  });

  it('hair sits on top of the skin where it covers, and under it at the face', () => {
    const cap = P.hairCap('bob');
    const p = cap.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    let crownOut = 0;
    let faceIn = 0;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const d = v.clone().normalize();
      const r = headR(d.x, d.y, d.z);
      if (d.y > 0.8 && v.length() > r) crownOut++;
      // eye level, straight ahead: must be bare skin
      if (Math.abs(d.x) < 0.3 && Math.abs(d.y + 0.25) < 0.1 && d.z > 0.8 && v.length() < r) faceIn++;
    }
    expect(crownOut).toBeGreaterThan(50);
    expect(faceIn).toBeGreaterThan(5);
  });

  it('eyes sit on the face, below centre (chibi placement)', () => {
    const e = P.eyeSet('lashes');
    expect(e.origin.y).toBeLessThan(0);
    expect(e.origin.z).toBeGreaterThan(0.2);
    expect(onHead(0, 0).z).toBeGreaterThan(0.25);
  });
});

describe('doll rig', () => {
  it('every pose yields finite joints, sitting folds the legs forward', () => {
    for (const pose of DOLL_POSES) {
      for (const seated of [false, true]) {
        const j = posePose(pose, 3.3, seated, false);
        for (const v of Object.values(j)) expect(Number.isFinite(v)).toBe(true);
        if (seated && pose !== 'walk') expect(j.legLX).toBeLessThan(-1.2);
      }
    }
  });

  it('blinks are brief and deterministic per doll', () => {
    let closed = 0;
    for (let i = 0; i < 1000; i++) if (blinkAt(i * 0.01, 42) > 0.5) closed++;
    expect(closed).toBeLessThan(150);
    expect(blinkAt(1.234, 42)).toBe(blinkAt(1.234, 42));
  });

  it('activities wear the right face', () => {
    expect(faceFor('sleepy', 'smile').eyes).toBe('closed');
    expect(faceFor('celebrate', 'smile').mouth).toBe('open');
    expect(faceFor(null, 'wink').eyes).toBe('wink');
  });
});
