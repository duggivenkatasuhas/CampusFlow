import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Printer,
  ShoppingBag,
  BookOpen,
  UtensilsCrossed,
  Terminal,
  Cpu,
  Clock,
  RefreshCw,
  UserCheck,
  Shield,
} from 'lucide-react';

import PulseMap from './components/PulseMap.jsx';
import TokenWallet from './components/TokenWallet.jsx';
import PrintHub from './components/PrintHub.jsx';
import StationeryStore from './components/StationeryStore.jsx';
import LibraryHub from './components/LibraryHub.jsx';
import CanteenHub from './components/CanteenHub.jsx';
import OperatorConsole from './components/OperatorConsole.jsx';

const TABS = [
  { id: 'pulse', label: 'Campus Pulse', icon: Activity },
  { id: 'print', label: 'Print & Photocopy', icon: Printer },
  { id: 'stationery', label: 'Stationery', icon: ShoppingBag },
  { id: 'library', label: '3-Library Seats', icon: BookOpen },
  { id: 'canteen', label: 'Canteen', icon: UtensilsCrossed },
  { id: 'operator', label: 'Operator Console', icon: Terminal },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('pulse');
  const [role, setRole] = useState('STUDENT'); // 'STUDENT' | 'OPERATOR'
  const [clock, setClock] = useState(new Date());

  const [pulseData, setPulseData] = useState(null);
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastSynced, setLastSynced] = useState(null);

  // Live 1-second clock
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

      if (!pulseRes.ok) {
        throw new Error(`Pulse HTTP ${pulseRes.status}`);
      }
      if (!tokensRes.ok) {
        throw new Error(`Tokens HTTP ${tokensRes.status}`);
      }

      const [pulseJson, tokensJson] = await Promise.all([pulseRes.json(), tokensRes.json()]);
      setPulseData(pulseJson);
      setTokens(tokensJson.tokens || []);
      setError(null);
      setLastSynced(new Date());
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
    } else if (activeTab === 'operator') {
      setActiveTab('pulse');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Command-Center Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 text-slate-950 shadow-lg shadow-cyan-500/20">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                  CampusFlow
                </h1>
                <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                  OS v1.0
                </span>
              </div>
              <p className="text-xs text-slate-400">Intelligent Campus Operating System</p>
            </div>
          </div>

          {/* Right Controls: Sync Indicator, Live Clock, Role Toggle */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="hidden items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-xs text-slate-400 md:flex">
              <RefreshCw
                className={`h-3.5 w-3.5 ${error ? 'text-rose-400' : 'text-emerald-400'}`}
              />
              <span>
                {lastSynced
                  ? `Synced ${lastSynced.toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}`
                  : 'Connecting...'}
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5 font-mono text-xs text-slate-200">
              <Clock className="h-3.5 w-3.5 text-cyan-400" />
              <span>
                {clock.toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </span>
            </div>

            {/* Student / Operator Role Toggle */}
            <div className="flex rounded-xl border border-slate-800 bg-slate-900 p-0.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => handleRoleToggle('STUDENT')}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors ${
                  role === 'STUDENT'
                    ? 'bg-cyan-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" />
                Student
              </button>
              <button
                type="button"
                onClick={() => handleRoleToggle('OPERATOR')}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors ${
                  role === 'OPERATOR'
                    ? 'bg-rose-500 text-white font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Shield className="h-3.5 w-3.5" />
                Operator
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="mx-auto flex max-w-[1600px] gap-1.5 overflow-x-auto px-4 pb-3 sm:px-6">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-all ${
                  isActive
                    ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200 shadow-sm'
                    : 'border-slate-800/80 bg-slate-900/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`} />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content + Persistent Universal Token Wallet */}
      <main className="mx-auto grid max-w-[1600px] grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        <section className="lg:col-span-8 xl:col-span-9">
          {activeTab === 'pulse' && (
            <PulseMap pulseData={pulseData} loading={loading} error={error} />
          )}
          {activeTab === 'print' && <PrintHub />}
          {activeTab === 'stationery' && <StationeryStore />}
          {activeTab === 'library' && <LibraryHub />}
          {activeTab === 'canteen' && <CanteenHub />}
          {activeTab === 'operator' && <OperatorConsole />}
        </section>

        <div className="lg:col-span-4 xl:col-span-3">
          <div className="lg:sticky lg:top-32">
            <TokenWallet tokens={tokens} loading={loading} />
          </div>
        </div>
      </main>
    </div>
  );
}
