// The StudyLand logo panda as plain SVG markup (mirrors PandaFace in
// src/components/brand.tsx, face "look"). Used to build the favicon, app icons
// and the social preview image so they match the in-app logo exactly.
export const INK = '#1d2a24';
export const PAPER = '#fff8ec';
export function pandaFace() {
  const eye = (cx) => `<circle cx="${cx + 2}" cy="1" r="3.6" fill="#fff"/><circle cx="${cx + 3}" cy="0" r="1.2" fill="${INK}"/>`;
  return [
    `<circle cx="-27" cy="-27" r="13" fill="${INK}" stroke="${PAPER}" stroke-width="2.5"/>`,
    `<circle cx="27" cy="-27" r="13" fill="${INK}" stroke="${PAPER}" stroke-width="2.5"/>`,
    `<ellipse cx="0" cy="0" rx="40" ry="36" fill="${PAPER}"/>`,
    `<ellipse cx="-15" cy="0" rx="10" ry="12" transform="rotate(-25 -15 0)" fill="${INK}"/>`,
    `<ellipse cx="15" cy="0" rx="10" ry="12" transform="rotate(25 15 0)" fill="${INK}"/>`,
    eye(-15),
    eye(15),
    `<ellipse cx="-27" cy="14" rx="5" ry="3" fill="#f79f9c" opacity=".8"/>`,
    `<ellipse cx="27" cy="14" rx="5" ry="3" fill="#f79f9c" opacity=".8"/>`,
    `<ellipse cx="0" cy="12" rx="4" ry="2.8" fill="${INK}"/>`,
    `<path d="M-6 17 q3 3 6 0 q3 3 6 0" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  ].join('');
}
/** The icon-only logo (ink disc) in a 512 box. `maskable` fills the square and keeps the face in the safe zone. */
export function iconSvg({ maskable = false } = {}) {
  const bg = maskable ? `<rect width="512" height="512" fill="${INK}"/>` : `<circle cx="256" cy="256" r="256" fill="${INK}"/>`;
  const k = maskable ? 3.4 : 4.4;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${bg}<g transform="translate(256 ${256 + 6 * k}) scale(${k * 0.86})">${pandaFace()}</g></svg>`;
}
