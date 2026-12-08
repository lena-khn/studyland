/**
 * The Focus scene, painted with the landing page's own kit.
 *
 * Same world as the landing hero: the sunburst sky with big cumulus banks, the
 * hazy far hills with the windmill and library, the meadow with little homes,
 * the near hill where things happen, and puffs of cloud spilling in at the
 * bottom corners. Same ink contour (`lw-ink` on every <Stage>), same palette,
 * same pointer physics (field.ts: planes parallax, clouds get pushed, flowers
 * bend, eyes follow) and the same pokes (alive.ts).
 *
 * On the near hill your companion works on the session's piece (acts.tsx),
 * which shows the stage of the work that matches the time elapsed.
 *
 * Time of day re-lights the same scene: warm wash at sunset; at night a deep
 * sky, a moon, stars, a multiply wash over the land, and lights drawn above
 * the wash so lamps and the moon still glow.
 */
import type { CSSProperties } from "react";
import { Stage, useStageBox } from "@/pages/public/landing/stage";
import {
  Birds,
  Bush,
  Butterfly,
  Cloud,
  Defs,
  Fence,
  Flower,
  HillBand,
  Lamp,
  PAL,
  Pet,
  Spr,
  Sparkle,
  Tree,
  Tuft,
  ridgeY,
  type Wave,
} from "@/pages/public/landing/art";
import { Puff, SkyBank, Sunburst } from "@/pages/public/landing/heroArt";
import type { CompanionKind } from "@/assets/characters";
import type { DayPhase } from "@/world/daynight";
import type { SceneActivity } from "@/features/focus/scene/activities";
import { ACTS, moodFor, type Rest, type WorldMode } from "./acts";

const FAR: Wave[] = [
  [22, 240, 0.3],
  [10, 90, 1.4],
];
const MID: Wave[] = [
  [16, 260, 1.2],
  [8, 110, 0.3],
];
const NEAR: Wave[] = [
  [8, 320, 0.4],
  [4, 120, 2.1],
];
const FAR_Y = 596;
const MID_Y = 676;
const NEAR_Y = 750;
const GROUND = 762;

export const SKY: Record<DayPhase, string> = {
  morning: "linear-gradient(180deg, #8fd6f6 0%, #c6ecfb 55%, #e4f6fd 100%)",
  afternoon: "linear-gradient(180deg, #74c9f2 0%, #b8e6fa 55%, #dff4fd 100%)",
  sunset: "linear-gradient(180deg, #8f9fe0 0%, #f6a98e 52%, #ffd9a6 100%)",
  night: "linear-gradient(180deg, #17204a 0%, #2a3a76 60%, #46559a 100%)",
};
/** multiply wash over the land, per phase (none in daylight) */
const WASH: Partial<Record<DayPhase, { c: string; o: number }>> = {
  sunset: { c: "#ffb48a", o: 0.28 },
  night: { c: "#2c3a7a", o: 0.72 },
};

function Plane({
  depth,
  z,
  children,
  className,
  style,
}: {
  depth: number;
  z?: number;
  children: React.ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className={`lw-plane pointer-events-none absolute inset-0 ${className ?? ""}`}
      style={{ zIndex: z, ...style }}
    >
      <div data-fx="layer" data-depth={depth} className="absolute inset-0">
        {children}
      </div>
    </div>
  );
}

