import React, { useEffect, useRef, useState } from 'react';
import {
  Zap,
  MapPin,
  Clock,
  Users,
  Utensils,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  FileUp,
  ChevronDown,
  ChevronUp,
  FileLock2,
  TimerOff,
  ScrollText,
} from 'lucide-react';

const LEVEL_STYLES = {
  GREEN: {
    hex: '#47C163',
    badge: 'bg-quickstart-soft text-on-quickstart-soft border-quickstart/30',
    bar: 'bg-quickstart',
    dot: 'bg-quickstart',
    label: 'Clear',
  },
  YELLOW: {
    hex: '#F6D045',
    badge: 'bg-pacebeam-soft text-on-pacebeam-soft border-pacebeam/40',
    bar: 'bg-pacebeam',
    dot: 'bg-pacebeam',
    label: 'Moderate',
  },
  ORANGE: {
    hex: '#FFB145',
    badge: 'bg-switchback-soft text-on-switchback-soft border-switchback/40',
    bar: 'bg-switchback',
    dot: 'bg-switchback',
    label: 'Busy',
  },
  RED: {
    hex: '#EF4444',
    badge: 'bg-warm-coral-soft text-on-warm-coral-soft border-warm-coral/30',
    bar: 'bg-warm-coral',
    dot: 'bg-warm-coral',
    label: 'Peak',
  },
};

const MAP_NODES = {
  CANTEEN: { x: 62, y: 54, shortLabel: 'Canteen', pillAbove: true },
  PRINT_HUB: { x: 180, y: 48, shortLabel: 'Print Hub', pillAbove: true },
  STATIONERY: { x: 298, y: 54, shortLabel: 'Stationery', pillAbove: true },
  LIB_1: { x: 65, y: 178, shortLabel: 'Lib 1', pillAbove: false },
  LIB_2: { x: 180, y: 176, shortLabel: 'Lib 2', pillAbove: false },
  LIB_3: { x: 295, y: 178, shortLabel: 'Lib 3', pillAbove: false },
};

const HIGHLIGHTED_AUDIT_ACTIONS = {
  DOCUMENT_AUTO_PURGED: {
    badge: 'bg-signal-sky-soft text-on-signal-sky-soft border-signal-sky/40',
    row: 'border-signal-sky/40 bg-signal-sky-soft/40',
    icon: FileLock2,
    iconColor: 'text-on-signal-sky-soft',
  },
  SEAT_HOLD_EXPIRED: {
    badge: 'bg-pacebeam-soft text-on-pacebeam-soft border-pacebeam/40',
    row: 'border-pacebeam/40 bg-pacebeam-soft/45',
    icon: TimerOff,
    iconColor: 'text-on-pacebeam-soft',
  },
};

function DotMatrixColumn({ freePct, label, level }) {
  const totalDots = 18; // 3 cols x 6 rows
  const filledRows = Math.max(1, Math.min(6, Math.round((freePct / 100) * 6)));
  const activeColor =
    level === 'RED'
      ? 'bg-warm-coral'
      : level === 'ORANGE'
        ? 'bg-switchback'
        : level === 'YELLOW'
          ? 'bg-pacebeam'
          : 'bg-quickstart';

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="grid grid-cols-3 gap-1" aria-hidden="true">
        {Array.from({ length: totalDots }).map((_, idx) => {
          const rowFromTop = Math.floor(idx / 3);
          const rowFromBottom = 5 - rowFromTop;
          const isFilled = rowFromBottom < filledRows;
          return (
            <span
              key={idx}
              className={`h-2 w-2 rounded-full transition-colors duration-300 ${
                isFilled ? activeColor : 'bg-surface-subtle border border-outline/60'
              }`}
            />
          );
        })}
      </div>
      <span className="mt-1 text-[11px] font-semibold tabular-nums text-on-surface">
        {freePct}% Free
      </span>
      <span className="text-xs font-medium text-on-surface-muted">{label}</span>
    </div>
  );
}

