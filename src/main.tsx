import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@/styles/index.css';
import { App } from '@/app/App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => undefined));
}

if (import.meta.env.DEV) {
  // Dev-only handles for debugging in the browser console (stripped from production builds).
  import('@/stores/game').then((m) => Object.assign(window, { __slGame: m.useGame }));
  import('@/stores/timer').then((m) => Object.assign(window, { __slTimer: m.useTimer }));
  import('@/stores/settings').then((m) => Object.assign(window, { __slSettings: m.useSettings }));
}
