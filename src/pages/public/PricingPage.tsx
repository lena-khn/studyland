/**
 * /pricing on the website: the same pricing page as the app (one source for
 * plans, comparison, previews and FAQ), inside the public shell. Signed-in
 * visitors see their current plan and can upgrade right here.
 */
import { PublicShell } from './PublicLayout';
import { PlusPage } from '@/pages/app/PlusPages';

export default function PricingPage() {
  return (
    <PublicShell>
      <div className="px-4 pt-8 md:px-6">
        <PlusPage publicSite />
      </div>
    </PublicShell>
  );
}
