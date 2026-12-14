import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShoppingBag,
  Package,
  Plus,
  Minus,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Sparkles,
  AlertCircle,
  ShoppingCart,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

export default function StationeryStore() {
  const [items, setItems] = useState([]);
  const [bundles, setBundles] = useState([]);
  const [cart, setCart] = useState({}); // { [itemId]: quantity }
  const [loading, setLoading] = useState(true);
  const [checkingOut, setCheckingOut] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState(null);

  const fetchCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/stationery/items');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setItems(data.items || []);
      setBundles(data.bundles || []);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const itemsById = useMemo(
    () => Object.fromEntries(items.map((item) => [item.id, item])),
    [items]
  );

  const adjustQty = (itemId, delta) => {
    const item = itemsById[itemId];
    if (!item) return;

    setCart((prev) => {
      const current = prev[itemId] || 0;
      const next = Math.max(0, Math.min(item.stock, current + delta));
      if (next === 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: next };
    });
  };

  const addBundle = (bundle) => {
    if (!bundle.available) return;
    setCart((prev) => {
      const next = { ...prev };
      for (const id of bundle.itemIds) {
        const item = itemsById[id];
        if (!item) continue;
        const current = next[id] || 0;
        if (current < item.stock) {
          next[id] = current + 1;
        }
      }
      return next;
    });
    setReceipt(null);
  };

  const cartEntries = useMemo(() => {
    return Object.entries(cart)
      .map(([id, quantity]) => {
        const item = itemsById[id];
        if (!item || quantity <= 0) return null;
        return {
          ...item,
          quantity,
          lineTotal: item.price * quantity,
        };
      })
      .filter(Boolean);
  }, [cart, itemsById]);

  const cartTotal = useMemo(
    () => cartEntries.reduce((sum, entry) => sum + entry.lineTotal, 0),
    [cartEntries]
  );

  const cartCount = useMemo(
    () => cartEntries.reduce((sum, entry) => sum + entry.quantity, 0),
    [cartEntries]
  );

  const handleCheckout = async () => {
    if (cartEntries.length === 0) return;
    setCheckingOut(true);
    setError(null);

    try {
      const res = await fetch('/api/stationery/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentConfirmed: true,
          items: cartEntries.map((entry) => ({
            id: entry.id,
            quantity: entry.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Checkout failed');

      setReceipt(data);
      setCart({});
      await fetchCatalog();
    } catch (err) {
      setError(err.message);
      await fetchCatalog();
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header & Smart Campus Bundles */}
      <div className="rounded-2xl border border-outline bg-surface p-5 shadow-[0_2px_12px_rgba(14,34,14,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-nightline text-pacebeam">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-headline text-lg font-semibold text-on-surface">
                Campus Stationery Store
              </h2>
              <p className="text-xs font-medium text-on-surface-muted">
                Pre-order academic essentials with live atomic inventory &amp; instant pickup PINs
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-pacebeam-soft px-3 py-1 text-xs font-semibold text-on-pacebeam-soft">
            <Package className="h-3.5 w-3.5" /> Counter Pickup · Ready Instantly
          </span>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-warm-coral/30 bg-warm-coral-soft px-3.5 py-2.5 text-xs font-semibold text-on-warm-coral-soft">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Smart Bundles */}
        {bundles.length > 0 && (
          <div className="mt-4">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface-muted">
              <Sparkles className="h-3.5 w-3.5 text-quickstart" />
              <span>Smart Campus Bundles</span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {bundles.map((bundle) => (
                <div
                  key={bundle.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-outline bg-surface-subtle p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-headline text-sm font-semibold text-on-surface">
                        {bundle.name}
                      </span>
                      <span className="rounded-full bg-quickstart-soft px-2.5 py-0.5 text-[10px] font-bold text-on-quickstart-soft">
                        {bundle.badge}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-on-surface-muted">{bundle.description}</p>
                  </div>

                  <div className="flex items-center justify-between border-t border-outline pt-3">
                    <span className="font-mono text-sm font-bold text-on-surface">
                      ₹{Number(bundle.totalPrice).toFixed(0)}
                    </span>
                    <button
                      type="button"
                      disabled={!bundle.available}
                      onClick={() => addBundle(bundle)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-nightline px-3.5 py-1.5 text-xs font-semibold text-on-nightline transition-opacity hover:opacity-90 disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {bundle.available ? 'Add Bundle' : 'Out of Stock'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Receipt Card (after prepaid checkout) */}
      {receipt && (
        <div className="rounded-2xl border border-quickstart/40 bg-surface p-5 shadow-[0_2px_12px_rgba(14,34,14,0.05)]">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="rounded-xl border border-outline bg-white p-2.5">
                <QRCodeSVG
                  value={JSON.stringify({
                    tokenId: receipt.token.id,
                    pin: receipt.token.pin,
                    zone: 'STATIONERY',
                  })}
                  size={88}
                />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-base font-bold text-on-surface">
                    {receipt.token.id}
                  </span>
                  <span className="rounded-full bg-quickstart-soft px-2.5 py-0.5 text-[11px] font-bold text-on-quickstart-soft">
                    {receipt.token.status}
                  </span>
                </div>
                <div className="mt-1 text-sm font-semibold text-on-surface">
                  {receipt.token.title}
                </div>
                <div className="mt-0.5 text-xs text-on-surface-muted">{receipt.token.subtitle}</div>
                <div className="mt-2 inline-flex items-center gap-2 rounded-lg bg-nightline px-3 py-1 text-xs font-semibold text-on-nightline">
                  <span>Counter Pickup PIN:</span>
                  <span className="font-mono text-sm font-bold tracking-widest text-pacebeam">
                    {receipt.token.pin}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-start gap-1 text-xs text-on-surface-muted sm:items-end">
              <div className="inline-flex items-center gap-1.5 font-semibold text-on-quickstart-soft">
                <CheckCircle2 className="h-4 w-4 text-quickstart" />
                Stock Reserved &amp; Prepaid
              </div>
              <span className="font-mono text-sm font-bold text-on-surface">
                ₹{Number(receipt.totalAmount).toFixed(2)} Paid
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Catalog + Cart Split */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Catalog Items */}
        <div className="rounded-2xl border border-outline bg-surface p-5 shadow-[0_2px_12px_rgba(14,34,14,0.04)] lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-headline text-sm font-semibold text-on-surface">
              Catalog ({items.length} items)
            </h3>
            <span className="text-[11px] font-medium text-on-surface-muted">
              Low stock threshold: ≤ 30
            </span>
          </div>

          {loading ? (
            <p className="py-8 text-center text-xs text-on-surface-muted">Loading catalog...</p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {items.map((item) => {
                const qty = cart[item.id] || 0;
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline bg-surface-subtle p-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-on-surface-muted">
                          {item.id}
                        </span>
                        <span className="font-headline text-sm font-semibold text-on-surface">
                          {item.name}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-on-surface-muted">
                          {item.category}
                        </span>
                        <span className="font-mono font-bold text-on-surface">
                          ₹{Number(item.price).toFixed(0)}
                        </span>

                        {item.isOutOfStock ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-warm-coral-soft px-2 py-0.5 text-[10px] font-bold text-on-warm-coral-soft">
                            Out of Stock
                          </span>
                        ) : item.isLowStock ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-switchback-soft px-2 py-0.5 text-[10px] font-bold text-on-switchback-soft">
                            <AlertTriangle className="h-3 w-3" /> Low Stock ({item.stock} left)
                          </span>
                        ) : (
                          <span className="rounded-full bg-quickstart-soft px-2 py-0.5 text-[10px] font-bold text-on-quickstart-soft">
                            {item.stock} in stock
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        disabled={qty === 0}
                        onClick={() => adjustQty(item.id, -1)}
                        aria-label={`Remove ${item.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-outline bg-surface text-on-surface transition-colors hover:bg-warm-coral-soft disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center font-mono text-sm font-bold tabular-nums">
                        {qty}
                      </span>
                      <button
                        type="button"
                        disabled={item.isOutOfStock || qty >= item.stock}
                        onClick={() => adjustQty(item.id, 1)}
                        aria-label={`Add ${item.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-nightline text-on-nightline transition-opacity hover:opacity-90 disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Cart & Prepaid Checkout */}
        <div className="flex flex-col justify-between rounded-2xl border border-outline bg-surface p-5 shadow-[0_2px_12px_rgba(14,34,14,0.04)] lg:col-span-5">
          <div>
            <div className="flex items-center justify-between border-b border-outline pb-3">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-on-surface" />
                <h3 className="font-headline text-sm font-semibold text-on-surface">
                  Order Summary
                </h3>
              </div>
              <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 font-mono text-xs font-bold text-on-surface">
                {cartCount} item{cartCount === 1 ? '' : 's'}
              </span>
            </div>

            {cartEntries.length === 0 ? (
              <div className="py-10 text-center text-xs text-on-surface-muted">
                Add items or a campus bundle to start your prepaid order.
              </div>
            ) : (
              <div className="mt-3 flex flex-col gap-2">
                {cartEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-outline bg-surface-subtle px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-on-surface">{entry.name}</div>
                      <div className="text-[11px] text-on-surface-muted">
                        {entry.quantity} × ₹{entry.price}
                      </div>
                    </div>
                    <span className="font-mono font-bold text-on-surface">
                      ₹{entry.lineTotal.toFixed(0)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 border-t border-outline pt-4">
            <div className="mb-3 flex items-center justify-between text-sm font-bold text-on-surface">
              <span>Total Prepaid</span>
              <span className="font-mono text-base">₹{cartTotal.toFixed(2)}</span>
            </div>

            <button
              type="button"
              disabled={cartEntries.length === 0 || checkingOut}
              onClick={handleCheckout}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-nightline px-4 py-2.5 text-xs font-semibold text-on-nightline transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              <Lock className="h-3.5 w-3.5 text-pacebeam" />
              {checkingOut
                ? 'Processing Prepaid Order...'
                : `Prepay ₹${cartTotal.toFixed(2)} & Get Pickup PIN`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
