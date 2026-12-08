/**
 * Send a friend Study Points or a spare item. Each attempt gets one request id that is reused
 * on retry, so a double click or a flaky connection can never send a gift twice. Study Points
 * have no real-money value and gifts never count towards study statistics.
 */
import { useEffect, useMemo, useState } from 'react';
import { Gift, Heart, Package } from 'lucide-react';
import { gifts, type GiftAllowance } from '@/services/community';
import { useGame } from '@/stores/game';
import { CATALOG_BY_ID, getItem } from '@/engine/catalog';
import { placedCounts } from '@/engine/layout';
import { ItemThumb } from '@/assets/registry';
import { Button, Input, Modal, Tabs } from '@/components/ui';
import { cn } from '@/lib/utils';
import { giftAmountIssue, requestId } from './rules';
import { Notice } from './bits';

export function isGiftableItem(id: string) {
  const it = getItem(id);
  return !!it && it.price > 0 && it.placement !== 'none' && it.category !== 'paint' && it.category !== 'upgrade';
}

export function GiftDialog({ friend, onClose }: { friend: { id: string; name: string } | null; onClose: () => void }) {
  const [tab, setTab] = useState<'points' | 'item'>('points');
  const [allow, setAllow] = useState<GiftAllowance | null>(null);
  const [amount, setAmount] = useState(20);
  const [note, setNote] = useState('');
  const [item, setItem] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [wish, setWish] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [req, setReq] = useState(requestId);
  const owned = useGame((s) => s.owned);
  const house = useGame((s) => s.house);

  useEffect(() => {
    if (!friend) return;
    setDone(null);
    setErr(null);
    setReq(requestId());
    gifts.allowance().then(setAllow).catch(() => undefined);
    gifts
      .wishlist(friend.id)
      .then((w) => setWish(w.map((x) => x.item_id)))
      .catch(() => setWish([]));
  }, [friend]);

  const spare = useMemo(() => {
    const placed = placedCounts(house);
    return Object.entries(owned)
      .map(([id, n]) => ({ id, n: n - (placed[id] ?? 0) }))
      .filter((x) => x.n > 0 && isGiftableItem(x.id))
      .sort((a, b) => Number(wish.includes(b.id)) - Number(wish.includes(a.id)) || (CATALOG_BY_ID[a.id]?.name ?? '').localeCompare(CATALOG_BY_ID[b.id]?.name ?? ''));
  }, [owned, house, wish]);

  const issue = tab === 'points' ? giftAmountIssue(amount, allow) : null;

  const send = async () => {
    if (!friend) return;
    setBusy(true);
    setErr(null);
    try {
      if (tab === 'points') {
        const r = await gifts.sendPoints(friend.id, amount, req, note.trim());
        const g = useGame.getState();
        useGame.setState({ wallet: { ...g.wallet, points: r.wallet.points } });
        setDone(`${amount} Study Points are on their way to ${friend.name}.`);
      } else if (item) {
        await gifts.sendItem(friend.id, item, qty, req, note.trim());
        const g = useGame.getState();
        useGame.setState({ owned: { ...g.owned, [item]: Math.max(0, (g.owned[item] ?? 0) - qty) } });
        setDone(`${getItem(item)?.name} is on its way to ${friend.name}.`);
      }
      setReq(requestId());
      gifts.allowance().then(setAllow).catch(() => undefined);
    } catch (e) {
      // keep the same request id: retrying can never send twice
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={!!friend} onClose={onClose} title={`A gift for ${friend?.name ?? ''}`}>
      {done ? (
        <div className="flex flex-col items-center gap-3 rounded-card bg-card2 p-5 ring-1 ring-line text-center">
          <Gift size={40} className="anim-pop text-[#e5577f]" />
          <p className="font-bold">{done}</p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setDone(null)}>
              Another gift
            </Button>
            <Button onClick={onClose}>Done</Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <Tabs
            label="Gift type"
            value={tab}
            onChange={(t) => {
              setTab(t);
              setErr(null);
            }}
            tabs={[
              { id: 'points', label: 'Study Points' },
              { id: 'item', label: 'An item' },
            ]}
          />
          {tab === 'points' ? (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-2">
                {[5, 10, 20, 50].map((n) => (
                  <Button key={n} size="sm" variant={amount === n ? 'sun' : 'soft'} onClick={() => setAmount(n)} aria-pressed={amount === n}>
                    {n}
                  </Button>
                ))}
                <Input type="number" min={allow?.min ?? 5} max={allow?.max ?? 100} value={amount} onChange={(e) => setAmount(Math.round(Number(e.target.value)))} className="w-24 py-1.5" aria-label="Amount" />
              </div>
              {allow && (
                <p className="text-xs font-bold text-muted">
                  Today: {allow.gifts_left} gifts · {allow.points_left} points left · {allow.giftable_balance} giftable
                </p>
              )}
            </div>
          ) : spare.length === 0 ? (
            <Notice>No spare items. Items placed in your house stay put.</Notice>
          ) : (
            <ul className="grid max-h-64 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
              {spare.map((x) => (
                <li key={x.id}>
                  <button
                    onClick={() => {
                      setItem(x.id);
                      setQty(1);
                    }}
                    aria-pressed={item === x.id}
                    className={cn('relative flex w-full flex-col items-center gap-1 rounded-control p-2 text-center text-xs font-bold transition', item === x.id ? 'bg-mint ring-2 ring-[var(--sl-outline)] shadow-[0_0_0_6px_var(--sl-honey)]' : 'bg-bg2 hover:bg-ink/[0.06]')}
                  >
                    {wish.includes(x.id) && <Heart size={14} className="absolute right-1.5 top-1.5 fill-[#e5577f] text-[#e5577f]" aria-label="On their wishlist" />}
                    <ItemThumb itemId={x.id} size={52} />
                    <span className="line-clamp-2 leading-tight">{CATALOG_BY_ID[x.id]?.name}</span>
                    <span className="text-muted">×{x.n}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {tab === 'item' && item && (
            <label className="flex items-center gap-2 text-sm font-bold">
              <Package size={16} /> How many
              <Input type="number" min={1} max={Math.min(5, spare.find((s) => s.id === item)?.n ?? 1)} value={qty} onChange={(e) => setQty(Math.max(1, Math.round(Number(e.target.value))))} className="w-20 py-1.5" />
            </label>
          )}
          <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={80} placeholder="A short note (optional)" aria-label="Note" />
          {(issue || err) && <Notice tone="danger">{err ?? issue}</Notice>}
          <Button onClick={send} disabled={busy || !!issue || (tab === 'item' && !item)}>
            <Gift size={16} /> Send gift
          </Button>
          <p className="text-xs text-muted">Study Points are just for fun in StudyLand. They can’t be bought, sold or cashed out.</p>
        </div>
      )}
    </Modal>
  );
}
