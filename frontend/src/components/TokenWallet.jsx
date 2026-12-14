import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Ticket,
  Clock,
  KeyRound,
  CheckCircle2,
  Timer,
  AlertCircle,
  WifiOff,
  Copy,
  Check,
} from 'lucide-react';

const CACHE_KEY = 'campusflow_cached_tokens_v1';

const STATUS_STYLES = {
  READY: 'bg-quickstart-soft text-on-quickstart-soft border-quickstart/30',
  IN_PROGRESS: 'bg-signal-sky-soft text-on-signal-sky-soft border-signal-sky/40',
  HELD: 'bg-pacebeam-soft text-on-pacebeam-soft border-pacebeam/40',
  QUEUED: 'bg-switchback-soft text-on-switchback-soft border-switchback/40',
  EXPIRED: 'bg-warm-coral-soft text-on-warm-coral-soft border-warm-coral/30',
  COMPLETED: 'bg-surface-subtle text-on-surface-muted border-outline',
};

function formatCountdown(expiresAtISO, nowMs) {
  if (!expiresAtISO) return null;
  const diffSec = Math.max(0, Math.floor((new Date(expiresAtISO).getTime() - nowMs) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return {
    expired: diffSec === 0,
    formatted: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
  };
}

function readCachedTokens() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.tokens) ? parsed.tokens : [];
  } catch {
    return [];
  }
}

