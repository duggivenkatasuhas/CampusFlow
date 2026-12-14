import React from 'react';
import { Printer, GitBranch } from 'lucide-react';

export default function PrintHub() {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
            <Printer className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Print & Photocopy Hub</h2>
            <p className="text-xs text-slate-400">
              PDF upload, page-count estimation, duplex/color options, and kiosk token dispatch
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-300">
          <GitBranch className="h-3.5 w-3.5" /> Arun · feat/arun-commerce
        </span>
      </div>

      <div className="mt-5 rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-6 text-sm text-slate-300">
        Module scaffold mounted cleanly at <code className="text-cyan-300">/api/print</code>. Ready
        for <code className="text-cyan-300">multer</code> +{' '}
        <code className="text-cyan-300">pdf-parse</code> upload &amp; token creation logic.
      </div>
    </div>
  );
}
