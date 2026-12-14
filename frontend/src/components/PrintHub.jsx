import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Printer,
  Upload,
  FileText,
  Zap,
  Layers,
  ShieldCheck,
  Trash2,
  CheckCircle2,
  Clock,
  AlertCircle,
  Plus,
  Minus,
  Sparkles,
  Lock,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

export default function PrintHub() {
  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [sampleType, setSampleType] = useState(null); // 'express' | 'bulk' | null

  const [copies, setCopies] = useState(1);
  const [color, setColor] = useState(false);
  const [doubleSided, setDoubleSided] = useState(false);
  const [binding, setBinding] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [quote, setQuote] = useState(null);

  const [checkingOut, setCheckingOut] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [purgingId, setPurgingId] = useState(null);

  const [jobs, setJobs] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [error, setError] = useState(null);

  const fetchJobsAndLogs = useCallback(async () => {
    try {
      const res = await fetch('/api/print/jobs');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setJobs(data.jobs || []);
      setAuditLogs(data.auditLogs || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    fetchJobsAndLogs();
  }, [fetchJobsAndLogs]);

  const runAnalysis = useCallback(
    async ({ file, preset, nextSpecs }) => {
      if (!file && !preset) return;
      setAnalyzing(true);
      setError(null);

      try {
        let res;
        if (file) {
          const formData = new FormData();
          formData.append('file', file);
          formData.append('copies', String(nextSpecs.copies));
          formData.append('color', String(nextSpecs.color));
          formData.append('doubleSided', String(nextSpecs.doubleSided));
          formData.append('binding', String(nextSpecs.binding));
          res = await fetch('/api/print/analyze', {
            method: 'POST',
            body: formData,
          });
        } else {
          res = await fetch('/api/print/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              sampleType: preset,
              copies: nextSpecs.copies,
              color: nextSpecs.color,
              doubleSided: nextSpecs.doubleSided,
              binding: nextSpecs.binding,
            }),
          });
        }

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Analysis failed');
        setQuote(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setAnalyzing(false);
      }
    },
    []
  );

  const handleSelectSample = (type) => {
    setSelectedFile(null);
    setSampleType(type);
    setReceipt(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    const nextSpecs = { copies, color, doubleSided, binding };
    runAnalysis({ file: null, preset: type, nextSpecs });
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setSampleType(null);
    setReceipt(null);
    const nextSpecs = { copies, color, doubleSided, binding };
    runAnalysis({ file, preset: null, nextSpecs });
  };

  const updateSpec = (patch) => {
    const nextSpecs = {
      copies,
      color,
      doubleSided,
      binding,
      ...patch,
    };
    if ('copies' in patch) setCopies(patch.copies);
    if ('color' in patch) setColor(patch.color);
    if ('doubleSided' in patch) setDoubleSided(patch.doubleSided);
    if ('binding' in patch) setBinding(patch.binding);

    if (selectedFile || sampleType) {
      runAnalysis({ file: selectedFile, preset: sampleType, nextSpecs });
    }
  };

  const handleCheckout = async () => {
    if (!quote) return;
    setCheckingOut(true);
    setError(null);

    try {
      const res = await fetch('/api/print/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentConfirmed: true,
          filename: quote.filename,
          filePath: quote.filePath,
          pages: quote.pages,
          copies: quote.copies,
          color: quote.color,
          doubleSided: quote.doubleSided,
          binding: quote.binding,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Checkout failed');
      setReceipt({
        token: data.token,
        job: data.job,
        quote: data.quote,
      });
      await fetchJobsAndLogs();
    } catch (err) {
      setError(err.message);
    } finally {
      setCheckingOut(false);
    }
  };

  const handleCompleteAndPurge = async (tokenId) => {
    setPurgingId(tokenId);
    setError(null);
    try {
      const res = await fetch(`/api/print/${encodeURIComponent(tokenId)}/complete`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to complete and purge');

      if (receipt?.token?.id === tokenId) {
        setReceipt((prev) =>
          prev
            ? {
                ...prev,
                token: { ...prev.token, status: 'READY' },
                job: data.job || { ...prev.job, status: 'READY', purged_at: data.purgedAt },
              }
            : null
        );
      }
      await fetchJobsAndLogs();
    } catch (err) {
      setError(err.message);
    } finally {
      setPurgingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header Card */}
      <div className="rounded-2xl border border-outline bg-surface p-5 shadow-[0_2px_12px_rgba(14,34,14,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-nightline text-quickstart">
              <Printer className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-headline text-lg font-semibold text-on-surface">
                Print &amp; Photocopy Hub
              </h2>
              <p className="text-xs font-medium text-on-surface-muted">
                Smart Express/Bulk lane routing, transparent pricing &amp; auto-purge privacy
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-quickstart-soft px-3 py-1 text-xs font-semibold text-on-quickstart-soft">
            <ShieldCheck className="h-3.5 w-3.5" /> Zero-Retention Auto-Purge
          </span>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-warm-coral/30 bg-warm-coral-soft px-3.5 py-2.5 text-xs font-semibold text-on-warm-coral-soft">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Step 1: Upload or 1-Click Presets */}
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="flex flex-col gap-3 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-muted">
                1. Document Source
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectSample('express')}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    sampleType === 'express'
                      ? 'border-quickstart bg-quickstart-soft text-on-quickstart-soft'
                      : 'border-outline bg-surface-subtle text-on-surface hover:bg-quickstart-soft/50'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5 text-quickstart" />
                  Sample: 3p Lab Cover (Express)
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectSample('bulk')}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    sampleType === 'bulk'
                      ? 'border-switchback bg-switchback-soft text-on-switchback-soft'
                      : 'border-outline bg-surface-subtle text-on-surface hover:bg-switchback-soft/50'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5 text-switchback" />
                  Sample: 48p Project Report (Bulk)
                </button>
              </div>
            </div>

            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-outline bg-surface-subtle px-4 py-6 text-center transition-colors hover:border-nightline/40 hover:bg-pacebeam-soft/20">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-nightline shadow-xs">
                <Upload className="h-5 w-5" />
              </div>
              {selectedFile ? (
                <div>
                  <div className="flex items-center justify-center gap-1.5 text-sm font-semibold text-on-surface">
                    <FileText className="h-4 w-4 text-quickstart" />
                    <span>{selectedFile.name}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-on-surface-muted">
                    {(selectedFile.size / 1024).toFixed(1)} KB · Click to replace PDF
                  </p>
                </div>
              ) : (
                <div>
                  <div className="text-sm font-semibold text-on-surface">
                    Drop or click to upload PDF
                  </div>
                  <p className="mt-0.5 text-xs text-on-surface-muted">
                    Page count is extracted automatically via pdf-parse
                  </p>
                </div>
              )}
            </label>

            {/* Step 2: Print Spec Controls */}
            <div className="rounded-xl border border-outline bg-surface-subtle p-4">
              <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-on-surface-muted">
                2. Print Specifications
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {/* Copies */}
                <div className="flex items-center justify-between rounded-xl border border-outline bg-surface px-3 py-2">
                  <span className="text-xs font-semibold text-on-surface">Copies</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateSpec({ copies: Math.max(1, copies - 1) })}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-outline bg-surface-subtle text-on-surface hover:bg-outline/40"
                      aria-label="Decrease copies"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center font-mono text-sm font-bold tabular-nums">
                      {copies}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateSpec({ copies: copies + 1 })}
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-nightline text-on-nightline hover:opacity-90"
                      aria-label="Increase copies"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Color */}
                <button
                  type="button"
                  onClick={() => updateSpec({ color: !color })}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition-colors ${
                    color
                      ? 'border-signal-sky bg-signal-sky-soft text-on-signal-sky-soft'
                      : 'border-outline bg-surface text-on-surface'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold">Color Mode</div>
                    <div className="text-[11px] opacity-80">
                      {color ? 'Full Color (₹8/p)' : 'B&W Standard'}
                    </div>
                  </div>
                  <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-bold">
                    {color ? 'COLOR' : 'B&W'}
                  </span>
                </button>

                {/* Double-Sided */}
                <button
                  type="button"
                  onClick={() => updateSpec({ doubleSided: !doubleSided })}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition-colors ${
                    doubleSided
                      ? 'border-quickstart bg-quickstart-soft text-on-quickstart-soft'
                      : 'border-outline bg-surface text-on-surface'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold">Duplex Printing</div>
                    <div className="text-[11px] opacity-80">
                      {doubleSided ? 'Double-sided (₹1.5/p B&W)' : 'Single-sided (₹2/p B&W)'}
                    </div>
                  </div>
                  <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-bold">
                    {doubleSided ? 'DUPLEX' : 'SINGLE'}
                  </span>
                </button>

                {/* Spiral Binding */}
                <button
                  type="button"
                  onClick={() => updateSpec({ binding: !binding })}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition-colors ${
                    binding
                      ? 'border-pacebeam bg-pacebeam-soft text-on-pacebeam-soft'
                      : 'border-outline bg-surface text-on-surface'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold">Spiral Binding</div>
                    <div className="text-[11px] opacity-80">
                      {binding ? 'Included (+₹25)' : 'No binding'}
                    </div>
                  </div>
                  <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-bold">
                    {binding ? '+₹25' : 'NONE'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Live Quote & Prepaid Checkout */}
          <div className="flex flex-col justify-between rounded-xl border border-outline bg-surface-subtle p-4 lg:col-span-5">
            {analyzing ? (
              <div className="flex flex-1 flex-col items-center justify-center py-10 text-center text-on-surface-muted">
                <Sparkles className="h-6 w-6 animate-pulse text-quickstart" />
                <p className="mt-2 text-xs font-semibold">Analyzing PDF &amp; computing lane score...</p>
              </div>
            ) : quote ? (
              <div className="flex flex-1 flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2 border-b border-outline pb-3">
                    <div className="min-w-0">
                      <div className="truncate font-headline text-sm font-semibold text-on-surface">
                        {quote.filename}
                      </div>
                      <div className="mt-0.5 text-xs text-on-surface-muted">
                        {quote.pages} pages · {quote.copies} cop{quote.copies === 1 ? 'y' : 'ies'}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        quote.lane === 'EXPRESS'
                          ? 'bg-quickstart-soft text-on-quickstart-soft'
                          : 'bg-switchback-soft text-on-switchback-soft'
                      }`}
                    >
                      {quote.lane} LANE
                    </span>
                  </div>

                  {/* Workload Metrics */}
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg border border-outline bg-surface p-2.5">
                      <div className="text-[11px] text-on-surface-muted">Workload Score (W)</div>
                      <div className="mt-0.5 font-mono text-sm font-bold text-on-surface">
                        {quote.workloadScore}
                      </div>
                    </div>
                    <div className="rounded-lg border border-outline bg-surface p-2.5">
                      <div className="text-[11px] text-on-surface-muted">Est. Turnaround</div>
                      <div className="mt-0.5 flex items-center gap-1 font-mono text-sm font-bold text-on-surface">
                        <Clock className="h-3.5 w-3.5 text-quickstart" />~{quote.estMinutes} mins
                      </div>
                    </div>
                  </div>

                  {/* Cost Breakdown */}
                  <div className="mt-3 space-y-1.5 rounded-lg border border-outline bg-surface p-3 text-xs">
                    <div className="flex justify-between text-on-surface-muted">
                      <span>
                        Print ({quote.effectivePages}p × {quote.breakdown.rateLabel})
                      </span>
                      <span className="font-mono font-semibold text-on-surface">
                        ₹{quote.breakdown.printCost.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between text-on-surface-muted">
                      <span>Spiral Binding</span>
                      <span className="font-mono font-semibold text-on-surface">
                        ₹{quote.breakdown.bindingCost.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-outline pt-1.5 text-sm font-bold text-on-surface">
                      <span>Total Prepaid</span>
                      <span className="font-mono">₹{quote.breakdown.totalAmount.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={checkingOut}
                  onClick={handleCheckout}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-nightline px-4 py-2.5 text-xs font-semibold text-on-nightline transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  <Lock className="h-3.5 w-3.5 text-quickstart" />
                  {checkingOut
                    ? 'Confirming Prepaid Order...'
                    : `Prepay ₹${quote.breakdown.totalAmount.toFixed(2)} & Dispatch Token`}
                </button>
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center py-10 text-center text-on-surface-muted">
                <Printer className="h-7 w-7 opacity-40" />
                <p className="mt-2 text-xs font-medium">
                  Upload a PDF or pick a 1-click sample preset to preview lane routing &amp; pricing.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Active QR + PIN Receipt Card */}
      {receipt && (
        <div className="rounded-2xl border border-quickstart/40 bg-surface p-5 shadow-[0_2px_12px_rgba(14,34,14,0.05)]">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="rounded-xl border border-outline bg-white p-2.5">
                <QRCodeSVG
                  value={JSON.stringify({
                    tokenId: receipt.token.id,
                    pin: receipt.token.pin,
                    zone: 'PRINT_HUB',
                  })}
                  size={88}
                />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-base font-bold text-on-surface">
                    {receipt.token.id}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      receipt.token.status === 'READY'
                        ? 'bg-quickstart-soft text-on-quickstart-soft'
                        : 'bg-pacebeam-soft text-on-pacebeam-soft'
                    }`}
                  >
                    {receipt.token.status}
                  </span>
                </div>
                <div className="mt-1 text-sm font-semibold text-on-surface">
                  {receipt.token.title}
                </div>
                <div className="mt-0.5 text-xs text-on-surface-muted">{receipt.token.subtitle}</div>
                <div className="mt-2 inline-flex items-center gap-2 rounded-lg bg-nightline px-3 py-1 text-xs font-semibold text-on-nightline">
                  <span>Pickup PIN:</span>
                  <span className="font-mono text-sm font-bold tracking-widest text-quickstart">
                    {receipt.token.pin}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-stretch gap-2 sm:items-end">
              {receipt.token.status !== 'READY' ? (
                <button
                  type="button"
                  disabled={purgingId === receipt.token.id}
                  onClick={() => handleCompleteAndPurge(receipt.token.id)}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-quickstart px-4 py-2 text-xs font-semibold text-on-quickstart transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {purgingId === receipt.token.id
                    ? 'Purging PDF...'
                    : 'Complete Print & Auto-Purge PDF'}
                </button>
              ) : (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-quickstart-soft px-3 py-1.5 text-xs font-semibold text-on-quickstart-soft">
                  <CheckCircle2 className="h-4 w-4" />
                  Printed &amp; Document Purged
                </div>
              )}
              <span className="text-[11px] text-on-surface-muted">
                PDF is unlinked from disk immediately upon print completion
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Recent Print Jobs & Privacy Audit Log */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Recent Jobs */}
        <div className="rounded-2xl border border-outline bg-surface p-5 shadow-[0_2px_12px_rgba(14,34,14,0.04)]">
          <h3 className="font-headline text-sm font-semibold text-on-surface">
            Recent Print Queue
          </h3>
          <div className="mt-3 flex flex-col gap-2.5">
            {jobs.length === 0 ? (
              <p className="text-xs text-on-surface-muted">No print jobs yet.</p>
            ) : (
              jobs.slice(0, 6).map((job) => (
                <div
                  key={job.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-outline bg-surface-subtle px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-on-surface">
                        {job.token_id}
                      </span>
                      <span className="truncate text-xs font-semibold text-on-surface">
                        {job.filename}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-on-surface-muted">
                      {job.pages}p · {job.copies}x · {job.lane || 'EXPRESS'}
                      {job.amount ? ` · ₹${Number(job.amount).toFixed(2)}` : ''}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {job.status !== 'READY' ? (
                      <button
                        type="button"
                        disabled={purgingId === job.token_id}
                        onClick={() => handleCompleteAndPurge(job.token_id)}
                        className="rounded-full bg-nightline px-2.5 py-1 text-[11px] font-semibold text-on-nightline hover:opacity-90 disabled:opacity-50"
                      >
                        {purgingId === job.token_id ? '...' : 'Complete & Purge'}
                      </button>
                    ) : (
                      <span className="rounded-full bg-quickstart-soft px-2.5 py-0.5 text-[11px] font-bold text-on-quickstart-soft">
                        {job.purged_at ? 'PURGED' : 'READY'}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Privacy Audit Logs */}
        <div className="rounded-2xl border border-outline bg-surface p-5 shadow-[0_2px_12px_rgba(14,34,14,0.04)]">
          <div className="flex items-center justify-between">
            <h3 className="font-headline text-sm font-semibold text-on-surface">
              Privacy &amp; Kiosk Audit Log
            </h3>
            <span className="text-[11px] font-semibold text-on-surface-muted">PRINT_HUB</span>
          </div>
          <div className="mt-3 flex flex-col gap-2">
            {auditLogs.length === 0 ? (
              <p className="text-xs text-on-surface-muted">No audit events recorded yet.</p>
            ) : (
              auditLogs.slice(0, 6).map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-outline bg-surface-subtle px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                        log.action === 'DOCUMENT_PURGED'
                          ? 'bg-quickstart-soft text-on-quickstart-soft'
                          : 'bg-pacebeam-soft text-on-pacebeam-soft'
                      }`}
                    >
                      {log.action}
                    </span>
                    <span className="font-mono text-[10px] text-on-surface-muted">
                      {new Date(log.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-on-surface-subtle">{log.details}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
