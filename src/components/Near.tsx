/** Renders its children once they're about to be seen, and holds their space until then. */
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function Near({ children, className, surface = 'sl-surface' }: { children: ReactNode; /** the height to hold */ className: string; surface?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setNear(true), { rootMargin: '700px 0px' });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  const hold = <div className={cn(surface, 'animate-pulse', className)} aria-hidden />;
  return <div ref={ref}>{near ? <Suspense fallback={hold}>{children}</Suspense> : hold}</div>;
}
