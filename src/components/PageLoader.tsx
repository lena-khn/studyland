/**
 * Full-page loading screen, in the website's opening style: a calm cream page with a single
 * sunlit bubble outlined in ink. The bubble breathes and lets out a slow ripple while the app
 * gets ready. The label fades in only if loading takes a moment, so quick loads never flash text.
 * index.html draws the same bubble before any JavaScript runs, so the hand-off is seamless.
 */
export function PageLoader({ label = 'Tidying up your room' }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="sl-loader fixed inset-0 z-[100] grid place-items-center">
      <div className="flex flex-col items-center">
        <span className="sl-loader-bubble" aria-hidden />
        <span className="sl-loader-label">{label}…</span>
      </div>
    </div>
  );
}
