/**
 * The mascot's face in an ink disc: the landing nav's logo and the hero's
 * close-up. (The loading screen itself lives in src/features/loading.)
 */
export type Face = 'look' | 'blink' | 'grin' | 'cool' | 'wink' | 'lookL';
export function PandaFace({ face }: { face: Face }) {
  const ink = '#1d2a24';
  const lx = face === 'lookL' ? -3 : face === 'look' ? 2 : 0;
  const eye = (cx: number, closed: boolean) =>
    closed ? (
      <path d={`M${cx - 5} 2 q5 4 10 0`} stroke="#fff" strokeWidth={2.6} fill="none" strokeLinecap="round" />
    ) : (
      <>
        <circle cx={cx + lx} cy={1} r={3.6} fill="#fff" />
        <circle cx={cx + lx + 1} cy={0} r={1.2} fill={ink} />
      </>
    );
  return (
    <g>
      {/* ears */}
      <circle cx={-27} cy={-27} r={13} fill={ink} />
      <circle cx={27} cy={-27} r={13} fill={ink} />
      <circle cx={-27} cy={-27} r={13} fill="none" stroke="#fff8ec" strokeWidth={2.5} />
      <circle cx={27} cy={-27} r={13} fill="none" stroke="#fff8ec" strokeWidth={2.5} />
      {/* head */}
      <ellipse cx={0} cy={0} rx={40} ry={36} fill="#fff8ec" />
      {/* eye patches */}
      <ellipse cx={-15} cy={0} rx={10} ry={12} transform="rotate(-25 -15 0)" fill={ink} />
      <ellipse cx={15} cy={0} rx={10} ry={12} transform="rotate(25 15 0)" fill={ink} />
      {face === 'cool' ? (
        <g>
          <path d="M-30 -6 h60 v4 h-4 q0 14 -12 14 q-10 0 -12 -12 h-4 q-2 12 -12 12 q-12 0 -12 -14 h-4z" fill={ink} />
          <path d="M-22 -2 l6 0 M8 -2 l6 0" stroke="#fff" strokeWidth={2} strokeLinecap="round" opacity={0.7} />
        </g>
      ) : (
        <>
          {eye(-15, face === 'blink' || face === 'grin')}
          {eye(15, face === 'blink' || face === 'wink' || face === 'grin')}
        </>
      )}
      {/* cheeks */}
      <ellipse cx={-27} cy={14} rx={5} ry={3} fill="#f79f9c" opacity={0.8} />
      <ellipse cx={27} cy={14} rx={5} ry={3} fill="#f79f9c" opacity={0.8} />
      {/* nose + mouth */}
      <ellipse cx={0} cy={12} rx={4} ry={2.8} fill={ink} />
      {face === 'grin' || face === 'cool' ? (
        <path d="M-7 17 q7 9 14 0 z" fill={ink} />
      ) : (
        <path d="M-6 17 q3 3 6 0 q3 3 6 0" stroke={ink} strokeWidth={2} fill="none" strokeLinecap="round" />
      )}
    </g>
  );
}