export default function TokenWallet({ tokens = [], loading, isOffline = false }) {
  const [nowMs, setNowMs] = useState(Date.now());
  const [cachedTokens, setCachedTokens] = useState(() => readCachedTokens());
  const [copiedTokenId, setCopiedTokenId] = useState(null);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Persist live tokens to localStorage whenever online and tokens arrive
  useEffect(() => {
    if (!isOffline && Array.isArray(tokens) && tokens.length > 0) {
      setCachedTokens(tokens);
      try {
        localStorage.setItem(
          CACHE_KEY,
          JSON.stringify({ savedAt: new Date().toISOString(), tokens })
        );
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [tokens, isOffline]);

  const usingCache = isOffline || (loading && tokens.length === 0 && cachedTokens.length > 0);
  const displayTokens = !isOffline && tokens.length > 0 ? tokens : cachedTokens;

  const handleCopyPin = async (tokenId, pin) => {
    try {
      await navigator.clipboard.writeText(String(pin));
      setCopiedTokenId(tokenId);
      setTimeout(() => {
        setCopiedTokenId((prev) => (prev === tokenId ? null : prev));
      }, 1800);
    } catch {
      setCopiedTokenId(tokenId);
      setTimeout(() => setCopiedTokenId(null), 1800);
    }
  };

  return (
    <aside
      aria-labelledby="wallet-title"
      className="flex flex-col gap-4 rounded-2xl border border-outline bg-surface p-5 shadow-[0_2px_12px_rgba(14,34,14,0.04)]"
    >
      <div className="flex items-center justify-between gap-2 border-b border-outline pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-nightline text-quickstart">
            <Ticket className="h-4 w-4" />
          </div>
          <div>
            <h2 id="wallet-title" className="font-headline text-[17px] font-semibold text-on-surface">
              Universal Token Wallet
            </h2>
            <p className="text-xs font-medium text-on-surface-muted">
              Tap PIN to copy • Works offline
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {usingCache && (
            <span
              title="Showing cached QR passes from localStorage"
              className="inline-flex items-center gap-1 rounded-full bg-pacebeam-soft px-2.5 py-1 text-[11px] font-semibold text-on-pacebeam-soft"
            >
              <WifiOff className="h-3 w-3" />
              Offline Cached
            </span>
          )}
          <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-nightline px-2.5 font-mono text-xs font-bold tabular-nums text-on-nightline">
            {displayTokens.length}
          </span>
        </div>
      </div>

      <div className="flex max-h-[680px] flex-col gap-3 overflow-y-auto pr-0.5">
        {loading && displayTokens.length === 0 ? (
          <div className="rounded-xl border border-outline bg-surface-subtle p-5 text-center text-xs font-medium text-on-surface-muted">
            Syncing digital passes...
          </div>
        ) : displayTokens.length === 0 ? (
          <div className="rounded-xl border border-dashed border-outline bg-surface-subtle p-6 text-center text-xs text-on-surface-muted">
            No active tokens yet. Place a print, stationery, canteen, or library hold to receive a
            live QR pass.
          </div>
        ) : (
          displayTokens.map((token) => {
            const statusClass = STATUS_STYLES[token.status] || STATUS_STYLES.QUEUED;
            const countdown = formatCountdown(token.hold_expires_at, nowMs);
            const isCopied = copiedTokenId === token.id;
            const qrPayload = JSON.stringify({
              id: token.id,
              pin: token.pin,
              zone: token.zone_id,
              module: token.module,
            });

            return (
              <div
                key={token.id}
                className="rounded-xl border border-outline bg-surface-subtle p-3.5 transition-all duration-150 hover:-translate-y-0.5 hover:border-on-surface-muted/40 hover:shadow-sm"
              >
                {/* Top Meta Row */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-nightline">
                        {token.id}
                      </span>
                      <span className="text-[10px] text-on-surface-muted">•</span>
                      <span className="truncate text-[11px] font-semibold text-on-surface-muted">
                        {token.zone_name || token.zone_id}
                      </span>
                    </div>
                    <h3 className="mt-1 truncate font-headline text-sm font-semibold text-on-surface">
                      {token.title}
                    </h3>
                    {token.subtitle && (
                      <p className="mt-0.5 truncate text-xs text-on-surface-muted">
                        {token.subtitle}
                      </p>
                    )}
                  </div>

                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wide ${statusClass}`}
                  >
                    {token.status.replace('_', ' ')}
                  </span>
                </div>

                {/* White Pass Strip: QRCodeSVG + Copyable 4-digit PIN */}
                <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-outline bg-surface p-2.5">
                  <div className="rounded-lg border border-outline/70 bg-white p-1.5">
                    <QRCodeSVG
                      value={qrPayload}
                      size={62}
                      level="M"
                      fgColor="#0E220E"
                      bgColor="#FFFFFF"
                    />
                  </div>

                  <div className="flex-1 text-right">
                    <div className="flex items-center justify-end gap-1 text-[10px] font-semibold uppercase tracking-wider text-on-surface-muted">
                      <KeyRound className="h-3 w-3 text-switchback" />
                      Backup PIN
                    </div>
                    <div className="mt-0.5 font-mono text-[22px] font-bold leading-7 tracking-[1.5px] tabular-nums text-nightline">
                      {token.pin}
                    </div>

                    <div className="mt-1.5 flex items-center justify-end gap-2">
                      {token.status === 'READY' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-on-quickstart-soft">
                          <CheckCircle2 className="h-3 w-3 text-quickstart" /> Ready
                        </span>
                      )}
                      {token.status === 'IN_PROGRESS' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-on-signal-sky-soft">
                          <Clock className="h-3 w-3 text-signal-sky" /> Preparing
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => handleCopyPin(token.id, token.pin)}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors duration-150 ${
                          isCopied
                            ? 'border-quickstart bg-quickstart-soft text-on-quickstart-soft'
                            : 'border-outline bg-surface-subtle text-on-surface hover:bg-pacebeam-soft'
                        }`}
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3 w-3 text-quickstart" /> Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> Copy PIN
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live Hold Countdown Timer */}
                {countdown && (
                  <div
                    className={`mt-2.5 flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                      countdown.expired
                        ? 'bg-warm-coral-soft text-on-warm-coral-soft'
                        : 'bg-pacebeam-soft text-on-pacebeam-soft'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      {countdown.expired ? (
                        <AlertCircle className="h-3.5 w-3.5" />
                      ) : (
                        <Timer className="h-3.5 w-3.5" />
                      )}
                      {countdown.expired ? 'Hold expired' : 'Seat hold expires in'}
                    </span>
                    <span className="font-mono font-bold tabular-nums">{countdown.formatted}</span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
