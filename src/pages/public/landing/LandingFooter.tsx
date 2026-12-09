/**
 * The landing page's footer is the site footer (src/components/site), drawn
 * with the landing's own ink pass.
 */
import { SiteFooter } from '@/components/site/SiteChrome';

export function LandingFooter() {
  return <SiteFooter ink="lw-ink" className="mt-0" />;
}
