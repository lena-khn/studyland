/** Browser-level manners: a useful tab title for every page, and notification taps that open the right one. */
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { pageTitle } from './titles';

export function Wayfinding() {
  const { pathname } = useLocation();
  const nav = useNavigate();
  // pages with a title of their own (a running timer, the legal pages) set it after this
  useEffect(() => {
    document.title = pageTitle(pathname);
  }, [pathname]);

  useEffect(() => {
    const open = (link: unknown) => {
      if (typeof link === 'string' && /^\/(?![/\\])/.test(link)) nav(link);
    };
    const fromWorker = (e: MessageEvent) => e.data?.type === 'sl-open' && open(e.data.link);
    const fromPage = (e: Event) => open((e as CustomEvent).detail);
    navigator.serviceWorker?.addEventListener('message', fromWorker);
    window.addEventListener('sl-open', fromPage);
    return () => {
      navigator.serviceWorker?.removeEventListener('message', fromWorker);
      window.removeEventListener('sl-open', fromPage);
    };
  }, [nav]);
  return null;
}
