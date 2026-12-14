import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Printer,
  ShoppingBag,
  BookOpen,
  UtensilsCrossed,
  Terminal,
  Leaf,
  Clock,
  Plus,
  Minus,
  Radio,
} from 'lucide-react';

import PulseMap from './components/PulseMap.jsx';
import TokenWallet from './components/TokenWallet.jsx';
import PrintHub from './components/PrintHub.jsx';
import StationeryStore from './components/StationeryStore.jsx';
import LibraryHub from './components/LibraryHub.jsx';
import CanteenHub from './components/CanteenHub.jsx';
import OperatorConsole from './components/OperatorConsole.jsx';

const STUDENT_TABS = [
  { id: 'pulse', label: 'Campus Pulse', icon: Activity },
  { id: 'print', label: 'Print & Photocopy', icon: Printer },
  { id: 'stationery', label: 'Stationery', icon: ShoppingBag },
  { id: 'library', label: '3-Library Seats', icon: BookOpen },
  { id: 'canteen', label: 'Canteen', icon: UtensilsCrossed },
];

const OPERATOR_TABS = [
  { id: 'operator', label: 'Operator Console', icon: Terminal },
  { id: 'pulse', label: 'Campus Pulse', icon: Activity },
];

const WALK_IN_ZONES = ['CANTEEN', 'PRINT_HUB', 'LIB_1', 'LIB_2', 'LIB_3'];

