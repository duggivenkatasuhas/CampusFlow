import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Ticket, Clock, KeyRound, CheckCircle2, Timer, AlertCircle } from 'lucide-react';

const STATUS_STYLES = {
  READY: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  IN_PROGRESS: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
  HELD: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  QUEUED: 'bg-violet-500/15 text-violet-300 border-violet-500/40',
  EXPIRED: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  COMPLETED: 'bg-slate-700/40 text-slate-300 border-slate-600/40',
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

export default function TokenWallet({ tokens = [], loading }) {
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <aside className="flex h-full flex-col rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-400">
            <Ticket className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">Universal Token Wallet</h2>
            <p className="text-[11px] text-slate-400">QR Pass · 4-Digit Backup PIN</p>
          </div>
        </div>
        <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-cyan-300">
          {tokens.length}
        </span>
      </div>

      <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
        {loading && tokens.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-center text-xs text-slate-400">
            Syncing digital tokens...
          </div>
        ) : tokens.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 p-6 text-center text-xs text-slate-400">
            No active tokens yet. Place a print, stationery, canteen, or library hold to receive a
            live QR pass.
          </div>
        ) : (
          tokens.map((token) => {
            const statusClass = STATUS_STYLES[token.status] || STATUS_STYLES.QUEUED;
            const countdown = formatCountdown(token.hold_expires_at, nowMs);
            const qrPayload = JSON.stringify({
              id: token.id,
              pin: token.pin,
              zone: token.zone_id,
              module: token.module,
            });

            return (
              <div
                key={token.id}
                className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 transition-colors hover:border-slate-700"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-cyan-300">{token.id}</span>
                      <span className="text-[10px] text-slate-500">•</span>
                      <span className="text-[11px] font-medium text-slate-400">
                        {token.zone_name || token.zone_id}
                      </span>
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-white">{token.title}</h3>
                    {token.subtitle && (
                      <p className="mt-0.5 text-xs text-slate-400">{token.subtitle}</p>
                    )}
                  </div>

                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide ${statusClass}`}
                  >
                    {token.status.replace('_', ' ')}
                  </span>
                </div>

                {/* QR Code + 4-Digit PIN */}
                <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-900/70 p-2.5">
                  <div className="rounded-lg bg-white p-1.5">
                    <QRCodeSVG value={qrPayload} size={64} level="M" />
                  </div>

                  <div className="flex-1 text-right">
                    <div className="flex items-center justify-end gap-1 text-[10px] uppercase tracking-wider text-slate-400">
                      <KeyRound className="h-3 w-3 text-amber-400" />
                      Backup PIN
                    </div>
                    <div className="mt-0.5 font-mono text-2xl font-extrabold tracking-widest text-white">
                      {token.pin}
                    </div>
                    {token.status === 'READY' && (
                      <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" /> Ready for pickup
                      </div>
                    )}
                    {token.status === 'IN_PROGRESS' && (
                      <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-cyan-400">
                        <Clock className="h-3 w-3" /> Preparing now
                      </div>
                    )}
                  </div>
                </div>

                {/* Live Hold Countdown Timer */}
                {countdown && (
                  <div
                    className={`mt-2.5 flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs ${
                      countdown.expired
                        ? 'bg-rose-500/10 text-rose-300'
                        : 'bg-amber-500/10 text-amber-300'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 font-medium">
                      {countdown.expired ? (
                        <AlertCircle className="h-3.5 w-3.5" />
                      ) : (
                        <Timer className="h-3.5 w-3.5" />
                      )}
                      {countdown.expired ? 'Hold expired' : 'Seat hold expires in'}
                    </span>
                    <span className="font-mono font-bold">{countdown.formatted}</span>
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
