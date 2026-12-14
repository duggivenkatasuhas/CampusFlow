import React, { useEffect, useState } from 'react';
import { Terminal, KeyRound, AlertTriangle, ArrowRight, ShieldCheck, ShieldAlert } from 'lucide-react';

export default function OperatorConsole() {
  const [data, setData] = useState({ tokens: [], stats: {}, alerts: [], logs: [] });
  const [filter, setFilter] = useState('ALL');
  const [pinInput, setPinInput] = useState('');
  const [toast, setToast] = useState(null);

  const loadDashboard = async () => {
    try {
      const res = await fetch('/api/operator/dashboard');
      const json = await res.json();
      setData(json);
    } catch { }
  };

  useEffect(() => {
    loadDashboard();
    const id = setInterval(loadDashboard, 4000);
    return () => clearInterval(id);
  }, []);

  const advanceToken = async (tokenId) => {
    const res = await fetch('/api/operator/advance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tokenId }),
    });
    const json = await res.json();
    if (res.ok) {
      setToast(
        json.privacyNote
          ? `${tokenId} → ${json.status} · ${json.privacyNote}`
          : `${tokenId} advanced to ${json.status}`
      );
      loadDashboard();
    }
  };

  const verifyPin = async (e) => {
    e.preventDefault();
    if (!pinInput.trim()) return;
    const res = await fetch('/api/operator/verify-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: pinInput }),
    });
    const json = await res.json();
    if (res.ok) {
      const baseMsg = `Verified PIN & closed ${json.verifiedToken.id} (${json.verifiedToken.title})`;
      setToast(json.privacyNote ? `${baseMsg} · ${json.privacyNote}` : baseMsg);
      setPinInput('');
      loadDashboard();
    } else {
      setToast(`Error: ${json.error}`);
    }
  };

  const visibleTokens = filter === 'ALL' ? data.tokens : data.tokens.filter((t) => t.module === filter);

  return (
    <div className="flex flex-col gap-5">
      {toast && (
        <div className="flex items-center justify-between rounded-2xl bg-nightline px-4 py-3 text-xs font-semibold text-on-nightline">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="ml-4 text-quickstart underline">
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-outline bg-surface p-4">
          <div className="text-[11px] font-semibold uppercase text-on-surface-muted">Active Tokens</div>
          <div className="mt-1 font-headline text-2xl font-bold text-on-surface">{data.stats.activeCount ?? 0}</div>
        </div>
        <div className="rounded-2xl border border-outline bg-surface p-4">
          <div className="text-[11px] font-semibold uppercase text-on-surface-muted">Fulfilled Today</div>
          <div className="mt-1 font-headline text-2xl font-bold text-on-surface">{data.stats.completedCount ?? 0}</div>
        </div>
        <div className="rounded-2xl border border-outline bg-surface p-4">
          <div className="text-[11px] font-semibold uppercase text-on-surface-muted">Avg Turnaround</div>
          <div className="mt-1 font-headline text-2xl font-bold text-on-surface">{data.stats.avgWaitMins ?? 4}m</div>
        </div>
        <div className="rounded-2xl border border-outline bg-surface p-4">
          <div className="text-[11px] font-semibold uppercase text-on-surface-muted">Live Zones</div>
          <div className="mt-1 font-headline text-2xl font-bold text-on-surface">{data.stats.zonesMonitored ?? 6}</div>
        </div>
      </div>

      {/* Zero-Hardware 4-Digit PIN Handover */}
      <form
        onSubmit={verifyPin}
        className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-outline bg-surface p-5"
      >
        <div className="min-w-[220px] flex-1">
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-on-surface">
            <KeyRound className="h-3.5 w-3.5 text-quickstart" /> Zero-Hardware 4-Digit PIN Handover
          </label>
          <input
            type="text"
            maxLength={4}
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="Enter student 4-digit PIN (e.g. 4829)"
            className="w-full rounded-xl border border-outline bg-surface-subtle px-3.5 py-2 font-mono text-sm text-on-surface"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-full bg-nightline px-5 py-2.5 text-xs font-semibold text-on-nightline hover:opacity-90"
        >
          <ShieldCheck className="h-4 w-4 text-quickstart" /> Verify & Close Token
        </button>
      </form>

      {/* Bottleneck & Diversion Alerts */}
      <div className="rounded-2xl border border-outline bg-surface p-5">
        <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-on-surface-muted">
          <AlertTriangle className="h-3.5 w-3.5" /> Live Bottleneck & Diversion Recommendations
        </div>
        <div className="space-y-2">
          {data.alerts.map((a, idx) => (
            <div
              key={idx}
              className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-medium ${a.severity === 'HIGH'
                ? 'border-warm-coral/40 bg-warm-coral-soft text-on-warm-coral-soft'
                : a.severity === 'MEDIUM'
                  ? 'border-pacebeam/40 bg-pacebeam-soft text-on-pacebeam-soft'
                  : 'border-quickstart/30 bg-quickstart-soft text-on-quickstart-soft'
                }`}
            >
              <span>
                <strong>{a.zone}:</strong> {a.message}
              </span>
              <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-bold text-on-surface">
                {a.severity}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Unified Service Queue Table */}
      <div className="overflow-x-auto rounded-2xl border border-outline bg-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-quickstart" />
            <h2 className="font-headline text-base font-semibold text-on-surface">Unified Multi-Service Token Queue</h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['ALL', 'LIBRARY', 'CANTEEN', 'PRINT', 'STATIONERY'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold ${filter === tab
                  ? 'bg-nightline text-on-nightline'
                  : 'border border-outline bg-surface-subtle text-on-surface-muted'
                  }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-outline text-[11px] uppercase text-on-surface-muted">
              <th className="py-2 pr-3">Token</th>
              <th className="py-2 pr-3">Module</th>
              <th className="py-2 pr-3">Details</th>
              <th className="py-2 pr-3">PIN</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {visibleTokens.map((t) => {
              const done = ['COLLECTED', 'EXPIRED'].includes(t.status);
              return (
                <tr key={t.id} className="border-b border-outline/60 last:border-0">
                  <td className="py-2.5 pr-3 font-mono font-bold text-on-surface">{t.id}</td>
                  <td className="py-2.5 pr-3 font-semibold text-on-surface-muted">{t.module}</td>
                  <td className="py-2.5 pr-3 text-on-surface">{t.title}</td>
                  <td className="py-2.5 pr-3 font-mono font-bold text-on-surface">{t.pin}</td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${done
                        ? 'bg-surface-subtle text-on-surface-muted'
                        : 'bg-pacebeam-soft text-on-pacebeam-soft'
                        }`}
                    >
                      {t.status}
                    </span>
                  </td>
                  <td className="py-2.5 text-right">
                    {!done && (
                      <button
                        type="button"
                        onClick={() => advanceToken(t.id)}
                        className="inline-flex items-center gap-1 rounded-full bg-nightline px-3 py-1 text-[11px] font-semibold text-on-nightline hover:opacity-90"
                      >
                        Advance <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Live Privacy & Audit Feed */}
      <div className="rounded-2xl border border-outline bg-surface p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-on-surface-muted">
            <ShieldAlert className="h-3.5 w-3.5 text-quickstart" /> Live Privacy & Audit Feed
          </div>
          <span className="rounded-full bg-quickstart-soft px-2.5 py-0.5 text-[10px] font-bold text-on-quickstart-soft">
            Zero-Retention Active
          </span>
        </div>

        <div className="space-y-2">
          {(data.logs || []).slice(0, 8).map((log) => {
            const isPurge = log.action === 'DOCUMENT_AUTO_PURGED' || log.action === 'DOCUMENT_PURGED';
            return (
              <div
                key={log.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs ${isPurge
                  ? 'border-quickstart/40 bg-quickstart-soft text-on-quickstart-soft font-semibold'
                  : 'border-outline bg-surface-subtle text-on-surface'
                  }`}
              >
                <div className="flex items-center gap-2">
                  <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] font-bold text-on-surface">
                    {log.action}
                  </span>
                  <span>{log.details}</span>
                </div>
                <span className="font-mono text-[10px] opacity-75">
                  {new Date(log.created_at).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}