export function FocusWorld({
  activity,
  mode,
  p,
  kind,
  phase,
  onPoke,
  rest = "tea",
}: {
  activity: SceneActivity;
  mode: WorldMode;
  /** short breaks: tea, a stretch or a little play */
  rest?: Rest;
  p: number;
  kind: CompanionKind;
  phase: DayPhase;
  onPoke: (x: number, y: number) => void;
}) {
  const box = useStageBox();
  const narrow = box.w < 1000;
  const act = ACTS[activity];
  const night = phase === "night";
  const done = mode === "done";
  // scale the companion + piece group to the visible width, and centre it
  const K = narrow ? Math.max(0.8, Math.min(1.05, box.w / 700)) : 1.22;
  const PX = 800 - (K * (act.dx + 112)) / 2;
  const CX = PX + act.dx * K;
  const wash = WASH[phase];
  // phones: lift the land so the controls sit on grass in front of it
  const lift = narrow ? "translate(0 -120)" : undefined;
  const mood = moodFor(activity, mode, rest);
  const Piece = act.Piece;
  // the sun sits behind the clock; lower on phones where the type is taller
  const sunY = narrow ? 260 : 300;

  return (
    <div className="absolute inset-0" style={{ background: SKY[phase] }}>
      {/* sky: sunburst, cumulus banks, birds (moon and stars at night) */}
      <Plane depth={0.3}>
        <Stage>
          <Defs />
          {!night && <Sunburst x={800} y={sunY} />}
          {night && (
            <circle cx={800} cy={sunY} r={420} fill="#7f8fd6" opacity={0.18} />
          )}
          <SkyBank
            x={narrow ? 470 : 250}
            y={narrow ? 440 : 420}
            s={narrow ? 0.7 : 0.95}
          />
          <SkyBank
            x={narrow ? 1140 : 1360}
            y={narrow ? 360 : 330}
            s={narrow ? 0.6 : 0.8}
            flip
          />
          <Cloud x={560} y={150} s={0.7} dur={46} />
          <Cloud x={1130} y={520} s={0.55} dur={40} delay={9} />
          {!night && (
            <Birds y={narrow ? 120 : 210} dur={34} delay={6} s={0.8} />
          )}
        </Stage>
      </Plane>

      {/* far: hazy hills, the windmill and the library */}
      <Plane depth={0.6}>
        <Stage>
          <g transform={lift}>
            <HillBand
              base={FAR_Y}
              waves={FAR}
              fill={PAL.farHill}
              shade={PAL.farHillShade}
            />
            <Spr
              name="landmark/windmill"
              x={290}
              y={ridgeY(FAR_Y, FAR, 290) + 12}
              w={112}
            />
            <Spr
              name="town/library"
              x={1340}
              y={ridgeY(FAR_Y, FAR, 1340) + 14}
              w={190}
            />
            {[150, 470, 580, 1060, 1170, 1520].map((x, i) => (
              <Tree
                key={x}
                x={x}
                y={ridgeY(FAR_Y, FAR, x) + 8}
                s={0.32}
                kind={i % 3 ? "round" : "tall"}
                delay={i}
                fx={false}
              />
            ))}
          </g>
        </Stage>
      </Plane>

      {/* mid: the meadow with two little homes */}
      <Plane depth={1.2}>
        <Stage>
          <g transform={lift}>
            <HillBand
              base={MID_Y}
              waves={MID}
              fill={PAL.midHill}
              shade={PAL.midHillShade}
              lip={PAL.grassLight}
            />
            <Spr
              name="home/cottage-rose"
              x={narrow ? 540 : 380}
              y={ridgeY(MID_Y, MID, 380) + 10}
              w={120}
            />
            <Spr
              name="home/cabin-sage"
              x={narrow ? 1080 : 1230}
              y={ridgeY(MID_Y, MID, 1230) + 10}
              w={118}
            />
            <Tree
              x={narrow ? 470 : 200}
              y={ridgeY(MID_Y, MID, 200) + 6}
              s={0.66}
              kind="round"
              delay={3}
            />
            <Tree
              x={narrow ? 1150 : 1430}
              y={ridgeY(MID_Y, MID, 1430) + 6}
              s={0.62}
              kind="tall"
              delay={4}
            />
            <Tree
              x={narrow ? 620 : 520}
              y={ridgeY(MID_Y, MID, 520) + 6}
              s={0.5}
              kind="blossom"
              delay={1}
            />
            <Tree
              x={narrow ? 1000 : 1090}
              y={ridgeY(MID_Y, MID, 1090) + 6}
              s={0.48}
              kind="fruit"
              delay={2}
            />
            <Fence x={1250} y={ridgeY(MID_Y, MID, 1250) + 16} n={3} s={0.65} />
          </g>
        </Stage>
      </Plane>

      {/* near: the spot where the work happens */}
      <Plane depth={1.8}>
        <Stage
          label={`Your companion ${act.mood === "idle" ? "by the pond" : "at work"} in a sunny valley`}
        >
          <g transform={lift}>
            <HillBand
              base={NEAR_Y}
              waves={NEAR}
              fill={PAL.nearHill}
              shade={PAL.nearHillShade}
              lip={PAL.grassLight}
            />
            {activity === "reading" && (
              <Tree
                x={PX - 130}
                y={GROUND - 30}
                s={1.9}
                kind="round"
                delay={2}
              />
            )}
            {[
              [CX - 210, "daisy", PAL.pink],
              [CX - 160, "tulip", PAL.coral],
              [PX + 250, "puff", PAL.gold],
              [PX + 300, "bell", PAL.lavender],
            ].map(([x, k, c], i) => (
              <Flower
                key={i}
                x={x as number}
                y={GROUND - 6}
                s={1.25}
                kind={k as "daisy"}
                color={c as string}
              />
            ))}
            <g transform={`translate(${PX} ${GROUND})`}>
              <g transform={`scale(${K})`}>
                <g key={activity} className="fw-enter">
                  <Piece p={p} done={done} />
                </g>
              </g>
            </g>
            {night && (
              <Lamp x={PX + 230} y={GROUND} s={1.5} glowClass="fw-lamp-on" />
            )}
            {/* your companion: poke it for a little hello */}
            <g transform={`translate(${CX} ${GROUND - (act.lift ?? 0) * K})`}>
              <g
                data-poke="friend"
                className={done ? "fw-cheer" : mode === "short" && rest === "stretch" ? "fw-stretch" : mode === "short" && rest === "play" ? "lw-hop" : undefined}
                onClick={(e) => onPoke(e.clientX, e.clientY)}
                style={{ cursor: "pointer" }}
              >
                <Pet
                  x={0}
                  y={0}
                  s={narrow ? 5.1 * K : 6.2}
                  kind={kind}
                  mood={mood}
                />
              </g>
            </g>
            {/* a gentle celebration: petals drift up around the companion */}
            {done && (
              <g transform={`translate(${CX} ${GROUND - 160})`} aria-hidden>
                {[-120, -70, 60, 110, -20, 30].map((x, i) => (
                  <g key={i} transform={`translate(${x} ${(i % 3) * -30})`}>
                    <g className="fw-petal" style={{ animationDelay: `${i * 0.35}s` }}>
                      <path d="M0 0 C8 -10 18 -6 14 4 C10 12 2 8 0 0 Z" fill={[PAL.pink, PAL.gold, "#b9a4ff"][i % 3]} stroke="#1d2a24" strokeWidth={2} />
                    </g>
                  </g>
                ))}
              </g>
            )}
            {mode === "long" && (
              <g transform={`translate(${CX + 40} ${GROUND - 230})`}>
                {["z", "z", "Z"].map((z, i) => (
                  <text
                    key={i}
                    className="fw-zzz"
                    x={i * 22}
                    y={-i * 26}
                    fontFamily="var(--font-display)"
                    fontWeight={700}
                    fontSize={26 + i * 10}
                    fill="#fff8ec"
                    stroke="#1d2a24"
                    strokeWidth={2.4}
                    paintOrder="stroke"
                    style={{ animationDelay: `${-i * 1.1}s` }}
                  >
                    {z}
                  </text>
                ))}
              </g>
            )}
          </g>
        </Stage>
      </Plane>

      {/* foreground: bushes and cloud puffs at the corners, clear of the controls */}
      <Plane depth={2.6}>
        <Stage>
          <Bush x={narrow ? 430 : 170} y={920} s={2.1} flowers={PAL.pink} />
          <Bush x={narrow ? 1170 : 1430} y={924} s={2.3} flowers={PAL.gold} />
          {[70, 260, 1340, 1530].map((x) => (
            <Tuft key={x} x={x} y={905} s={1.7} c="#2f7f2a" />
          ))}
          {!night && (
            <Butterfly x={narrow ? 620 : 440} y={600} color={PAL.gold} />
          )}
          <Butterfly
            x={narrow ? 980 : 1200}
            y={560}
            color={PAL.pink}
            path="b"
            delay={3}
          />
        </Stage>
      </Plane>
      <Plane depth={3.4} z={1}>
        <Stage>
          {[
            [-330, 900, 1.05, "#fff", "#dcecf7"],
            [40, 930, 0.9, "#ffc6db", "#f7a9c7"],
            [1560, 930, 0.9, "#fff", "#dcecf7"],
            [1930, 900, 1.05, "#ffc6db", "#f7a9c7"],
          ].map(([x, y, s, t, sh], i) => (
            <Puff
              key={i}
              x={x as number}
              y={y as number}
              s={s as number}
              bumps={[
                [130, 64],
                [170, 96],
                [190, 112],
                [150, 78],
              ]}
              tone={t as string}
              shade={sh as string}
            />
          ))}
        </Stage>
      </Plane>

      {/* evening and night light */}
      {wash && (
        <div
          className="pointer-events-none absolute inset-0 z-[2]"
          style={{
            background: wash.c,
            opacity: wash.o,
            mixBlendMode: "multiply",
          }}
        />
      )}
      {night && (
        <Plane depth={0.3} z={3}>
          <Stage>
            <Defs />
            <g transform={`translate(${narrow ? 1060 : 1240} 170)`}>
              <circle r={120} fill="url(#lw-lampglow)" opacity={0.35} />
              <circle r={46} fill="#fff4cf" />
              <circle cx={-14} cy={-8} r={9} fill="#f3e2a8" />
              <circle cx={12} cy={14} r={6} fill="#f3e2a8" />
            </g>
            {[
              [220, 120],
              [420, 260],
              [640, 90],
              [980, 230],
              [1180, 340],
              [1420, 110],
              [330, 400],
              [1500, 420],
              [760, 180],
            ].map(([x, y], i) => (
              <Sparkle
                key={i}
                x={x}
                y={y}
                s={0.7 + (i % 3) * 0.3}
                color="#fff4cf"
                className="lw-twinkle"
                style={{ animationDelay: `${-i * 0.7}s` }}
              />
            ))}
          </Stage>
        </Plane>
      )}
      {night && (
        <Plane depth={1.8} z={3}>
          <Stage>
            <g transform={lift}>
              <Defs />
              <circle
                cx={PX + 230}
                cy={GROUND - 120}
                r={80}
                fill="url(#lw-lampglow)"
                opacity={0.8}
              />
              {[
                [CX - 120, GROUND - 120],
                [PX + 160, GROUND - 200],
                [CX + 60, GROUND - 300],
                [PX + 320, GROUND - 90],
              ].map(([x, y], i) => (
                <g key={i} transform={`translate(${x} ${y})`}>
                  <g
                    className="lw-firefly"
                    style={{ animationDelay: `${-i * 1.4}s` }}
                  >
                    <circle r={10} fill="url(#lw-lampglow)" />
                    <circle r={2.6} fill="#fff6b0" />
                  </g>
                </g>
              ))}
            </g>
          </Stage>
        </Plane>
      )}
    </div>
  );
}
