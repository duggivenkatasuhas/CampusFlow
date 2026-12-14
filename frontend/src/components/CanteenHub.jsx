import React from 'react';
import { UtensilsCrossed, GitBranch } from 'lucide-react';

export default function CanteenHub() {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400">
            <UtensilsCrossed className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Central Canteen Pre-Order</h2>
            <p className="text-xs text-slate-400">
              Skip lunch-peak queues with live prep-time tracking and counter pickup tokens
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-300">
          <GitBranch className="h-3.5 w-3.5" /> Sanal · feat/sanal-ops
        </span>
      </div>

      <div className="mt-5 rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-6 text-sm text-slate-300">
        Module scaffold mounted cleanly at <code className="text-violet-300">/api/canteen</code>.
        Seeded with 5 menu items (<code className="text-violet-300">FD-01</code> to{' '}
        <code className="text-violet-300">FD-05</code>).
      </div>
    </div>
  );
}