export default function PulseMap({ pulseData, loading, error, onQuickOrder }) {
  const [timeframe, setTimeframe] = useState('now'); // 'now' | '+15m' | '+30m' | '+60m'
  const [selectedZoneId, setSelectedZoneId] = useState('LIB_2');
  const [highlightedZoneId, setHighlightedZoneId] = useState(null);
  const [auditOpen, setAuditOpen] = useState(true);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditError, setAuditError] = useState(null);

  const cardRefs = useRef({});
  const highlightTimerRef = useRef(null);

  // Poll /api/intelligence/audit every 5 seconds
  useEffect(() => {
    let active = true;

    const fetchAudit = async () => {
      try {
        const res = await fetch('/api/intelligence/audit');
        if (!res.ok) throw new Error(`Audit HTTP ${res.status}`);
        const data = await res.json();
        if (active) {
          setAuditLogs(data.logs || []);
          setAuditError(null);
        }
      } catch (err) {
        if (active) setAuditError(err.message);
      }
    };

    fetchAudit();
    const interval = setInterval(fetchAudit, 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const handleSelectZoneFromMap = (zoneId) => {
    setSelectedZoneId(zoneId);
    setHighlightedZoneId(zoneId);

    const el = cardRefs.current[zoneId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => setHighlightedZoneId(null), 1800);
  };

  if (loading && !pulseData) {
    return (
      <div className="rounded-2xl border border-outline bg-surface p-8 text-center text-sm font-medium text-on-surface-muted shadow-sm">
        Loading live Campus Pulse telemetry...
      </div>
    );
  }

  if (error && !pulseData) {
    return (
      <div className="rounded-2xl border border-warm-coral/30 bg-warm-coral-soft p-6 text-sm font-medium text-on-warm-coral-soft">
        Unable to reach Campus Pulse API: {error}
      </div>
    );
  }

  const zones = pulseData?.zones || [];
  const summary = pulseData?.campus_summary || {};
  const zoneMap = Object.fromEntries(zones.map((z) => [z.id, z]));

  // Hero metric for selected timeframe
  const heroLoadPct =
    timeframe === 'now'
      ? summary.overall_congestion_pct ?? 0
      : zones.length > 0
        ? Math.round(
            zones.reduce(
              (acc, z) => acc + (z.forecasts?.[timeframe]?.congestion_pct ?? z.congestion_pct),
              0
            ) / zones.length
          )
        : 0;

  const isOptimalWindow = heroLoadPct < 68;
  const selectedZone = zoneMap[selectedZoneId] || zones[0] || null;

  // KPI derived values
  const printZone = zoneMap.PRINT_HUB;
  const canteenZone = zoneMap.CANTEEN;
  const libZones = ['LIB_1', 'LIB_2', 'LIB_3'].map((id) => zoneMap[id]).filter(Boolean);
  const bestLib =
    libZones.length > 0
      ? [...libZones].sort((a, b) => a.congestion_pct - b.congestion_pct)[0]
      : null;

  // 3-Library aggregate seat & queue balance
  const libCap = libZones.reduce((s, z) => s + z.capacity, 0);
  const libOcc = libZones.reduce((s, z) => s + z.blended_occupancy, 0);
  const libBalancePct = libCap > 0 ? Math.max(0, Math.round(((libCap - libOcc) / libCap) * 100)) : 50;
  const arcTotalLength = 220;
  const arcDashOffset = Math.round(arcTotalLength * (1 - Math.min(100, libBalancePct) / 100));

  // Print Express ring
  const printPct = printZone?.congestion_pct ?? 28;
  const ringCircumference = 113.1;
  const ringOffset = Math.round(ringCircumference * (1 - Math.min(100, printPct) / 100));

  return (
    <div className="flex flex-col gap-5">
      {/* TOP ROW: Forest-Obsidian Hero Card (7 cols) + Living Campus Map (5 cols) */}
      <div className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-12">
        {/* Dark Forest-Obsidian Hero Telemetry Card */}
        <section
          aria-labelledby="hero-pulse-title"
          className="relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl bg-nightline p-6 text-on-nightline shadow-sm md:col-span-7"
        >
          {/* Subtle Botanical Leaf Silhouette */}
          <svg
            viewBox="0 0 160 160"
            className="pointer-events-none absolute -top-6 -right-6 h-40 w-40 text-evertrack opacity-70"
            aria-hidden="true"
          >
            <path
              d="M140 15 C90 20, 45 55, 35 115 C75 110, 120 75, 140 15 Z"
              fill="currentColor"
            />
            <path
              d="M140 15 C105 55, 75 85, 35 115"
              stroke="#47C163"
              strokeOpacity="0.35"
              strokeWidth="2.5"
              fill="none"
            />
          </svg>

          {/* Header & Timeframe Selector */}
          <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="mb-1 flex items-center gap-1.5 text-nightline-muted">
                <Zap className="h-4 w-4 text-quickstart" />
                <h2 id="hero-pulse-title" className="font-headline text-[15px] font-semibold text-white">
                  Live Campus Pulse &amp; Class-Bell Forecast
                </h2>
              </div>

              <div className="mt-2 flex flex-wrap items-baseline gap-2.5">
                <span className="font-display text-4xl font-bold tracking-tight tabular-nums text-white sm:text-[44px] sm:leading-[48px]">
                  {heroLoadPct}%
                </span>
                <span className="font-headline text-lg font-semibold text-nightline-muted">
                  Campus Load
                </span>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold ${
                    isOptimalWindow
                      ? 'bg-evertrack text-quickstart'
                      : 'bg-evertrack text-switchback'
                  }`}
                >
                  {isOptimalWindow ? '↓ Optimal Window' : '↑ Bell Wave Surge'}
                </span>
                <span className="inline-flex items-center rounded-full bg-evertrack px-3 py-1 text-[11px] font-semibold text-nightline-muted">
                  {timeframe === 'now' ? 'Live blended telemetry' : `Projected ${timeframe} bell`}
                </span>
              </div>
            </div>

            {/* Now / +15m / +30m / +60m Interactive Selector */}
            <div className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-evertrack p-1">
              {[
                { key: 'now', label: 'Now' },
                { key: '+15m', label: '+15m' },
                { key: '+30m', label: '+30m' },
                { key: '+60m', label: '+60m' },
              ].map((tf) => {
                const active = timeframe === tf.key;
                return (
                  <button
                    key={tf.key}
                    type="button"
                    onClick={() => setTimeframe(tf.key)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors duration-150 ${
                      active
                        ? 'bg-quickstart text-on-quickstart'
                        : 'text-nightline-muted hover:text-white'
                    }`}
                  >
                    {tf.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Smooth Glowing Green Class-Bell Bezier Wave */}
          <div className="relative z-10 mt-1">
            <svg
              viewBox="0 0 540 165"
              className="h-40 w-full overflow-visible"
              role="img"
              aria-label="Class-Bell rush forecast wave chart"
            >
              <defs>
                <linearGradient id="waveAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#47C163" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#47C163" stopOpacity="0.0" />
                </linearGradient>
                <filter id="waveGlow" x="-10%" y="-20%" width="120%" height="140%">
                  <feGaussianBlur stdDeviation="3" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              <line x1="28" y1="25" x2="525" y2="25" stroke="#233624" strokeDasharray="4 4" strokeWidth="1" />
              <line x1="28" y1="68" x2="525" y2="68" stroke="#233624" strokeDasharray="4 4" strokeWidth="1" />
              <line x1="28" y1="112" x2="525" y2="112" stroke="#233624" strokeDasharray="4 4" strokeWidth="1" />
              <text x="4" y="29" fill="#9AB294" fontSize="10" fontFamily="Source Code Pro">
                90%
              </text>
              <text x="4" y="72" fill="#9AB294" fontSize="10" fontFamily="Source Code Pro">
                60%
              </text>
              <text x="4" y="116" fill="#9AB294" fontSize="10" fontFamily="Source Code Pro">
                30%
              </text>

              <path
                d="M 35 102 C 75 98, 95 54, 130 56 C 165 58, 195 96, 240 82 C 285 68, 315 104, 355 96 C 395 88, 425 36, 465 44 C 490 49, 508 74, 525 82 L 525 135 L 35 135 Z"
                fill="url(#waveAreaGrad)"
              />
              <path
                d="M 35 102 C 75 98, 95 54, 130 56 C 165 58, 195 96, 240 82 C 285 68, 315 104, 355 96 C 395 88, 425 36, 465 44 C 490 49, 508 74, 525 82"
                fill="none"
                stroke="#47C163"
                strokeWidth="2.5"
                strokeLinecap="round"
                filter="url(#waveGlow)"
              />

              {/* 9:00 Lab Rush */}
              <circle cx="130" cy="56" r="4.5" fill="#47C163" stroke="#0E220E" strokeWidth="2" />
              <rect x="86" y="24" width="90" height="22" rx="11" fill="#233624" stroke="#47C163" strokeOpacity="0.45" />
              <text x="131" y="38.5" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="600">
                9:00 Lab Rush
              </text>

              {/* 10:30 Break */}
              <circle cx="240" cy="82" r="5.5" fill="#F6D045" stroke="#0E220E" strokeWidth="2" />
              <rect x="196" y="50" width="88" height="22" rx="11" fill="#233624" stroke="#F6D045" strokeOpacity="0.6" />
              <text x="240" y="64.5" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="600">
                10:30 Break
              </text>

              {/* 12:45 Lunch */}
              <circle cx="465" cy="44" r="4.5" fill="#FFB145" stroke="#0E220E" strokeWidth="2" />
              <rect x="421" y="12" width="88" height="22" rx="11" fill="#233624" stroke="#FFB145" strokeOpacity="0.6" />
              <text x="465" y="26.5" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="600">
                12:45 Lunch
              </text>

              {/* Active Timeframe Marker */}
              {timeframe !== 'now' && (
                <circle
                  cx={timeframe === '+15m' ? 280 : timeframe === '+30m' ? 355 : 465}
                  cy={timeframe === '+15m' ? 78 : timeframe === '+30m' ? 96 : 44}
                  r="7"
                  fill="#7BD3EE"
                  fillOpacity="0.35"
                  stroke="#7BD3EE"
                  strokeWidth="2"
                />
              )}

              <text x="35" y="154" fill="#9AB294" fontSize="10">8 AM</text>
              <text x="130" y="154" textAnchor="middle" fill="#9AB294" fontSize="10">9 AM</text>
              <text x="240" y="154" textAnchor="middle" fill="#FFFFFF" fontWeight="600" fontSize="10">
                Now ({heroLoadPct}%)
              </text>
              <text x="355" y="154" textAnchor="middle" fill="#9AB294" fontSize="10">12 PM</text>
              <text x="465" y="154" textAnchor="middle" fill="#9AB294" fontSize="10">1 PM</text>
              <text x="525" y="154" textAnchor="end" fill="#9AB294" fontSize="10">3 PM</text>
            </svg>
          </div>
        </section>

        {/* Interactive Living Campus Map (5 cols) */}
        <section
          aria-labelledby="campus-map-title"
          className="flex flex-col justify-between gap-3 rounded-2xl border border-outline bg-surface p-5 shadow-[0_2px_12px_rgba(14,34,14,0.04)] md:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 id="campus-map-title" className="font-headline text-[15px] font-semibold text-on-surface">
                Interactive Living Campus Map
              </h2>
              <p className="text-xs font-medium text-on-surface-muted">
                Tap any building for live wait &amp; seats
              </p>
            </div>
            <span className="inline-flex items-center rounded-full bg-quickstart-soft px-2.5 py-1 text-[11px] font-semibold text-on-quickstart-soft">
              {zones.length} Live Nodes
            </span>
          </div>

          {/* 2D Living Campus SVG */}
          <div className="relative overflow-hidden rounded-xl border border-outline bg-surface-subtle">
            <svg
              viewBox="0 0 360 235"
              className="block h-56 w-full"
              role="img"
              aria-label="2D Living Campus Map with 6 clickable buildings"
            >
              {/* Sunlit Lawn & Quad */}
              <rect x="0" y="0" width="360" height="235" fill="#F3F8EB" />
              <ellipse cx="180" cy="122" rx="95" ry="52" fill="#E3F2D6" />

              {/* Cream Footpaths */}
              <path d="M 35 55 Q 150 95 315 58" fill="none" stroke="#FEF2D1" strokeWidth="14" strokeLinecap="round" />
              <path d="M 55 185 Q 180 132 305 182" fill="none" stroke="#FEF2D1" strokeWidth="14" strokeLinecap="round" />
              <path d="M 180 35 L 180 205" fill="none" stroke="#FEF2D1" strokeWidth="12" strokeLinecap="round" />
              <path d="M 35 55 Q 150 95 315 58" fill="none" stroke="#E8DFC5" strokeWidth="1.5" strokeDasharray="4 4" />
              <path d="M 55 185 Q 180 132 305 182" fill="none" stroke="#E8DFC5" strokeWidth="1.5" strokeDasharray="4 4" />

              {/* Gently Swaying Green Trees */}
              <g className="animate-sway" fill="#47C163" fillOpacity="0.28">
                <circle cx="28" cy="118" r="14" />
                <circle cx="135" cy="40" r="11" />
                <circle cx="230" cy="198" r="13" />
                <circle cx="332" cy="122" r="15" />
                <circle cx="115" cy="195" r="10" />
                <circle cx="242" cy="42" r="12" />
              </g>
              <g fill="#233624" fillOpacity="0.22">
                <circle cx="28" cy="118" r="4.5" />
                <circle cx="332" cy="122" r="4.5" />
              </g>

              {/* Tiny Animated Students Walking Along Footpaths */}
              <g className="animate-walk">
                <circle cx="118" cy="84" r="3.5" fill="#0E220E" />
                <circle cx="118" cy="84" r="6.5" fill="#47C163" fillOpacity="0.28" />
              </g>
              <g className="animate-walk-reverse">
                <circle cx="248" cy="156" r="3.5" fill="#0E220E" />
                <circle cx="248" cy="156" r="6.5" fill="#F6D045" fillOpacity="0.38" />
              </g>

              {/* 6 Clickable Building Nodes */}
              {zones.map((zone) => {
                const node = MAP_NODES[zone.id];
                if (!node) return null;
                const style = LEVEL_STYLES[zone.level] || LEVEL_STYLES.GREEN;
                const isSelected = selectedZone?.id === zone.id;

                return (
                  <g
                    key={zone.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    onClick={() => handleSelectZoneFromMap(zone.id)}
                    className="cursor-pointer"
                  >
                    {/* Pulsing Status Ring */}
                    <circle
                      cx="0"
                      cy="0"
                      r="16"
                      fill={style.hex}
                      fillOpacity="0.28"
                      className="animate-pulse-ring"
                    />

                    {/* Rising Steam on Canteen Icon */}
                    {zone.id === 'CANTEEN' && (
                      <g className="animate-steam" stroke="#FFB145" strokeWidth="1.5" fill="none" strokeLinecap="round">
                        <path d="M -5 -14 Q -8 -20 -4 -25" />
                        <path d="M 3 -14 Q 6 -20 2 -25" />
                      </g>
                    )}

                    {/* Building Block */}
                    <rect
                      x="-16"
                      y="-13"
                      width="32"
                      height="26"
                      rx="7"
                      fill="#FFFFFF"
                      stroke={style.hex}
                      strokeWidth={isSelected ? 3 : 2}
                    />
                    <circle cx="0" cy="0" r="4.5" fill={style.hex} />

                    {/* Pill Label */}
                    <rect
                      x="-38"
                      y={node.pillAbove ? -34 : 16}
                      width="76"
                      height="17"
                      rx="8.5"
                      fill="#0E220E"
                    />
                    <text
                      x="0"
                      y={node.pillAbove ? -22.5 : 27.5}
                      textAnchor="middle"
                      fill={style.hex}
                      fontSize="9"
                      fontWeight="600"
                    >
                      {node.shortLabel} • {zone.congestion_pct}%
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selected Building Live Readout Bar */}
          {selectedZone && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-outline bg-surface-subtle px-3 py-2">
              <div className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4 shrink-0 text-nightline" />
                <span className="text-[13px] font-semibold text-on-surface">
                  {selectedZone.name}
                </span>
              </div>
              <span className="truncate text-xs font-medium tabular-nums text-on-surface-muted">
                {selectedZone.congestion_pct}% • ~{selectedZone.estimated_wait_mins}m wait
              </span>
            </div>
          )}
        </section>
      </div>

      {/* MIDDLE KPI ROW: 4 Compact White Bento Cards */}
      <section aria-label="Live service KPIs" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Print Express Circular Ring */}
        <article className="flex items-center gap-3.5 rounded-2xl border border-outline bg-surface p-4 shadow-[0_2px_12px_rgba(14,34,14,0.04)]">
          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
            <svg viewBox="0 0 44 44" className="h-12 w-12 -rotate-90" aria-hidden="true">
              <circle cx="22" cy="22" r="18" fill="none" stroke="#E7F7EB" strokeWidth="5" />
              <circle
                cx="22"
                cy="22"
                r="18"
                fill="none"
                stroke="#47C163"
                strokeWidth="5"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                strokeLinecap="round"
              />
            </svg>
            <span className="absolute font-mono text-xs font-bold tabular-nums text-on-surface">
              {printZone?.estimated_wait_mins ?? 2}m
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-on-surface-muted">Print Express</p>
            <p className="font-headline text-lg font-semibold tabular-nums text-on-surface">
              {printZone?.estimated_wait_mins ?? 2} min
            </p>
            <span className="text-xs font-medium text-on-quickstart-soft">
              {printZone?.congestion_pct ?? 0}% load · B-Block
            </span>
          </div>
        </article>

        {/* KPI 2: Canteen Wait */}
        <article className="flex items-center gap-3.5 rounded-2xl border border-outline bg-surface p-4 shadow-[0_2px_12px_rgba(14,34,14,0.04)]">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-switchback-soft text-on-switchback-soft">
            <Utensils className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-on-surface-muted">Canteen</p>
            <p className="font-headline text-lg font-semibold tabular-nums text-on-surface">
              {canteenZone?.estimated_wait_mins ?? 5} min wait
            </p>
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                (LEVEL_STYLES[canteenZone?.level] || LEVEL_STYLES.ORANGE).badge
              }`}
            >
              {(LEVEL_STYLES[canteenZone?.level] || LEVEL_STYLES.ORANGE).label} (
              {canteenZone?.congestion_pct ?? 0}%)
            </span>
          </div>
        </article>

        {/* KPI 3: Best Library */}
        <article className="flex items-center gap-3.5 rounded-2xl border border-outline bg-surface p-4 shadow-[0_2px_12px_rgba(14,34,14,0.04)]">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-signal-sky-soft text-on-signal-sky-soft">
            <BookOpen className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-on-surface-muted">Best Library</p>
            <p className="truncate font-headline text-lg font-semibold tabular-nums text-on-surface">
              {bestLib ? `${bestLib.id.replace('_', ' ')} • ${bestLib.capacity - bestLib.blended_occupancy} Free` : 'Lib 2'}
            </p>
            <span className="inline-flex items-center rounded-full bg-signal-sky-soft px-2 py-0.5 text-[11px] font-semibold text-on-signal-sky-soft">
              Quiet Pick
            </span>
          </div>
        </article>

        {/* KPI 4: Active Tokens */}
        <article className="flex items-center gap-3.5 rounded-2xl border border-outline bg-surface p-4 shadow-[0_2px_12px_rgba(14,34,14,0.04)]">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-quickstart-soft text-on-quickstart-soft">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-on-surface-muted">Active Tokens</p>
            <p className="font-headline text-lg font-semibold tabular-nums text-on-surface">
              {summary.active_tokens_count ?? 0} Active
            </p>
            <span className="inline-flex items-center rounded-full bg-quickstart-soft px-2 py-0.5 text-[11px] font-semibold text-on-quickstart-soft">
              Live Queue Sync
            </span>
          </div>
        </article>
      </section>

      {/* BOTTOM ANALYTICAL ROW: Seat & Queue Balance + Smart Print CTA */}
      <div className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-12">
        {/* Left: Seat & Queue Balance (Semicircular Arc Gauge + 3-Library Dot-Matrix Columns) */}
        <section
          aria-labelledby="balance-title"
          className="flex flex-col justify-between gap-4 rounded-2xl border border-outline bg-surface p-6 shadow-[0_2px_12px_rgba(14,34,14,0.04)] md:col-span-6"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 id="balance-title" className="font-headline text-lg font-semibold text-on-surface">
                Seat &amp; Queue Balance
              </h2>
              <p className="text-xs font-medium text-on-surface-muted">
                3-Library availability &amp; target load
              </p>
            </div>
            <span className="rounded-full bg-quickstart-soft px-2.5 py-1 text-[11px] font-semibold text-on-quickstart-soft">
              {libBalancePct >= 30 ? 'In Target' : 'High Demand'}
            </span>
          </div>

          <div className="grid grid-cols-1 items-center gap-5 sm:grid-cols-2">
            {/* Semicircular Arc Gauge */}
            <div className="flex flex-col items-center">
              <svg viewBox="0 0 180 105" className="h-28 w-44" role="img" aria-label="Seat & Queue Balance">
                <path
                  d="M 20 90 A 70 70 0 0 1 160 90"
                  fill="none"
                  stroke="#FAF5E6"
                  strokeWidth="14"
                  strokeLinecap="round"
                />
                <path
                  d="M 20 90 A 70 70 0 0 1 160 90"
                  fill="none"
                  stroke="#47C163"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray={arcTotalLength}
                  strokeDashoffset={arcDashOffset}
                />
                <text
                  x="90"
                  y="74"
                  textAnchor="middle"
                  fill="#0E220E"
                  fontSize="24"
                  fontWeight="700"
                  fontFamily="Plus Jakarta Sans"
                >
                  {libBalancePct}%
                </text>
                <text
                  x="90"
                  y="94"
                  textAnchor="middle"
                  fill="#4E644B"
                  fontSize="11"
                  fontFamily="Instrument Sans"
                >
                  Seats Open
                </text>
              </svg>
            </div>

            {/* 3-Library Vertical Dot-Matrix Columns */}
            <div className="flex items-end justify-around gap-3">
              {libZones.map((lib) => {
                const freePct = Math.max(0, 100 - lib.congestion_pct);
                return (
                  <DotMatrixColumn
                    key={lib.id}
                    freePct={freePct}
                    label={lib.id.replace('_', ' ')}
                    level={lib.level}
                  />
                );
              })}
            </div>
          </div>
        </section>

        {/* Right: Quick Action & Smart Print CTA Card */}
        <section
          aria-labelledby="smart-print-title"
          className="relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-outline bg-surface p-6 shadow-[0_2px_12px_rgba(14,34,14,0.04)] md:col-span-6"
        >
          <div className="flex flex-col items-start gap-3">
            <span className="inline-flex items-center gap-1 rounded-full bg-quickstart-soft px-3 py-1 text-[11px] font-semibold tracking-wide text-on-quickstart-soft">
              <Zap className="h-3.5 w-3.5" />
              SMART PRINT &amp; ORDER
            </span>

            <h2
              id="smart-print-title"
              className="font-headline text-2xl font-semibold leading-snug text-on-surface"
            >
              Skip the counter line, pick up on cue.
            </h2>

            <p className="text-xs font-medium text-on-surface-muted">
              Upload your PDF for instant page-count estimation or pre-order canteen &amp; stationery
              items with offline QR passes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onQuickOrder}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-pacebeam px-5 py-2.5 text-[13px] font-semibold text-on-pacebeam shadow-sm transition-transform duration-150 hover:opacity-90 active:scale-95"
            >
              <FileUp className="h-4 w-4" />
              Upload PDF / Quick Order
            </button>
          </div>
        </section>
      </div>

      {/* 6-ZONE LIVE FORECAST CARDS */}
      <section aria-label="All 6 campus zones" className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {zones.map((zone) => {
          const style = LEVEL_STYLES[zone.level] || LEVEL_STYLES.GREEN;
          const isSelected = selectedZone?.id === zone.id;
          const isPulsed = highlightedZoneId === zone.id;
          const f15 = zone.forecasts?.['+15m'];
          const f30 = zone.forecasts?.['+30m'];
          const f60 = zone.forecasts?.['+60m'];

          return (
            <div
              key={zone.id}
              ref={(el) => {
                cardRefs.current[zone.id] = el;
              }}
              onClick={() => setSelectedZoneId(zone.id)}
              className={`cursor-pointer rounded-2xl border bg-surface p-4 shadow-[0_2px_12px_rgba(14,34,14,0.04)] transition-all duration-200 ${
                isPulsed
                  ? 'border-quickstart ring-2 ring-quickstart/50 scale-[1.01]'
                  : isSelected
                    ? 'border-nightline/40 ring-1 ring-nightline/15'
                    : 'border-outline hover:border-on-surface-muted/40'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${style.dot}`} />
                    <h3 className="font-headline text-[15px] font-semibold text-on-surface">
                      {zone.name}
                    </h3>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-on-surface-muted">
                    <ShieldCheck className="h-3.5 w-3.5 text-quickstart" />
                    <span>{zone.data_confidence}</span>
                  </div>
                </div>

                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${style.badge}`}
                >
                  {zone.congestion_pct}% · {style.label}
                </span>
              </div>

              <div className="mt-3">
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${style.bar}`}
                    style={{ width: `${zone.congestion_pct}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-on-surface-muted">
                  <span className="flex items-center gap-1.5 tabular-nums">
                    <Users className="h-3.5 w-3.5" />
                    {zone.physical_occupancy} physical + {zone.digital_tokens} digital /{' '}
                    {zone.capacity} cap
                  </span>
                  <span className="flex items-center gap-1 font-semibold tabular-nums text-on-surface">
                    <Clock className="h-3.5 w-3.5 text-on-surface-muted" />~
                    {zone.estimated_wait_mins}m wait
                  </span>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                {[
                  { label: '+15m', data: f15 },
                  { label: '+30m', data: f30 },
                  { label: '+60m', data: f60 },
                ].map(({ label, data }) => {
                  const fStyle = LEVEL_STYLES[data?.level] || LEVEL_STYLES.GREEN;
                  return (
                    <div
                      key={label}
                      className="rounded-xl border border-outline bg-surface-subtle px-2.5 py-1.5 text-center"
                    >
                      <div className="text-[10px] font-semibold text-on-surface-muted">
                        {label} Bell
                      </div>
                      <div className="mt-0.5 flex items-center justify-center gap-1 text-xs font-bold tabular-nums text-on-surface">
                        <span className={`h-1.5 w-1.5 rounded-full ${fStyle.dot}`} />
                        {data?.congestion_pct ?? 0}%
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex items-start gap-2 rounded-xl border border-outline bg-surface-subtle p-2.5 text-xs">
                {zone.recommendation?.action === 'GO_NOW' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-quickstart" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-switchback" />
                )}
                <div>
                  <span className="font-semibold text-on-surface">
                    {zone.recommendation?.label}:{' '}
                  </span>
                  <span className="text-on-surface-muted">{zone.recommendation?.reason}</span>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* COLLAPSIBLE LIVE PRIVACY & AUDIT FEED */}
      <section className="rounded-2xl border border-outline bg-surface shadow-[0_2px_12px_rgba(14,34,14,0.04)]">
        <button
          type="button"
          onClick={() => setAuditOpen((prev) => !prev)}
          className="flex w-full items-center justify-between px-5 py-3.5 text-left transition-colors hover:bg-surface-subtle/60"
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-signal-sky-soft text-on-signal-sky-soft">
              <ScrollText className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-headline text-sm font-semibold text-on-surface">
                Live Privacy &amp; Audit Feed
              </h2>
              <p className="text-[11px] font-medium text-on-surface-muted">
                Polls /api/intelligence/audit every 5s · Highlights DOCUMENT_AUTO_PURGED &amp;
                SEAT_HOLD_EXPIRED
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full border border-outline bg-surface-subtle px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-on-surface">
              {auditLogs.length} events
            </span>
            {auditOpen ? (
              <ChevronUp className="h-4 w-4 text-on-surface-muted" />
            ) : (
              <ChevronDown className="h-4 w-4 text-on-surface-muted" />
            )}
          </div>
        </button>

        {auditOpen && (
          <div className="border-t border-outline p-4">
            {auditError && auditLogs.length === 0 ? (
              <div className="text-xs font-medium text-on-warm-coral-soft">
                Unable to load audit feed: {auditError}
              </div>
            ) : auditLogs.length === 0 ? (
              <div className="text-xs text-on-surface-muted">No audit events recorded yet.</div>
            ) : (
              <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {auditLogs.map((log) => {
                  const highlight = HIGHLIGHTED_AUDIT_ACTIONS[log.action];
                  const HighlightIcon = highlight?.icon;

                  return (
                    <div
                      key={log.id}
                      className={`flex flex-wrap items-start justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                        highlight ? highlight.row : 'border-outline bg-surface-subtle'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        {HighlightIcon && (
                          <HighlightIcon
                            className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${highlight.iconColor}`}
                          />
                        )}
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                highlight
                                  ? highlight.badge
                                  : 'border-outline bg-surface text-on-surface'
                              }`}
                            >
                              {log.action}
                            </span>
                            <span className="font-mono text-[10px] font-semibold text-on-surface-muted">
                              {log.actor}
                            </span>
                            {log.zone_id && (
                              <span className="text-[10px] font-semibold text-on-quickstart-soft">
                                · {log.zone_id}
                              </span>
                            )}
                          </div>
                          {log.details && (
                            <p className="mt-1 text-on-surface-subtle">{log.details}</p>
                          )}
                        </div>
                      </div>

                      <span className="shrink-0 font-mono text-[10px] tabular-nums text-on-surface-muted">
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
            )}
          </div>
        )}
      </section>
    </div>
  );
}
