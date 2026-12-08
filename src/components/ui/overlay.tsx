/**
 * Floating UI: Popover, Menu, ContextMenu, Tooltip and Toolbar.
 *
 * All of them share one surface (cream paper, hairline, soft drop) and one motion: they grow out of
 * their trigger with SPRING.soft and leave faster than they arrive (lib/motion › float). Menus and
 * toolbars are fully keyboard-driven (arrows, Home/End, Escape returns focus to the trigger).
 */
import { cloneElement, isValidElement, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/lib/utils';
import { DUR, float, useReducedMotion } from '@/lib/motion';

const PANEL = 'rounded-[18px] bg-card text-ink shadow-[0_0_0_1px_color-mix(in_srgb,var(--sl-ink)_9%,transparent),0_22px_50px_-24px_rgba(20,26,22,.45)]';

type Side = 'top' | 'bottom';
type Align = 'start' | 'center' | 'end';
const place = (side: Side, align: Align) =>
  cn(side === 'bottom' ? 'top-[calc(100%+8px)]' : 'bottom-[calc(100%+8px)]', align === 'start' ? 'left-0' : align === 'end' ? 'right-0' : 'left-1/2 -translate-x-1/2');
const origin = (side: Side, align: Align) => `${side === 'bottom' ? 'top' : 'bottom'} ${align === 'start' ? 'left' : align === 'end' ? 'right' : 'center'}`;

interface TriggerProps {
  ref: Ref<HTMLButtonElement>;
  onClick: () => void;
  'aria-expanded': boolean;
  'aria-haspopup': 'dialog' | 'menu';
  'aria-controls': string;
}

/** Closes on Escape (returning focus to the trigger) and on pointer-down outside `root`. */
function useDismiss(open: boolean, close: () => void, root: React.RefObject<HTMLElement | null>, trigger: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      close();
      trigger.current?.focus();
    };
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!root.current?.contains(t)) close();
    };
    document.addEventListener('keydown', key, true);
    document.addEventListener('pointerdown', down);
    return () => {
      document.removeEventListener('keydown', key, true);
      document.removeEventListener('pointerdown', down);
    };
  }, [open, close, root, trigger]);
}

