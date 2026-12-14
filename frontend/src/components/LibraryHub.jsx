import React from 'react';
import { BookOpen, GitBranch } from 'lucide-react';

export default function LibraryHub() {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">3-Library Seat Reservation</h2>
            <p className="text-xs text-slate-400">
              Live seat grid across LIB_1, LIB_2, and LIB_3 with auto-expiring 15-minute holds
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-300">
          <GitBranch className="h-3.5 w-3.5" /> Sanal · feat/sanal-ops
        </span>
      </div>

      <div className="mt-5 rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-6 text-sm text-slate-300">
        Module scaffold mounted cleanly at <code className="text-violet-300">/api/library</code>.
        40 seats seeded across 3 libraries with automatic hold expiration via{' '}
        <code className="text-violet-300">releaseExpiredSeatHolds()</code>.
      </div>
    </div>
  );
}
