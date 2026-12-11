import { useState } from 'react';
import { API_ENDPOINTS } from '../data/platformData';

const CATEGORIES = ['All', 'Auth & Self', 'Extensions & Users', 'Policy, Directory & Telemetry'] as const;

export function ApiExplorer() {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');

  const filtered =
    category === 'All'
      ? API_ENDPOINTS
      : API_ENDPOINTS.filter((ep) => ep.category === category);

  const methodStyle = (method: string) => {
    switch (method) {
      case 'GET':
        return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
      case 'POST':
        return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
      case 'DELETE':
        return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
      default:
        return 'bg-violet-500/15 text-violet-300 border-violet-500/30';
    }
  };

  return (
    <div className="glass-panel rounded-2xl p-6 sm:p-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-white/10">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-cyan-400">
            Control Plane Contract
          </span>
          <h3 className="text-2xl sm:text-3xl font-bold text-white mt-1">
            calld REST &amp; WebSocket API
          </h3>
          <p className="text-sm text-slate-400 mt-1">
            Authenticated via <code className="text-slate-200">Authorization: Bearer &lt;token&gt;</code> on{' '}
            <code className="text-slate-200">:8090</code> (or HTTPS reverse proxy).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                category === cat
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                  : 'bg-white/[0.03] text-slate-400 hover:text-white border border-white/10'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-2.5">
        {filtered.map((ep) => (
          <div
            key={`${ep.method}-${ep.path}`}
            className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-2.5 hover:bg-white/[0.04] transition-colors"
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded border ${methodStyle(ep.method)}`}
              >
                {ep.method}
              </span>
              <code className="text-xs sm:text-sm text-white">{ep.path}</code>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-white/5 text-slate-300 border border-white/10">
                {ep.auth}
              </span>
            </div>
            <p className="text-xs text-slate-400 md:text-right max-w-xl">{ep.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
