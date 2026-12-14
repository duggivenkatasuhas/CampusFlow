import React, { useEffect, useState } from 'react';
import { BookOpen, Sparkles, Clock, CheckCircle2, MapPin } from 'lucide-react';

const FACILITIES = ['', 'Power Outlets', 'Silent Zone', 'High-Speed WiFi', 'Group Pods'];

export default function LibraryHub() {
  const [libraries, setLibraries] = useState([]);
  const [selectedLibId, setSelectedLibId] = useState('LIB_2');
  const [need, setNeed] = useState('');
  const [activeBooking, setActiveBooking] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [msg, setMsg] = useState(null);

  const fetchOverview = async () => {
    try {
      const res = await fetch(`/api/library/overview?need=${encodeURIComponent(need)}`);
      const data = await res.json();
      setLibraries(data.libraries || []);
    } catch {
      setMsg({ type: 'error', text: 'Backend offline — ensure backend server is running on port 5000.' });
    }
  };

  useEffect(() => {
    fetchOverview();
    const id = setInterval(fetchOverview, 5000);
    return () => clearInterval(id);
  }, [need]);

  useEffect(() => {
    if (!activeBooking?.expiresAt) return;
    const expiryMs = new Date(activeBooking.expiresAt).getTime();
    const tick = () => {
      const diff = Math.max(0, Math.floor((expiryMs - Date.now()) / 1000));
      setSecondsLeft(diff);
      if (diff === 0) {
        setActiveBooking(null);
        fetchOverview();
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [activeBooking]);

  const handleReserve = async (seatId) => {
    setMsg(null);
    const res = await fetch('/api/library/reserve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seatId, holdMinutes: 15 }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg({ type: 'error', text: data.error || 'Could not reserve seat' });
      return;
    }
    setActiveBooking(data.booking);
    setMsg({
      type: 'success',
      text: `Seat ${data.booking.seatLabel} held! Token ${data.booking.tokenId} added to your Token Wallet.`,
    });
    fetchOverview();
  };

  const handleCheckIn = async () => {
    if (!activeBooking) return;
    const res = await fetch('/api/library/checkin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tokenId: activeBooking.tokenId }),
    });
    const data = await res.json();
    if (res.ok) {
      setMsg({ type: 'success', text: data.message });
      setActiveBooking(null);
      fetchOverview();
    } else {
      setMsg({ type: 'error', text: data.error });
    }
  };

  const currentLib = libraries.find((l) => l.id === selectedLibId) || libraries[0];
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="flex flex-col gap-5">
      {/* Header & Need Filter */}
      <div className="rounded-2xl border border-outline bg-surface p-5 shadow-[0_2px_12px_rgba(14,34,14,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-nightline text-quickstart">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-headline text-xl font-semibold text-on-surface">
                3-Library Live Seat & Resource Finder
              </h1>
              <p className="text-xs text-on-surface-muted">
                Real-time occupancy across 40 seats with 15-minute anti-ghosting holds
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {FACILITIES.map((f) => (
              <button
                key={f || 'all'}
                type="button"
                onClick={() => setNeed(f)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${need === f
                    ? 'bg-nightline text-on-nightline'
                    : 'border border-outline bg-surface-subtle text-on-surface-muted hover:text-on-surface'
                  }`}
              >
                {f || 'All Zones'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {msg && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold ${msg.type === 'error'
              ? 'border-warm-coral-soft bg-warm-coral-soft text-on-warm-coral-soft'
              : 'border-quickstart/30 bg-quickstart-soft text-on-quickstart-soft'
            }`}
        >
          {msg.text}
        </div>
      )}

      {/* Active 15-Minute Hold Banner */}
      {activeBooking && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-outline bg-pacebeam-soft p-5 text-on-pacebeam-soft">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide">
              <Clock className="h-3.5 w-3.5" /> Active 15-Min Anti-Ghosting Hold
            </div>
            <div className="mt-1 font-headline text-lg font-bold">
              {activeBooking.libraryName} · Seat {activeBooking.seatLabel}
            </div>
            <div className="mt-0.5 text-xs">
              Token <span className="font-mono font-bold">{activeBooking.tokenId}</span> · Desk PIN{' '}
              <span className="rounded bg-surface px-1.5 py-0.5 font-mono font-bold text-on-surface">
                {activeBooking.pin}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-[11px] opacity-80">Auto-releases in</div>
              <div className="font-mono text-2xl font-extrabold tabular-nums">
                {mins}:{secs}
              </div>
            </div>
            <button
              type="button"
              onClick={handleCheckIn}
              className="inline-flex items-center gap-1.5 rounded-full bg-nightline px-4 py-2 text-xs font-semibold text-on-nightline hover:opacity-90"
            >
              <CheckCircle2 className="h-4 w-4 text-quickstart" /> Check In Now
            </button>
          </div>
        </div>
      )}

      {/* 3 Library Comparison Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {libraries.map((lib) => {
          const isSelected = selectedLibId === lib.id;
          return (
            <div
              key={lib.id}
              onClick={() => setSelectedLibId(lib.id)}
              className={`cursor-pointer rounded-2xl border p-5 transition-all ${isSelected
                  ? 'border-nightline bg-surface ring-2 ring-nightline/15'
                  : 'border-outline bg-surface hover:border-nightline/40'
                }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-headline text-base font-semibold text-on-surface">{lib.name}</h2>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-on-surface-muted">
                    <MapPin className="h-3 w-3" /> {lib.building} · {lib.walkMins}m walk
                  </p>
                </div>
                {lib.isRecommended && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-quickstart-soft px-2.5 py-1 text-[11px] font-bold text-on-quickstart-soft">
                    <Sparkles className="h-3 w-3" /> Best Match
                  </span>
                )}
              </div>

              <div className="mt-4 flex items-baseline justify-between">
                <span className="font-headline text-2xl font-bold text-on-surface tabular-nums">
                  {lib.available}{' '}
                  <span className="text-xs font-normal text-on-surface-muted">/ {lib.totalSeats} free</span>
                </span>
                <span className="text-xs font-semibold text-on-surface-muted tabular-nums">
                  {lib.occupancyPct}% full
                </span>
              </div>

              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className={`h-full transition-all ${lib.occupancyPct >= 75
                      ? 'bg-warm-coral'
                      : lib.occupancyPct >= 50
                        ? 'bg-pacebeam'
                        : 'bg-quickstart'
                    }`}
                  style={{ width: `${lib.occupancyPct}%` }}
                />
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {lib.facilities.map((fac) => (
                  <span
                    key={fac}
                    className="rounded-full border border-outline bg-surface-subtle px-2.5 py-0.5 text-[11px] font-medium text-on-surface-muted"
                  >
                    {fac}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Seat Grid */}
      {currentLib && (
        <div className="rounded-2xl border border-outline bg-surface p-5 shadow-[0_2px_12px_rgba(14,34,14,0.04)]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-headline text-base font-semibold text-on-surface">
                {currentLib.name} — Interactive Seat Map
              </h3>
              <p className="text-xs text-on-surface-muted">Tap any available seat to place a 15-minute hold</p>
            </div>
            <div className="flex items-center gap-3 text-xs text-on-surface-muted">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-quickstart" /> Available
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-pacebeam" /> Held (15m)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-outline" /> Occupied
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
            {currentLib.seats.map((seat) => {
              const isAvail = seat.status === 'AVAILABLE';
              const isHeld = seat.status === 'HELD';
              return (
                <button
                  key={seat.id}
                  type="button"
                  disabled={!isAvail}
                  onClick={() => handleReserve(seat.id)}
                  className={`rounded-xl border p-3 text-left transition-all ${isAvail
                      ? 'border-quickstart/40 bg-quickstart-soft/60 text-on-surface hover:bg-quickstart-soft cursor-pointer'
                      : isHeld
                        ? 'border-pacebeam/50 bg-pacebeam-soft text-on-pacebeam-soft cursor-not-allowed'
                        : 'border-outline bg-surface-subtle text-on-surface-muted opacity-55 cursor-not-allowed'
                    }`}
                >
                  <div className="font-mono text-sm font-bold">{seat.seat_label}</div>
                  <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide">{seat.status}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}