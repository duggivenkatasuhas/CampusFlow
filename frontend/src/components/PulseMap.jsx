import React, { useState } from 'react';
import {
  Activity,
  Clock,
  Users,
  Sparkles,
  TrendingUp,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  MapPin,
} from 'lucide-react';

const LEVEL_STYLES = {
  GREEN: {
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    bar: 'bg-emerald-400',
    glow: 'border-emerald-500/30 hover:border-emerald-400/60',
    dot: 'bg-emerald-400',
    schematicFill: 'fill-emerald-500/15 stroke-emerald-400/60',
    label: 'Clear',
  },
  YELLOW: {
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    bar: 'bg-amber-400',
    glow: 'border-amber-500/30 hover:border-amber-400/60',
    dot: 'bg-amber-400',
    schematicFill: 'fill-amber-500/15 stroke-amber-400/60',
    label: 'Moderate',
  },
  ORANGE: {
    badge: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    bar: 'bg-orange-400',
    glow: 'border-orange-500/30 hover:border-orange-400/60',
    dot: 'bg-orange-400',
    schematicFill: 'fill-orange-500/15 stroke-orange-400/60',
    label: 'Busy',
  },
  RED: {
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    bar: 'bg-rose-500',
    glow: 'border-rose-500/40 hover:border-rose-400/70',
    dot: 'bg-rose-500',
    schematicFill: 'fill-rose-500/20 stroke-rose-400/70',
    label: 'Peak',
  },
};

const SCHEMATIC_POSITIONS = {
  CANTEEN: { x: 24, y: 24, w: 230, h: 112, tag: 'Block A · Ground' },
  PRINT_HUB: { x: 274, y: 24, w: 190, h: 112, tag: 'Block B · Lobby' },
  STATIONERY: { x: 484, y: 24, w: 192, h: 112, tag: 'Block B · East' },
  LIB_1: { x: 24, y: 158, w: 205, h: 108, tag: 'Academic Wing · F1' },
  LIB_2: { x: 248, y: 158, w: 205, h: 108, tag: 'Academic Wing · F2' },
  LIB_3: { x: 472, y: 158, w: 204, h: 108, tag: 'Research Annex · F3' },
};

