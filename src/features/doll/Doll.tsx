/**
 * <Doll> — a StudyLand avatar as a 3D collectible doll.
 *
 * It reads the same AvatarConfig every 2D avatar uses (so saved avatars, shop
 * items and inventory keep working) and assembles one shared base sculpt with
 * swappable hair, clothes, shoes, hats, glasses, headphones, accessories and
 * bags. Animation, blinking and expressions run in a single useFrame with no
 * React re-renders.
 */
import { useFrame } from '@react-three/fiber';
import { memo, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { wornGlasses, wornHat, type AvatarConfig } from '@/assets/characters';
import { HEAD, type HairCut } from './geom';
import { blushTexture, mat, mix, shade } from './materials';
import { BODY, bags, blush, ear, extras, eyeSet, glasses as glassesGeo, hairBits, hairCap, hairDrape, hats, head as headGeo, limb, mouths, torso, type EyeStyle, type GlassesKind } from './parts';
import { BookProp, Hammer, MugProp, Pan, Pencil, WateringCan } from './props3d';
import { ZERO, blinkAt, easeJoints, emotionFor, faceFor, heldFor, posePose, type DollPose, type Emotion, type Face, type Joints } from './rig';

export interface DollProps {
  cfg: AvatarConfig;
  pose?: DollPose;
  /** overrides the face the activity would naturally wear */
  emotion?: Emotion | null;
  seated?: boolean;
  /** leaning back in a soft armchair or sofa */
  sofa?: boolean;
  /** varies timing (blinks, idles) per person; the same on every client */
  seed?: number;
  shadows?: boolean;
  /** render the exact pose at this time (sprite frames): no easing, no blinks */
  fixedTime?: number;
}

const LASH = '#1b1416';
const MOUTH = '#6b2f39';
const TONGUE = '#ff8d9b';
const BLUSH = '#ff8a9c';

type Bottom = 'none' | 'pants' | 'shorts' | 'skirt';

function outfitPlan(cfg: AvatarConfig) {
  const o = cfg.outfit;
  const long = o === 'hoodie' || o === 'sweater' || o === 'cardigan' || o === 'pajamas';
  const knit = o === 'sweater' || o === 'cardigan';
  const dress = o === 'dress';
  const topColor = o === 'overalls' ? '#fffaf3' : cfg.outfitColor;
  const chosen: Bottom | null = cfg.bottom && cfg.bottom !== 'auto' ? cfg.bottom : null;
  const bottom: Bottom = dress ? 'none' : chosen ?? (o === 'cardigan' ? 'skirt' : 'pants');
  const bottomColor = o === 'overalls' || o === 'pajamas' ? cfg.outfitColor : cfg.bottomColor ?? '#8098c0';
  const shoes = cfg.shoes && cfg.shoes !== 'auto' ? cfg.shoes : dress ? 'none' : o === 'pajamas' ? 'slippers' : 'sneakers';
  const shoeColor = cfg.shoeColor ?? (shoes === 'maryjanes' ? '#5b3f4a' : shoes === 'boots' ? '#a0714f' : shoes === 'slippers' ? '#fff1f4' : '#fffaf3');
  return { long, knit, dress, topColor, bottom, bottomColor, shoes, shoeColor, short: o === 'tee' || o === 'overalls' };
}

export const Doll = memo(function Doll({ cfg, pose = 'idle', emotion, seated = false, sofa = false, seed = 7, shadows = true, fixedTime }: DollProps) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const page = useRef<THREE.Group>(null);
  const eyeScale = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const lashes = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const looks = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const arcs = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  const closeds = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  const brows = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const sparkles = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  const mouthRefs = useRef<Record<string, THREE.Object3D | null>>({});

  const joints = useRef<Joints>({ ...ZERO, legLX: seated ? -1.5 : 0, legRX: seated ? -1.5 : 0 });
  const openNow = useRef(1);
  const live = useRef({ pose, seated, sofa, fixedTime, face: faceFor(emotion ?? emotionFor(pose), cfg.expression) as Face });
  live.current = { pose, seated, sofa, fixedTime, face: faceFor(emotion === undefined ? emotionFor(pose) : emotion, cfg.expression) };

  const plan = outfitPlan(cfg);
  const cut = (cfg.hair as HairCut) ?? 'bob';
  const hat = wornHat(cfg);
  const glasses = wornGlasses(cfg);
  const eyeStyle: EyeStyle = (cfg.eyes as EyeStyle) ?? 'lashes';
  const eye = eyeSet(eyeStyle);
  const M = mouths();
  const B = blush();
  const E = ear();

  const skin = mat('skin', cfg.skin);
  const innerEar = mat('skin', mix(shade(cfg.skin, -0.06), '#f48a8a', 0.35));
  const hair = mat('hair', cfg.hairColor);
  const top = mat(plan.knit ? 'knit' : 'cloth', plan.topColor);
  const bottomM = mat('cloth', plan.bottomColor);
  const accent = cfg.hatColor ?? '#f4735d';
  const eyeM = mat('eye', cfg.eyeColor ?? '#231c22');
  const lashM = mat('lacquer', LASH);
  const browM = mat('lacquer', shade(cfg.hairColor, -0.12));
  const white = mat('shine', '#ffffff');
  const mouthM = mat('lacquer', MOUTH);
  const tongueM = mat('skin', TONGUE);
  const blushM = useMemo(() => new THREE.MeshStandardMaterial({ color: BLUSH, map: blushTexture(), transparent: true, depthWrite: false, roughness: 0.7, opacity: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }), []);

  const showTopHair = hat === 'none';
  const held = heldFor(pose, seated);

  useLayoutEffect(() => {
    root.current?.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = shadows;
        o.receiveShadow = false;
      }
    });
  });

  useFrame((state, dt) => {
    const L = live.current;
    const fixed = L.fixedTime != null;
    const t = fixed ? L.fixedTime! : state.clock.elapsedTime + (seed % 1000) * 0.137;
    const target = posePose(L.pose, t, L.seated, L.sofa);
    if (fixed) Object.assign(joints.current, target);
    else easeJoints(joints.current, target, Math.min(dt, 0.1));
    const j = joints.current;
    if (body.current) {
      body.current.position.y = BODY.hipY + j.bodyY;
      body.current.rotation.set(j.lean, j.turn, j.sway);
    }
    headRef.current?.rotation.set(j.headX, j.headY, j.headZ);
    armL.current?.rotation.set(j.armLX, 0, j.armLZ);
    armR.current?.rotation.set(j.armRX, 0, j.armRZ);
    if (legL.current) legL.current.rotation.x = j.legLX;
    if (legR.current) legR.current.rotation.x = j.legRX;
    if (page.current) page.current.rotation.y = 0.42 + j.hand * (Math.PI - 0.84);

    // face
    const f = L.face;
    const blink = !fixed && (f.eyes === 'open' || f.eyes === 'wink') ? blinkAt(t, seed) : 0;
    const k = fixed ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 12);
    openNow.current += (f.open - openNow.current) * k;
    for (let i = 0; i < 2; i++) {
      // i = 0 → the doll's left eye (+x), 1 → right
      const shut = f.eyes === 'arc' || f.eyes === 'closed' || (f.eyes === 'wink' && i === 0);
      const open = shut ? 0 : Math.max(0.06, openNow.current * (1 - blink));
      const es = eyeScale[i].current;
      if (es) {
        es.visible = !shut;
        es.scale.y = open;
        es.position.y = (1 - open) * eye.rvWorld * 0.35;
      }
      const lg = lashes[i].current;
      if (lg) {
        lg.visible = !shut;
        lg.position.y = -(1 - open) * eye.rvWorld * 1.15;
      }
      if (arcs[i].current) arcs[i].current!.visible = shut && f.eyes !== 'closed';
      if (closeds[i].current) closeds[i].current!.visible = f.eyes === 'closed';
      const lk = looks[i].current;
      if (lk) lk.position.set(f.lookX * 0.012 * (i === 0 ? 1 : -1), f.lookY * 0.01, 0);
      const bw = brows[i].current;
      if (bw) {
        bw.position.y += (f.brow - bw.position.y) * k;
        bw.rotation.z += (f.browTilt * -1 - bw.rotation.z) * k;
      }
      if (sparkles[i].current) sparkles[i].current!.visible = f.sparkle && !shut;
    }
    const mo = mouthRefs.current;
    for (const key of Object.keys(mo)) if (mo[key]) mo[key]!.visible = key === f.mouth;
    blushM.opacity += (f.blush * 0.62 - blushM.opacity) * k;
  });

  const eyeSide = (side: 1 | -1) => {
    const i = side === 1 ? 0 : 1;
    return (
      <group key={side} scale={[side, 1, 1]}>
        <group position={eye.origin}>
          <group ref={eyeScale[i]}>
            <mesh geometry={eye.dome} material={eyeM} />
            <group ref={looks[i]}>
              <mesh geometry={eye.hlBig[i]} material={white} />
              <mesh geometry={eye.hlSmall[i]} material={white} />
              <mesh ref={sparkles[i]} geometry={eye.sparkle[i]} material={white} visible={false} />
            </group>
          </group>
          <group ref={lashes[i]}>
            <mesh geometry={eye.lash} material={lashM} />
            {eye.flicks.map((g, n) => (
              <mesh key={n} geometry={g} material={lashM} />
            ))}
          </group>
          <mesh ref={arcs[i]} geometry={eye.arc} material={lashM} visible={false} />
          <mesh ref={closeds[i]} geometry={eye.closed} material={lashM} visible={false} />
          <group ref={brows[i]}>
            <mesh geometry={eye.brow} material={browM} />
          </group>
        </group>
      </group>
    );
  };

  const shoe = (side: 1 | -1) => {
    const s = plan.shoes;
    const c = mat(s === 'slippers' ? 'knit' : s === 'maryjanes' ? 'lacquer' : 'cloth', plan.shoeColor);
    if (s === 'none') return <mesh geometry={limb.foot()} material={skin} />;
    return (
      <group key={side}>
        {s === 'slippers' ? <mesh geometry={limb.slipper()} material={c} /> : <mesh geometry={limb.foot()} material={c} />}
        {s === 'sneakers' && <mesh geometry={limb.sole()} material={mat('rubber', '#efe6da')} />}
        {s === 'boots' && <mesh geometry={limb.boot()} material={c} />}
        {s === 'maryjanes' && <mesh geometry={limb.strap()} material={c} />}
      </group>
    );
  };

  const leg = (side: 1 | -1) => {
    const pants = plan.bottom === 'pants' ? 0.062 : plan.bottom === 'shorts' ? 0.03 : 0;
    return (
      <group ref={side === 1 ? legL : legR} position={[side * BODY.hipX, 0, 0]}>
        <mesh geometry={limb.leg()} material={skin} />
        {pants > 0 && <mesh geometry={limb.pantLeg(pants)} material={bottomM} position={[0, 0.012, 0]} />}
        {shoe(side)}
      </group>
    );
  };

  const arm = (side: 1 | -1) => {
    const slot = side === 1 ? held.left : held.right;
    return (
      <group ref={side === 1 ? armL : armR} position={[side * BODY.shoulderX, BODY.shoulderY, 0]}>
        <mesh geometry={limb.arm()} material={skin} />
        {plan.long && <mesh geometry={limb.sleeveLong()} material={top} />}
        {plan.long && <mesh geometry={limb.cuff()} material={top} />}
        {plan.short && <mesh geometry={limb.sleeveShort()} material={top} />}
        <mesh geometry={limb.hand()} material={skin} />
        <group position={[0, -BODY.armLen, 0]}>
          {slot === 'pencil' && <Pencil />}
          {slot === 'mug' && (
            <group rotation={[1.1, 0, 0]} position={[side * -0.012, -0.03, 0.022]}>
              <MugProp color="#fff8ec" steam />
            </group>
          )}
          {slot === 'can' && <WateringCan />}
          {slot === 'pan' && <Pan />}
          {slot === 'hammer' && <Hammer />}
        </group>
      </group>
    );
  };

  return (
    <group ref={root}>
      <group ref={body} position={[0, BODY.hipY, 0]}>
        {/* legs pivot at the hips */}
        {leg(1)}
        {leg(-1)}
        <group position={[0, -BODY.hipY, 0]}>
          {/* torso & clothes */}
          {plan.dress ? (
            <>
              <mesh geometry={torso.dress()} material={top} />
              <mesh geometry={torso.collar()} material={mat('cloth', shade(plan.topColor, -0.06))} />
            </>
          ) : (
            <>
              <mesh geometry={torso.top()} material={top} />
              {plan.bottom === 'skirt' ? <mesh geometry={torso.skirt()} material={bottomM} /> : <mesh geometry={torso.hips()} material={plan.bottom === 'none' ? skin : bottomM} />}
              {(cfg.outfit === 'sweater' || cfg.outfit === 'hoodie') && <mesh geometry={torso.hem()} material={top} />}
              {cfg.outfit === 'hoodie' && (
                <>
                  <mesh geometry={torso.hood()} material={top} />
                  <mesh geometry={torso.pocket()} material={mat('cloth', shade(plan.topColor, -0.04))} />
                </>
              )}
              {cfg.outfit === 'cardigan' && (
                <>
                  <mesh geometry={torso.placket()} material={mat('knit', shade(plan.topColor, -0.05))} />
                  {[0.27, 0.22, 0.17].map((y) => (
                    <mesh key={y} position={[0, y, 0.106]} material={mat('lacquer', '#fffaf3')}>
                      <sphereGeometry args={[0.009, 12, 8]} />
                    </mesh>
                  ))}
                </>
              )}
              {cfg.outfit === 'overalls' && (
                <>
                  <mesh geometry={torso.bib()} material={bottomM} />
                  {[1, -1].map((s) => (
                    <mesh key={s} position={[s * 0.05, 0.27, 0.06]} rotation={[0.5, 0, 0]} material={bottomM}>
                      <boxGeometry args={[0.018, 0.08, 0.008]} />
                    </mesh>
                  ))}
                </>
              )}
              {(cfg.outfit === 'pajamas' || cfg.outfit === 'tee') && <mesh geometry={torso.collar()} material={mat('cloth', shade(plan.topColor, -0.07))} />}
            </>
          )}
          {cfg.accessory === 'scarf' &&
            extras.scarf().map((g, n) => <mesh key={n} geometry={g} material={mat('knit', accent)} />)}
          {cfg.bag === 'backpack' && (
            <>
              <mesh geometry={bags.backpack().body} material={mat('cloth', cfg.bagColor ?? '#f4b860')} />
              <mesh geometry={bags.backpack().flap} material={mat('cloth', shade(cfg.bagColor ?? '#f4b860', -0.06))} />
              {bags.backpack().straps.map((g, n) => (
                <mesh key={n} geometry={g} material={mat('cloth', shade(cfg.bagColor ?? '#f4b860', -0.1))} />
              ))}
            </>
          )}
          {cfg.bag === 'tote' && (
            <>
              <mesh geometry={bags.tote().body} material={mat('cloth', cfg.bagColor ?? '#f2e6cf')} />
              <mesh geometry={bags.tote().handle} material={mat('cloth', shade(cfg.bagColor ?? '#f2e6cf', -0.12))} />
            </>
          )}
          {cfg.bag === 'satchel' && (
            <>
              <mesh geometry={bags.satchel().body} material={mat('lacquer', cfg.bagColor ?? '#b07a52')} />
              <mesh geometry={bags.satchel().flap} material={mat('lacquer', shade(cfg.bagColor ?? '#b07a52', -0.06))} />
              <mesh geometry={bags.satchel().strap} material={mat('lacquer', shade(cfg.bagColor ?? '#b07a52', -0.1))} />
            </>
          )}
          {held.left === 'book' && (
            <group position={[0, 0.25, 0.13]} rotation={[0.75, Math.PI, 0]}>
              <BookProp ref={page} color="#8fb3d9" />
            </group>
          )}

          {arm(1)}
          {arm(-1)}

          {/* head pivots at the neck */}
          <group ref={headRef} position={[0, BODY.neckY, 0]}>
            <group position={[0, HEAD.cy - BODY.neckY, 0]}>
              <mesh geometry={headGeo()} material={skin} />
              {([1, -1] as const).map((side) => (
                <group key={side} position={[side * (HEAD.a + 0.02), -0.075, 0.015]} rotation={[0, side * 0.3, side * -0.12]}>
                  <mesh geometry={E.outer} material={skin} />
                  <mesh geometry={E.inner} material={innerEar} position={[side * 0.006, 0, 0.022]} />
                </group>
              ))}

              {/* hair */}
              <mesh geometry={hairCap(cut)} material={hair} />
              {(cut === 'bob' || cut === 'long' || cut === 'curly') && <mesh geometry={hairDrape(cut)} material={hair} />}
              {cut === 'bob' && showTopHair && (
                <>
                  <mesh geometry={hairBits.topBun()} material={hair} />
                  {hairBits.bunTufts().map((g, n) => (
                    <mesh key={n} geometry={g} material={hair} />
                  ))}
                </>
              )}
              {cut === 'bob' && <mesh geometry={hairBits.curl()} material={hair} />}
              {cut === 'buns' && showTopHair && hairBits.twinBuns().map((g, n) => <mesh key={n} geometry={g} material={hair} />)}
              {cut === 'puffs' && showTopHair && hairBits.puffs().map((g, n) => <mesh key={n} geometry={g} material={hair} />)}
              {cut === 'pony' && (
                <>
                  <mesh geometry={hairBits.pony()} material={hair} />
                  <mesh geometry={hairBits.tie(Math.PI, 0.35)} material={mat('lacquer', accent)} />
                </>
              )}
              {cut === 'braids' && hairBits.braids().map((g, n) => <mesh key={n} geometry={g} material={hair} />)}

              {/* face */}
              {eyeSide(1)}
              {eyeSide(-1)}
              <group position={M.origin}>
                <mesh ref={(o) => void (mouthRefs.current.v = o)} geometry={M.v} material={mouthM} />
                <mesh ref={(o) => void (mouthRefs.current.smile = o)} geometry={M.smile} material={mouthM} visible={false} />
                <mesh ref={(o) => void (mouthRefs.current.flat = o)} geometry={M.flat} material={mouthM} visible={false} />
                <mesh ref={(o) => void (mouthRefs.current.o = o)} geometry={M.o} material={mouthM} visible={false} />
                <group ref={(o) => void (mouthRefs.current.open = o)} visible={false}>
                  <mesh geometry={M.open} material={mouthM} />
                  <mesh geometry={M.openTongue} material={tongueM} />
                </group>
                <group ref={(o) => void (mouthRefs.current.grin = o)} visible={false}>
                  <mesh geometry={M.grin} material={mouthM} />
                  <mesh geometry={M.grinTongue} material={tongueM} />
                </group>
              </group>
              {([1, -1] as const).map((side) => (
                <group key={side} scale={[side, 1, 1]}>
                  <mesh geometry={B.geo} material={blushM} position={B.origin} renderOrder={2} />
                </group>
              ))}

              {/* headwear */}
              {hat !== 'none' && (hats[hat]?.() ?? []).map((g, n) => <mesh key={n} geometry={g} material={mat(hat === 'beanie' ? 'knit' : 'cloth', n === 2 && hat === 'sunhat' ? shade(accent, -0.1) : accent)} />)}
              {glasses !== 'none' &&
                glassesGeo(glasses as GlassesKind).map((g, n) => <mesh key={n} geometry={g} material={mat('lacquer', glasses === 'heart' ? '#e86f8f' : '#5a4148')} />)}
              {cfg.accessory === 'headphones' && (
                <>
                  <mesh geometry={extras.headphones().band} material={mat('lacquer', '#fffaf3')} />
                  {extras.headphones().cups.map((g, n) => (
                    <mesh key={n} geometry={g} material={mat('lacquer', accent)} />
                  ))}
                  {extras.headphones().pads.map((g, n) => (
                    <mesh key={`p${n}`} geometry={g} material={mat('knit', '#fffaf3')} />
                  ))}
                </>
              )}
              {cfg.accessory === 'bow' && extras.bow().map((g, n) => <mesh key={n} geometry={g} material={mat('cloth', n === 2 ? shade(accent, -0.08) : accent)} />)}
              {cfg.accessory === 'flower' && (
                <>
                  {extras.flower().petals.map((g, n) => (
                    <mesh key={n} geometry={g} material={mat('cloth', '#fffaf3')} />
                  ))}
                  <mesh geometry={extras.flower().center} material={mat('cloth', '#ffd166')} />
                </>
              )}
              {cfg.accessory === 'sprout' && (
                <>
                  <mesh geometry={extras.sprout().stem} material={mat('leaf', '#6fbf73')} />
                  {extras.sprout().leaves.map((g, n) => (
                    <mesh key={n} geometry={g} material={mat('leaf', '#8fd18a')} />
                  ))}
                </>
              )}
            </group>
          </group>
        </group>
      </group>
    </group>
  );
});
