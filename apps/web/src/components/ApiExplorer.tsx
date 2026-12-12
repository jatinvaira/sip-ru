import { useState } from 'react';
import { API_ENDPOINTS } from '../data/platformData';
import { CodeBlock } from './CodeBlock';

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
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'POST':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'DELETE':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      default:
        return 'bg-violet-50 text-violet-700 border-violet-200';
    }
  };

  return (
    <section id="api" className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-6 lg:flex-row lg:items-end">
          <div>
            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-emerald-700">
              Control Plane Contract
            </span>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#111318] sm:text-3xl">
              calld REST &amp; WebSocket API
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              Authenticated via <code className="font-mono text-[#111318]">Authorization: Bearer &lt;token&gt;</code> on{' '}
              <code className="font-mono text-[#111318]">:8090</code> (or Caddy HTTPS proxy).
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition cursor-pointer ${
                  category === cat
                    ? 'bg-[#111318] text-white'
                    : 'border border-stone-200 bg-stone-50 text-stone-600 hover:text-[#111318]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-2">
          {filtered.map((ep) => (
            <div
              key={`${ep.method}-${ep.path}`}
              className="flex flex-col justify-between gap-2 rounded-xl border border-stone-200 bg-[#faf9f6] px-4 py-3 transition hover:border-stone-300 md:flex-row md:items-center"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`rounded border px-2 py-0.5 font-mono text-[11px] font-bold ${methodStyle(ep.method)}`}
                >
                  {ep.method}
                </span>
                <code className="text-xs font-semibold text-[#111318] sm:text-sm">{ep.path}</code>
                <span className="rounded border border-stone-200 bg-white px-2 py-0.5 font-mono text-[11px] text-stone-600">
                  {ep.auth}
                </span>
              </div>
              <p className="max-w-xl text-xs text-stone-600 md:text-right">{ep.description}</p>
            </div>
          ))}
        </div>

        {/* CI Verification block */}
        <div className="mt-10 border-t border-stone-200 pt-8">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <span className="font-mono text-xs font-semibold uppercase tracking-widest text-blue-600">
                Verification &amp; CI
              </span>
              <h3 className="mt-1 text-lg font-bold text-[#111318]">
                Automated Checks Across Rust, Flutter &amp; Web
              </h3>
            </div>
            <span className="font-mono text-xs text-stone-500">.github/workflows/ci.yml</span>
          </div>
          <CodeBlock
            title="Run locally before pushing"
            code={`cd services/calld && cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test
cd ../../packages/sip_controller && flutter analyze && flutter test
cd ../../apps/phone && flutter analyze && flutter test`}
          />
        </div>
      </div>
    </section>
  );
}