/* ───────── Popover ───────── */
export function Popover({
  trigger,
  label,
  children,
  side = 'bottom',
  align = 'start',
  width = 300,
  open: controlled,
  onOpenChange,
  className,
  showTitle = true,
}: {
  trigger: (p: TriggerProps) => ReactNode;
  label: string;
  children: ReactNode | ((close: () => void) => ReactNode);
  side?: Side;
  align?: Align;
  width?: number;
  open?: boolean;
  onOpenChange?: (v: boolean) => void;
  className?: string;
  showTitle?: boolean;
}) {
  const [inner, setInner] = useState(false);
  const open = controlled ?? inner;
  const set = useCallback((v: boolean) => (onOpenChange ? onOpenChange(v) : setInner(v)), [onOpenChange]);
  const close = useCallback(() => set(false), [set]);
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const reduced = useReducedMotion();
  useDismiss(open, close, root, btn);
  useEffect(() => {
    if (open) window.setTimeout(() => panel.current?.querySelector<HTMLElement>('button,input,select,textarea,[href],[tabindex]:not([tabindex="-1"])')?.focus(), 20);
  }, [open]);
  return (
    <div ref={root} className="relative inline-flex">
      {trigger({ ref: btn, onClick: () => set(!open), 'aria-expanded': open, 'aria-haspopup': 'dialog', 'aria-controls': id })}
      <AnimatePresence>
        {open && (
          <motion.div
            ref={panel}
            id={id}
            role="dialog"
            aria-label={label}
            variants={float(side === 'bottom' ? 'top' : 'bottom')(reduced)}
            initial="hidden"
            animate="shown"
            exit="gone"
            style={{ width: `min(${width}px, calc(100vw - 1.5rem))`, transformOrigin: origin(side, align) }}
            className={cn('absolute z-40 max-h-[min(70vh,36rem)] overflow-y-auto p-4 sl-scroll', PANEL, place(side, align), className)}
          >
            {showTitle && <p className="sl-label mb-3 text-[15px]">{label}</p>}
            {typeof children === 'function' ? children(close) : children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ───────── Menu ───────── */
export interface MenuItem {
  id: string;
  label: ReactNode;
  icon?: ReactNode;
  hint?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  /** Draws a divider above this item. */
  divider?: boolean;
  onSelect: () => void;
}

function MenuList({ items, close, label, id, autoFocus = true }: { items: MenuItem[]; close: () => void; label: string; id?: string; autoFocus?: boolean }) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const enabled = items.map((it, i) => (it.disabled ? -1 : i)).filter((i) => i >= 0);
  useEffect(() => {
    if (autoFocus) refs.current[enabled[0]]?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const go = (from: number, dir: 1 | -1 | 'first' | 'last') => {
    if (!enabled.length) return;
    let n: number;
    if (dir === 'first') n = enabled[0];
    else if (dir === 'last') n = enabled[enabled.length - 1];
    else {
      const at = enabled.indexOf(from);
      n = enabled[(at + dir + enabled.length) % enabled.length];
    }
    refs.current[n]?.focus();
  };
  return (
    <div role="menu" id={id} aria-label={label} className="flex flex-col p-1.5">
      {items.map((it, i) => (
        <div key={it.id} role="none">
          {it.divider && <div role="separator" className="mx-2 my-1.5 h-px bg-ink/10" />}
          <button
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="menuitem"
            disabled={it.disabled}
            tabIndex={-1}
            onClick={() => {
              close();
              it.onSelect();
            }}
            onKeyDown={(e) => {
              const map: Record<string, 1 | -1 | 'first' | 'last'> = { ArrowDown: 1, ArrowUp: -1, Home: 'first', End: 'last' };
              const d = map[e.key];
              if (d === undefined) return;
              e.preventDefault();
              go(i, d);
            }}
            className={cn(
              'flex w-full items-center gap-2.5 rounded-[11px] px-3 py-2 text-left text-sm font-semibold outline-none transition-colors duration-100',
              'hover:bg-inkfill hover:text-on-ink focus-visible:bg-inkfill focus-visible:text-on-ink disabled:pointer-events-none disabled:opacity-40',
              it.danger && 'text-danger hover:bg-pop-tomato hover:text-white focus-visible:bg-pop-tomato focus-visible:text-white',
            )}
          >
            {it.icon && <span className="grid h-5 w-5 shrink-0 place-items-center [&_svg]:h-4 [&_svg]:w-4">{it.icon}</span>}
            <span className="min-w-0 flex-1 truncate">{it.label}</span>
            {it.hint && <span className="shrink-0 text-xs opacity-60">{it.hint}</span>}
          </button>
        </div>
      ))}
    </div>
  );
}

/** Dropdown menu attached to a trigger. */
export function Menu({ trigger, items, label, side = 'bottom', align = 'start', width = 220 }: { trigger: (p: TriggerProps) => ReactNode; items: MenuItem[]; label: string; side?: Side; align?: Align; width?: number }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const id = useId();
  const reduced = useReducedMotion();
  useDismiss(open, close, root, btn);
  return (
    <div ref={root} className="relative inline-flex">
      {trigger({ ref: btn, onClick: () => setOpen((v) => !v), 'aria-expanded': open, 'aria-haspopup': 'menu', 'aria-controls': id })}
      <AnimatePresence>
        {open && (
          <motion.div
            variants={float(side === 'bottom' ? 'top' : 'bottom')(reduced)}
            initial="hidden"
            animate="shown"
            exit="gone"
            style={{ width, transformOrigin: origin(side, align) }}
            className={cn('absolute z-40', PANEL, place(side, align))}
          >
            <MenuList
              items={items}
              id={id}
              label={label}
              close={() => {
                close();
                btn.current?.focus();
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Right-click (or Shift+F10 / the context-menu key) menu for any region. Opens at the pointer. */
export function ContextMenu({ items, label, children, className }: { items: MenuItem[]; label: string; children: ReactNode; className?: string }) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const close = useCallback(() => setAt(null), []);
  useDismiss(!!at, close, panel, root);
  // keep the menu on screen
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    if (!at || !panel.current) return setPos(at);
    const r = panel.current.getBoundingClientRect();
    setPos({ x: Math.min(at.x, window.innerWidth - r.width - 8), y: Math.min(at.y, window.innerHeight - r.height - 8) });
  }, [at]);
  return (
    <div
      ref={root}
      tabIndex={0}
      className={cn('outline-offset-4', className)}
      onContextMenu={(e) => {
        e.preventDefault();
        setAt({ x: e.clientX, y: e.clientY });
      }}
      onKeyDown={(e) => {
        if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
          e.preventDefault();
          const r = root.current!.getBoundingClientRect();
          setAt({ x: r.left + 12, y: r.top + 12 });
        }
      }}
    >
      {children}
      {createPortal(
        <AnimatePresence>
          {at && (
            <motion.div
              ref={panel}
              variants={float('top')(reduced)}
              initial="hidden"
              animate="shown"
              exit="gone"
              style={{ left: (pos ?? at).x, top: (pos ?? at).y, transformOrigin: 'top left' }}
              className={cn('fixed z-[70] w-[220px]', PANEL)}
            >
              <MenuList
                items={items}
                label={label}
                close={() => {
                  close();
                  root.current?.focus();
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}

/* ───────── Tooltip ─────────
 * Small ink label. Opens after a short rest on hover, immediately on keyboard focus; never holds
 * essential information (touch users won't see it) — use it for icon-button names and shortcuts.
 */
export function Tooltip({ content, children, side = 'top', delay = 350 }: { content: ReactNode; children: ReactElement; side?: Side; delay?: number }) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number>(0);
  const id = useId();
  const reduced = useReducedMotion();
  const show = (now: boolean) => {
    window.clearTimeout(timer.current);
    if (now) setOpen(true);
    else timer.current = window.setTimeout(() => setOpen(true), delay);
  };
  const hide = () => {
    window.clearTimeout(timer.current);
    setOpen(false);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const child = isValidElement(children) ? cloneElement(children as ReactElement<Record<string, unknown>>, { 'aria-describedby': open ? id : undefined }) : children;
  return (
    <span
      className="relative inline-flex"
      onPointerEnter={(e) => e.pointerType === 'mouse' && show(false)}
      onPointerLeave={hide}
      onFocus={(e) => e.target.matches(':focus-visible') && show(true)}
      onBlur={hide}
      onKeyDown={(e) => e.key === 'Escape' && hide()}
    >
      {child}
      <AnimatePresence>
        {open && (
          <motion.span
            id={id}
            role="tooltip"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: side === 'top' ? 4 : -4, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: DUR.quick / 1.5 } }}
            transition={reduced ? { duration: 0.1 } : { type: 'spring', stiffness: 520, damping: 34 }}
            className={cn(
              'pointer-events-none absolute left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full bg-inkfill px-2.5 py-1 font-display text-xs font-bold lowercase text-on-ink shadow-[0_8px_18px_-10px_rgba(20,26,22,.6)]',
              side === 'top' ? 'bottom-[calc(100%+8px)]' : 'top-[calc(100%+8px)]',
            )}
          >
            {content}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

/* ───────── Toolbar ─────────
 * Floating ink bar (the reference site's player bar): icon buttons with roving focus.
 * Children should be <Toolbar.Button>s; Left/Right/Home/End move between them.
 */
function ToolbarRoot({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const items = () => Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('[data-tb]:not(:disabled)') ?? []);
  useLayoutEffect(() => {
    items().forEach((b, i) => (b.tabIndex = i === 0 ? 0 : -1));
  });
  return (
    <div
      ref={ref}
      role="toolbar"
      aria-label={label}
      className={cn('inline-flex items-center gap-1 rounded-full bg-inkfill p-1.5 text-on-ink shadow-[0_18px_36px_-18px_rgba(20,26,22,.7)]', className)}
      onKeyDown={(e) => {
        const all = items();
        const i = all.indexOf(document.activeElement as HTMLButtonElement);
        if (i < 0) return;
        const map: Record<string, number> = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: all.length - 1 };
        if (!(e.key in map)) return;
        e.preventDefault();
        const n = (map[e.key] + all.length) % all.length;
        all.forEach((b, k) => (b.tabIndex = k === n ? 0 : -1));
        all[n].focus();
      }}
    >
      {children}
    </div>
  );
}
function ToolbarButton({ label, pressed, onClick, children, disabled }: { label: string; pressed?: boolean; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <Tooltip content={label}>
      <button
        data-tb
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        disabled={disabled}
        onClick={onClick}
        className={cn(
          'grid h-10 w-10 place-items-center rounded-full transition-[background-color,color,transform] duration-150 active:scale-90 disabled:opacity-35',
          pressed ? 'bg-on-ink text-inkfill' : 'hover:bg-white/12',
        )}
      >
        {children}
      </button>
    </Tooltip>
  );
}
function ToolbarDivider() {
  return <span aria-hidden className="mx-1 h-5 w-px bg-current opacity-20" />;
}
export const Toolbar = Object.assign(ToolbarRoot, { Button: ToolbarButton, Divider: ToolbarDivider });
