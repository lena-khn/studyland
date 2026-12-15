/**
 * The loading badge: StudyLand's panda icon, breathing gently. Every loading
 * state in the app uses it. Its look (.bl-badge) is defined in index.html so
 * the pre-JS first frame matches exactly.
 */
export function PandaBadge({ size = 64, delay }: { size?: number; delay?: string }) {
  return <img src="/icon.svg" alt="" width={size} height={size} className="bl-badge" style={{ width: size, height: size, animationDelay: delay }} />;
}