export default function PulseMap({ pulseData, loading, error }) {
  const [selectedZoneId, setSelectedZoneId] = useState(null);

  if (loading && !pulseData) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center text-slate-400">
        Loading live Campus Pulse telemetry...
      </div>
    );
  }

  if (error && !pulseData) {
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-950/20 p-6 text-rose-300">
        Unable to reach Campus Pulse API: {error}
      </div>
    );
  }

  const zones = pulseData?.zones || [];
  const summary = pulseData?.campus_summary || {};
  const selectedZone = zones.find((z) => z.id === selectedZoneId) || zones[0] || null;

  return (
    <div className="space-y-5">
      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Campus Load</span>
            <Activity className="h-3.5 w-3.5 text-cyan-400" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-white">
            {summary.overall_congestion_pct ?? 0}%
          </div>
          <div className="text-[11px] text-slate-400">
            {summary.total_occupancy ?? 0} / {summary.total_capacity ?? 0} blended seats
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Tokens</span>
            <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-white">
            {summary.active_tokens_count ?? 0}
          </div>
          <div className="text-[11px] text-slate-400">Live digital queue</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Zones Monitored</span>
            <MapPin className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-white">{zones.length}</div>
          <div className="text-[11px] text-slate-400">3 Libraries · 3 Services</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Forecast Engine</span>
            <TrendingUp className="h-3.5 w-3.5 text-violet-400" />
          </div>
          <div className="mt-1.5 text-sm font-semibold text-cyan-300">Class-Bell + Decay</div>
          <div className="mt-0.5 text-[11px] text-slate-400">+15m · +30m · +60m</div>
        </div>
      </div>

      {/* Interactive 2D Campus Schematic */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Interactive 2D Campus Schematic
            </h2>
            <p className="text-xs text-slate-400">
              Click any zone block to inspect live blended occupancy and Class-Bell forecast
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-slate-300">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400" /> &lt;45%
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-400" /> &lt;70%
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-orange-400" /> &lt;85%
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-rose-500" /> &ge;85%
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <svg
            viewBox="0 0 700 290"
            className="h-auto w-full min-w-[540px] rounded-xl border border-slate-800/80 bg-slate-950/90"
          >
            {/* Subtle grid lines */}
            <defs>
              <pattern id="campusGrid" width="28" height="28" patternUnits="userSpaceOnUse">
                <path
                  d="M 28 0 L 0 0 0 28"
                  fill="none"
                  stroke="rgba(148,163,184,0.07)"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="700" height="290" fill="url(#campusGrid)" />

            {/* Campus walkway spine */}
            <line
              x1="24"
              y1="147"
              x2="676"
              y2="147"
              stroke="rgba(56,189,248,0.22)"
              strokeWidth="2"
              strokeDasharray="6 6"
            />
            <text
              x="350"
              y="144"
              textAnchor="middle"
              className="fill-cyan-400/60 text-[9px] font-medium tracking-widest uppercase"
            >
              Central Campus Spine
            </text>

            {zones.map((zone) => {
              const pos = SCHEMATIC_POSITIONS[zone.id];
              if (!pos) return null;
              const style = LEVEL_STYLES[zone.level] || LEVEL_STYLES.GREEN;
              const isSelected = selectedZone?.id === zone.id;

              return (
                <g
                  key={zone.id}
                  onClick={() => setSelectedZoneId(zone.id)}
                  className="cursor-pointer transition-opacity hover:opacity-95"
                >
                  <rect
                    x={pos.x}
                    y={pos.y}
                    width={pos.w}
                    height={pos.h}
                    rx="12"
                    className={`${style.schematicFill} transition-all`}
                    strokeWidth={isSelected ? 2.5 : 1.25}
                  />
                  <text
                    x={pos.x + 12}
                    y={pos.y + 22}
                    className="fill-slate-400 text-[10px] font-medium"
                  >
                    {pos.tag}
                  </text>
                  <text
                    x={pos.x + 12}
                    y={pos.y + 42}
                    className="fill-white text-[13px] font-semibold"
                  >
                    {zone.name}
                  </text>
                  <text
                    x={pos.x + 12}
                    y={pos.y + 68}
                    className="fill-slate-200 text-[18px] font-bold"
                  >
                    {zone.congestion_pct}%
                  </text>
                  <text
                    x={pos.x + pos.w - 12}
                    y={pos.y + 67}
                    textAnchor="end"
                    className="fill-slate-300 text-[11px]"
                  >
                    {zone.blended_occupancy}/{zone.capacity}
                  </text>

                  {/* Mini progress bar inside schematic */}
                  <rect
                    x={pos.x + 12}
                    y={pos.y + 82}
                    width={pos.w - 24}
                    height="6"
                    rx="3"
                    fill="rgba(15,23,42,0.85)"
                  />
                  <rect
                    x={pos.x + 12}
                    y={pos.y + 82}
                    width={Math.max(8, ((pos.w - 24) * zone.congestion_pct) / 100)}
                    height="6"
                    rx="3"
                    fill={
                      zone.level === 'GREEN'
                        ? '#34d399'
                        : zone.level === 'YELLOW'
                          ? '#fbbf24'
                          : zone.level === 'ORANGE'
                            ? '#fb923c'
                            : '#f43f5e'
                    }
                  />
                  <text
                    x={pos.x + 12}
                    y={pos.y + 101}
                    className="fill-slate-300 text-[10px]"
                  >
                    {zone.recommendation?.label} · ~{zone.estimated_wait_mins}m wait
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* 6-Zone Live Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {zones.map((zone) => {
          const style = LEVEL_STYLES[zone.level] || LEVEL_STYLES.GREEN;
          const isSelected = selectedZone?.id === zone.id;
          const f15 = zone.forecasts?.['+15m'];
          const f30 = zone.forecasts?.['+30m'];
          const f60 = zone.forecasts?.['+60m'];

          return (
            <div
              key={zone.id}
              onClick={() => setSelectedZoneId(zone.id)}
              className={`cursor-pointer rounded-2xl border bg-slate-900/75 p-4 transition-all ${style.glow} ${
                isSelected ? 'ring-1 ring-cyan-400/50' : ''
              }`}
            >
              {/* Card Header */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${style.dot}`} />
                    <h3 className="font-semibold text-white">{zone.name}</h3>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                    <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
                    <span>{zone.data_confidence}</span>
                  </div>
                </div>

                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.badge}`}
                >
                  {zone.congestion_pct}% · {style.label}
                </span>
              </div>

              {/* Progress Bar */}
              <div className="mt-3">
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${style.bar}`}
                    style={{ width: `${zone.congestion_pct}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-slate-400" />
                    {zone.physical_occupancy} physical + {zone.digital_tokens} digital /{' '}
                    {zone.capacity} cap
                  </span>
                  <span className="flex items-center gap-1 font-medium text-slate-200">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />~{zone.estimated_wait_mins}m
                    wait
                  </span>
                </div>
              </div>

              {/* +15m / +30m / +60m Class-Bell Forecast Badges */}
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
                      className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-center"
                    >
                      <div className="text-[10px] font-medium text-slate-400">{label} Bell</div>
                      <div className="mt-0.5 flex items-center justify-center gap-1 text-xs font-semibold text-white">
                        <span className={`h-1.5 w-1.5 rounded-full ${fStyle.dot}`} />
                        {data?.congestion_pct ?? 0}%
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Actionable Recommendation */}
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-slate-800/90 bg-slate-950/60 p-2.5 text-xs">
                {zone.recommendation?.action === 'GO_NOW' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                )}
                <div>
                  <span className="font-semibold text-white">
                    {zone.recommendation?.label}:{' '}
                  </span>
                  <span className="text-slate-300">{zone.recommendation?.reason}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