export default function App() {
  const [role, setRole] = useState('STUDENT'); // 'STUDENT' | 'OPERATOR'
  const [activeTab, setActiveTab] = useState('pulse');
  const [clock, setClock] = useState(new Date());

  const [pulseData, setPulseData] = useState(null);
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [walkInDeltas, setWalkInDeltas] = useState({});
  const [lastPingZone, setLastPingZone] = useState(null);

  // Live 1-second ticking clock
  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const fetchTelemetry = useCallback(async () => {
    try {
      const [pulseRes, tokensRes] = await Promise.all([
        fetch('/api/intelligence/pulse'),
        fetch('/api/intelligence/tokens'),
      ]);

      if (!pulseRes.ok) throw new Error(`Pulse HTTP ${pulseRes.status}`);
      if (!tokensRes.ok) throw new Error(`Tokens HTTP ${tokensRes.status}`);

      const [pulseJson, tokensJson] = await Promise.all([pulseRes.json(), tokensRes.json()]);
      setPulseData(pulseJson);
      setTokens(tokensJson.tokens || []);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Poll /api/intelligence/pulse and /api/intelligence/tokens every 5 seconds
  useEffect(() => {
    fetchTelemetry();
    const interval = setInterval(fetchTelemetry, 5000);
    return () => clearInterval(interval);
  }, [fetchTelemetry]);

  const handleRoleToggle = (nextRole) => {
    setRole(nextRole);
    if (nextRole === 'OPERATOR') {
      setActiveTab('operator');
    } else {
      setActiveTab('pulse');
    }
  };

  const handleWalkInAdjust = (zoneId, step, baseOcc, capacity) => {
    setWalkInDeltas((prev) => {
      const currentDelta = prev[zoneId] || 0;
      const nextOcc = Math.max(0, Math.min(capacity, baseOcc + currentDelta + step));
      return {
        ...prev,
        [zoneId]: nextOcc - baseOcc,
      };
    });
    setLastPingZone({ zoneId, at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) });
  };

  const visibleTabs = role === 'OPERATOR' ? OPERATOR_TABS : STUDENT_TABS;
  const zonesById = Object.fromEntries((pulseData?.zones || []).map((z) => [z.id, z]));

  return (
    <div className="min-h-screen bg-dustline text-on-dustline antialiased">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 py-5 sm:px-6">
        {/* 1. TOP FLOATING PILL HEADER */}
        <header className="sticky top-3 z-30 flex flex-wrap items-center justify-between gap-2 rounded-full border border-outline bg-surface/95 px-4 py-2 shadow-[0_2px_12px_rgba(14,34,14,0.05)] backdrop-blur-md xl:flex-nowrap">
          {/* Left: Brand Wordmark + Pulsing Live Dot */}
          <div className="flex shrink-0 items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-nightline text-quickstart">
              <Leaf className="h-4 w-4" />
            </div>
            <span className="font-headline text-lg font-semibold tracking-tight text-on-surface whitespace-nowrap">
              CampusFlow
            </span>
            <span className="relative flex h-3 w-3 items-center justify-center" title="Live Campus Telemetry">
              <span className="animate-pulse-ring absolute inline-flex h-full w-full rounded-full bg-quickstart" />
              <span
                role="status"
                aria-label="Live telemetry active"
                className="relative inline-flex h-2.5 w-2.5 rounded-full bg-quickstart"
              />
            </span>
          </div>

          {/* Center: Clean Pill Navigation Tabs */}
          <nav aria-label="Primary campus sections" className="order-3 w-full overflow-x-auto xl:order-2 xl:w-auto">
            <div
              role="tablist"
              className="inline-flex items-center gap-0.5 rounded-full border border-outline bg-surface-subtle p-1"
            >
              {visibleTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors duration-150 ${
                      isActive
                        ? 'bg-surface text-on-surface shadow-sm'
                        : 'text-on-surface-muted hover:text-on-surface'
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 ${isActive ? 'text-quickstart' : ''}`} />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Right: Live Clock, Offline Cached Green Dot Pill, Student/Operator Toggle */}
          <div className="order-2 flex shrink-0 items-center gap-1.5 xl:order-3">
            <div className="hidden items-center gap-1.5 rounded-full border border-outline bg-surface-subtle px-3 py-1.5 sm:flex">
              <Clock className="h-3.5 w-3.5 text-on-surface-muted" />
              <span className="font-mono text-xs font-semibold tabular-nums text-on-surface whitespace-nowrap">
                {clock.toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </span>
            </div>

            <span
              role="status"
              className="hidden items-center gap-1.5 rounded-full border border-outline bg-quickstart-soft px-3 py-1.5 text-[11px] font-semibold text-on-quickstart-soft whitespace-nowrap md:inline-flex"
            >
              <span className="h-2 w-2 rounded-full bg-quickstart" />
              Offline Cached
            </span>

            {/* Student | Operator Segmented Toggle */}
            <div
              className="inline-flex items-center rounded-full border border-outline bg-surface-subtle p-1"
              role="group"
              aria-label="Role switcher"
            >
              <button
                type="button"
                onClick={() => handleRoleToggle('STUDENT')}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors duration-150 ${
                  role === 'STUDENT'
                    ? 'bg-nightline text-on-nightline'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                Student
              </button>
              <button
                type="button"
                onClick={() => handleRoleToggle('OPERATOR')}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors duration-150 ${
                  role === 'OPERATOR'
                    ? 'bg-nightline text-on-nightline'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                Operator
              </button>
            </div>
          </div>
        </header>

        {/* MAIN BENTO WORKSPACE: 70% LEFT GRID (8 cols) + 30% RIGHT STICKY SIDEBAR (4 cols) */}
        <main className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          <section className="lg:col-span-8">
            {activeTab === 'pulse' && (
              <PulseMap
                pulseData={pulseData}
                loading={loading}
                error={error}
                onQuickOrder={() => setActiveTab('print')}
              />
            )}
            {activeTab === 'print' && <PrintHub />}
            {activeTab === 'stationery' && <StationeryStore />}
            {activeTab === 'library' && <LibraryHub />}
            {activeTab === 'canteen' && <CanteenHub />}
            {activeTab === 'operator' && <OperatorConsole />}
          </section>

          <div className="lg:col-span-4 lg:sticky lg:top-20">
            {role === 'STUDENT' ? (
              <TokenWallet tokens={tokens} loading={loading} isOffline={Boolean(error)} />
            ) : (
              /* Operator Right Sidebar: Live Counter Walk-In Ping */
              <aside className="flex flex-col gap-4 rounded-2xl border border-outline bg-surface p-5 shadow-[0_2px_12px_rgba(14,34,14,0.04)]">
                <div className="flex items-center justify-between gap-2 border-b border-outline pb-3.5">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-nightline text-quickstart">
                      <Radio className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="font-headline text-[17px] font-semibold text-on-surface">
                        Live Counter Walk-In Ping
                      </h2>
                      <p className="text-xs font-medium text-on-surface-muted">
                        Adjust physical crowd headcount (+/-)
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-quickstart-soft px-2.5 py-1 text-[11px] font-semibold text-on-quickstart-soft">
                    Staff Live
                  </span>
                </div>

                <div className="flex flex-col gap-2.5">
                  {WALK_IN_ZONES.map((zoneId) => {
                    const zone = zonesById[zoneId];
                    if (!zone) return null;
                    const delta = walkInDeltas[zoneId] || 0;
                    const adjustedOcc = Math.max(
                      0,
                      Math.min(zone.capacity, zone.physical_occupancy + delta)
                    );
                    const pct = Math.round((adjustedOcc / zone.capacity) * 100);

                    return (
                      <div
                        key={zoneId}
                        className="flex items-center justify-between gap-3 rounded-xl border border-outline bg-surface-subtle p-3"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-headline text-sm font-semibold text-on-surface">
                            {zone.name}
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 text-xs text-on-surface-muted tabular-nums">
                            <span>
                              {adjustedOcc} / {zone.capacity} ({pct}%)
                            </span>
                            {delta !== 0 && (
                              <span className="rounded-full bg-pacebeam-soft px-1.5 py-0.5 font-mono text-[10px] font-bold text-on-pacebeam-soft">
                                {delta > 0 ? `+${delta}` : delta}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleWalkInAdjust(zoneId, -1, zone.physical_occupancy, zone.capacity)
                            }
                            aria-label={`Decrease ${zone.name} occupancy`}
                            className="flex h-8 w-8 items-center justify-center rounded-full border border-outline bg-surface text-on-surface transition-colors hover:bg-warm-coral-soft hover:text-on-warm-coral-soft active:scale-95"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleWalkInAdjust(zoneId, 1, zone.physical_occupancy, zone.capacity)
                            }
                            aria-label={`Increase ${zone.name} occupancy`}
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-nightline text-on-nightline transition-opacity hover:opacity-90 active:scale-95"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {lastPingZone && (
                  <div className="rounded-xl border border-quickstart/30 bg-quickstart-soft px-3 py-2 text-xs font-semibold text-on-quickstart-soft">
                    Updated {lastPingZone.zoneId} walk-in count at {lastPingZone.at}
                  </div>
                )}
              </aside>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
