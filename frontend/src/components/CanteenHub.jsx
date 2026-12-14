import React, { useEffect, useState } from 'react';
import { UtensilsCrossed, Flame, ShoppingBag, CheckCircle2, Plus, Minus } from 'lucide-react';

const LEVEL_STYLES = {
  GREEN: 'border-quickstart/40 bg-quickstart-soft text-on-quickstart-soft',
  YELLOW: 'border-pacebeam/50 bg-pacebeam-soft text-on-pacebeam-soft',
  ORANGE: 'border-pacebeam bg-pacebeam-soft text-on-pacebeam-soft',
  RED: 'border-warm-coral/50 bg-warm-coral-soft text-on-warm-coral-soft',
};

export default function CanteenHub() {
  const [menu, setMenu] = useState([]);
  const [congestion, setCongestion] = useState(null);
  const [cart, setCart] = useState({});
  const [lastOrder, setLastOrder] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchState = async () => {
    try {
      const res = await fetch('/api/canteen/state');
      const data = await res.json();
      setMenu(data.menu || []);
      setCongestion(data.congestion || null);
    } catch { }
  };

  useEffect(() => {
    fetchState();
    const id = setInterval(fetchState, 4000);
    return () => clearInterval(id);
  }, []);

  const updateQty = (id, delta) => {
    setCart((prev) => {
      const next = (prev[id] || 0) + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
  };

  const cartItems = Object.entries(cart)
    .map(([id, qty]) => {
      const item = menu.find((m) => m.id === id);
      return item ? { ...item, qty } : null;
    })
    .filter(Boolean);

  const totalAmount = cartItems.reduce((sum, i) => sum + i.price * i.qty, 0);

  const placeOrder = async () => {
    if (!cartItems.length) return;
    setLoading(true);
    try {
      const res = await fetch('/api/canteen/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: cartItems.map((i) => ({ id: i.id, qty: i.qty })) }),
      });
      const data = await res.json();
      if (res.ok) {
        setLastOrder(data.order);
        setCart({});
        fetchState();
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Live Congestion Telemetry Banner */}
      {congestion && (
        <div className={`rounded-2xl border p-5 ${LEVEL_STYLES[congestion.level] || LEVEL_STYLES.YELLOW}`}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wide">
                <Flame className="h-4 w-4" />
                <span>
                  {congestion.level} RUSH · {congestion.score}% LOAD
                </span>
                <span className="opacity-75">({congestion.confidence})</span>
              </div>
              <h1 className="mt-1 font-headline text-lg font-bold">{congestion.advisory}</h1>
            </div>

            <div className="grid grid-cols-3 gap-3 rounded-xl border border-outline bg-surface p-3 text-center text-on-surface">
              <div>
                <div className="text-[11px] text-on-surface-muted">Free Seats</div>
                <div className="font-headline text-lg font-bold tabular-nums">{congestion.availableSeats}</div>
              </div>
              <div>
                <div className="text-[11px] text-on-surface-muted">Kitchen Queue</div>
                <div className="font-headline text-lg font-bold tabular-nums">{congestion.activeOrders}</div>
              </div>
              <div>
                <div className="text-[11px] text-on-surface-muted">Est. Wait</div>
                <div className="font-headline text-lg font-bold tabular-nums">~{congestion.estWaitMins}m</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmed Order Card */}
      {lastOrder && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-nightline p-5 text-on-nightline">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-quickstart">
              <CheckCircle2 className="h-4 w-4" /> Prepaid Order Confirmed
            </div>
            <div className="mt-1 font-headline text-lg font-bold">
              Token {lastOrder.tokenId} · Pickup PIN{' '}
              <span className="rounded bg-quickstart px-2 py-0.5 font-mono text-nightline">{lastOrder.pin}</span>
            </div>
            <div className="mt-0.5 text-xs opacity-80">{lastOrder.items.join(', ')}</div>
          </div>
          <div className="text-right">
            <div className="font-headline text-2xl font-bold">₹{lastOrder.total}</div>
            <div className="text-xs opacity-75">Ready in ~{lastOrder.estPrepMins} mins</div>
          </div>
        </div>
      )}

      {/* Menu Grid + Pre-Order Cart */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-2">
          {menu.map((item) => {
            const qty = cart[item.id] || 0;
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-outline bg-surface p-4 shadow-[0_2px_12px_rgba(14,34,14,0.04)]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-[11px] font-semibold text-on-surface-muted">
                      {item.category}
                    </span>
                    <span className="text-[11px] text-on-surface-muted">~{item.prep_mins}m prep</span>
                  </div>
                  <h3 className="mt-2 font-headline text-base font-semibold text-on-surface">{item.name}</h3>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-outline pt-3">
                  <span className="font-headline text-lg font-bold text-on-surface">₹{item.price}</span>
                  {qty === 0 ? (
                    <button
                      type="button"
                      onClick={() => updateQty(item.id, 1)}
                      className="rounded-full bg-nightline px-3.5 py-1.5 text-xs font-semibold text-on-nightline hover:opacity-90"
                    >
                      + Add
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-2 rounded-full border border-outline bg-surface-subtle px-2 py-1">
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, -1)}
                        className="flex h-6 w-6 items-center justify-center rounded-full bg-surface text-on-surface"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-4 text-center font-mono text-xs font-bold">{qty}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, 1)}
                        className="flex h-6 w-6 items-center justify-center rounded-full bg-nightline text-on-nightline"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="h-fit rounded-2xl border border-outline bg-surface p-5 shadow-[0_2px_12px_rgba(14,34,14,0.04)]">
          <div className="flex items-center gap-2 border-b border-outline pb-3">
            <ShoppingBag className="h-4 w-4 text-quickstart" />
            <h2 className="font-headline text-base font-semibold text-on-surface">Express Pickup Cart</h2>
          </div>

          {cartItems.length === 0 ? (
            <div className="py-10 text-center">
              <UtensilsCrossed className="mx-auto h-7 w-7 text-on-surface-muted opacity-40" />
              <p className="mt-2 text-xs text-on-surface-muted">Add items to skip the canteen counter queue.</p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {cartItems.map((item) => (
                <div key={item.id} className="flex items-center justify-between text-xs">
                  <div>
                    <span className="font-semibold text-on-surface">{item.name}</span>
                    <span className="ml-1.5 text-on-surface-muted">×{item.qty}</span>
                  </div>
                  <span className="font-bold text-on-surface">₹{item.price * item.qty}</span>
                </div>
              ))}
              <div className="flex items-center justify-between border-t border-outline pt-3 font-headline text-base font-bold text-on-surface">
                <span>Total</span>
                <span>₹{totalAmount}</span>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={placeOrder}
                className="w-full rounded-full bg-nightline py-2.5 text-xs font-semibold text-on-nightline hover:opacity-90"
              >
                {loading ? 'Generating Token...' : 'Pay & Generate Pickup Token'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}